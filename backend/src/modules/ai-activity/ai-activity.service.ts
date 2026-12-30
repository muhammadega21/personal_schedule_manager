import {
  AIInteractionStatus,
  DraftValidationState,
  Prisma,
  ReminderType,
  ScheduleFlexibility,
  TaskPriority
} from "@prisma/client";
import { env } from "../../config/env.js";
import {
  AIParseContext,
  AIProvider,
  AIProviderError,
  ClarificationTurn
} from "../../integrations/ai/ai-provider.interface.js";
import { OpenRouterAIProvider } from "../../integrations/ai/openrouter.provider.js";
import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../shared/errors.js";
import {
  addDaysToDateOnly,
  compareDateOnly,
  computeDurationMinutes,
  computeEndTime,
  formatDateOnly,
  formatTimeOnly,
  getTodayInTimeZone,
  localDateTimeToUtc,
  parseDateOnly,
  parseTimeOnly,
  timeToMinutes
} from "../../shared/time.js";
import { generateOccurrencesForTemplate } from "../schedule-templates/schedule-templates.service.js";
import { detectConflicts, formatTimeInTimeZone } from "../scheduling/scheduling.engine.js";
import type { ConflictDetail, EngineOccurrence } from "../scheduling/scheduling.types.js";
import {
  AIClarificationQuestion,
  AIModelActivity,
  AIModelOutput,
  RecurrenceRule,
  UpdateDraftItemInput,
  aiModelOutputSchema,
  recurrenceRuleSchema
} from "./ai-activity.schema.js";

const OPTIONAL_DEFAULT_FIELDS = new Set([
  "priority",
  "flexibility",
  "category",
  "category_name",
  "notes"
]);

let configuredProvider: AIProvider | null = null;

export function getAIProvider(): AIProvider {
  if (configuredProvider) {
    return configuredProvider;
  }
  return new OpenRouterAIProvider({
    apiKey: env.OPENROUTER_API_KEY,
    model: env.OPENROUTER_MODEL,
    baseUrl: env.OPENROUTER_BASE_URL,
    siteUrl: env.FRONTEND_ORIGIN,
    appName: "Personal Schedule Manager",
    timeoutMs: env.AI_TIMEOUT_MS,
    maxRetries: 1
  });
}

export function setAIProvider(provider: AIProvider | null): void {
  configuredProvider = provider;
}

type ReminderSettingsJson = {
  before?: boolean;
  atStart?: boolean;
  after5?: boolean;
  inApp15?: boolean;
};

type UserAIContext = {
  timezone: string;
  activeDays: number[];
  activeStart: string;
  activeEnd: string;
  reminderSettings: ReminderSettingsJson;
  categories: Array<{ id: string; name: string }>;
};

async function loadUserAIContext(userId: string): Promise<UserAIContext> {
  const [preferences, categories] = await Promise.all([
    prisma.userPreference.findUnique({ where: { userId } }),
    prisma.category.findMany({
      where: { userId },
      select: { id: true, name: true },
      orderBy: { name: "asc" }
    })
  ]);

  const reminderSettings =
    preferences?.reminderSettings && typeof preferences.reminderSettings === "object"
      ? (preferences.reminderSettings as ReminderSettingsJson)
      : { before: true, atStart: true, after5: true, inApp15: true };

  return {
    timezone: preferences?.timezone ?? "Asia/Jakarta",
    activeDays: preferences?.activeDays ?? [1, 2, 3, 4, 5],
    activeStart: preferences ? formatTimeOnly(preferences.activeStart) : "07:00",
    activeEnd: preferences ? formatTimeOnly(preferences.activeEnd) : "22:00",
    reminderSettings,
    categories
  };
}

function findCategoryByNameCaseInsensitive(
  categories: Array<{ id: string; name: string }>,
  categoryName: string | null
): { id: string; name: string } | null {
  if (!categoryName) return null;
  const target = categoryName.trim().toLowerCase();
  return categories.find((cat) => cat.name.trim().toLowerCase() === target) ?? null;
}

type SerializedConflict = {
  occurrenceId: string;
  title: string;
  scheduleDate: string;
  startTime: string;
  endTime: string;
  flexibility: ScheduleFlexibility;
  status: string;
  isImmovable: boolean;
  overlapMinutes: number;
};

function toSerializedConflict(conflict: ConflictDetail, timeZone: string): SerializedConflict {
  return {
    occurrenceId: conflict.occurrenceId,
    title: conflict.title,
    scheduleDate: conflict.scheduleDate,
    startTime: formatTimeInTimeZone(new Date(conflict.plannedStartAt).getTime(), timeZone),
    endTime: formatTimeInTimeZone(new Date(conflict.plannedEndAt).getTime(), timeZone),
    flexibility: conflict.flexibility,
    status: conflict.status,
    isImmovable: conflict.isImmovable,
    overlapMinutes: conflict.overlapMinutes
  };
}

function toEngineOccurrence(occ: {
  id: string;
  taskId: string;
  scheduleDate: Date;
  plannedStartAt: Date;
  plannedEndAt: Date;
  durationMinutes: number;
  priority: TaskPriority;
  flexibility: ScheduleFlexibility;
  status: EngineOccurrence["status"];
  timezone: string;
  task: { title: string };
}): EngineOccurrence {
  return {
    id: occ.id,
    taskId: occ.taskId,
    title: occ.task.title,
    scheduleDate: formatDateOnly(occ.scheduleDate),
    plannedStartAt: occ.plannedStartAt,
    plannedEndAt: occ.plannedEndAt,
    durationMinutes: occ.durationMinutes,
    priority: occ.priority,
    flexibility: occ.flexibility,
    status: occ.status,
    timezone: occ.timezone
  };
}

async function loadOccurrencesForConflictCheck(
  db: Prisma.TransactionClient | typeof prisma,
  userId: string,
  dates: string[]
): Promise<EngineOccurrence[]> {
  if (dates.length === 0) return [];
  const sorted = [...dates].sort(compareDateOnly);
  const queryStart = addDaysToDateOnly(sorted[0]!, -1);
  const queryEnd = addDaysToDateOnly(sorted[sorted.length - 1]!, 1);

  const rows = await db.scheduleOccurrence.findMany({
    where: {
      userId,
      scheduleDate: {
        gte: parseDateOnly(queryStart),
        lte: parseDateOnly(queryEnd)
      }
    },
    include: {
      task: { select: { title: true } }
    }
  });

  return rows.map(toEngineOccurrence);
}

type DraftValidationResult = {
  validationState: DraftValidationState;
  messages: string[];
  conflicts: SerializedConflict[];
  normalizedStartTime: string | null;
  normalizedEndTime: string | null;
  normalizedDuration: number | null;
  normalizedCategoryName: string | null;
};

function evaluateDraftItem(params: {
  title: string;
  activityDate: string | null;
  startTime: string | null;
  endTime: string | null;
  durationMinutes: number | null;
  categoryName: string | null;
  recurrenceRule: RecurrenceRule | null;
  scheduleRequested: boolean;
  categories: Array<{ id: string; name: string }>;
  existingOccurrences: EngineOccurrence[];
  timeZone: string;
  now: Date;
}): DraftValidationResult {
  const messages: string[] = [];
  let conflicts: SerializedConflict[] = [];
  let validationState: DraftValidationState = "valid";

  let startTime = params.startTime;
  let endTime = params.endTime;
  let durationMinutes = params.durationMinutes;

  // Category validation: unknown name becomes null + warning (never silently creates a new category).
  let normalizedCategoryName: string | null = null;
  if (params.categoryName) {
    const matched = findCategoryByNameCaseInsensitive(params.categories, params.categoryName);
    if (matched) {
      normalizedCategoryName = matched.name;
    } else {
      messages.push(
        `Kategori "${params.categoryName}" tidak ditemukan dan dikosongkan.`
      );
    }
  }

  // Derive duration or endTime when unambiguous.
  if (startTime && endTime && !durationMinutes) {
    const computed = computeDurationMinutes(startTime, endTime);
    if (computed > 0) {
      durationMinutes = computed;
    }
  } else if (startTime && !endTime && durationMinutes) {
    const computedEnd = computeEndTime(startTime, durationMinutes);
    if (computedEnd) {
      endTime = computedEnd;
    } else {
      messages.push("Durasi melewati tengah malam; tentukan waktu selesai secara manual.");
      validationState = "invalid";
    }
  }

  if (startTime && endTime && timeToMinutes(endTime) <= timeToMinutes(startTime)) {
    messages.push("Waktu selesai harus setelah waktu mulai.");
    validationState = "invalid";
  }

  if (durationMinutes !== null && (durationMinutes < 1 || durationMinutes > 1440)) {
    messages.push("Durasi harus antara 1 sampai 1440 menit.");
    validationState = "invalid";
  }

  if (!params.title.trim()) {
    messages.push("Nama aktivitas wajib diisi.");
    validationState = "invalid";
  }

  // Warn if scheduled time is already in the past (never silently schedule in the past).
  if (validationState !== "invalid" && params.activityDate && startTime && endTime) {
    const startUtc = localDateTimeToUtc(params.activityDate, startTime, params.timeZone);
    const endUtc = localDateTimeToUtc(params.activityDate, endTime, params.timeZone);

    if (startUtc.getTime() < params.now.getTime()) {
      messages.push("Waktu yang dipilih sudah lewat. Ubah waktu atau simpan tanpa jadwal.");
    }

    const detected = detectConflicts(
      { startMs: startUtc.getTime(), endMs: endUtc.getTime() },
      params.existingOccurrences
    );
    if (detected.length > 0) {
      conflicts = detected.map((item) => toSerializedConflict(item, params.timeZone));
      validationState = "conflict";
      for (const c of conflicts) {
        messages.push(
          `Bentrok dengan "${c.title}" pada ${c.scheduleDate} pukul ${c.startTime}–${c.endTime}.`
        );
      }
    }
  } else if (params.recurrenceRule && startTime && !endTime) {
    messages.push("Jadwal berulang memerlukan durasi atau waktu selesai.");
    validationState = "needs_clarification";
  } else if (params.scheduleRequested && !startTime) {
    messages.push("Waktu mulai belum ditentukan. Pilih waktu atau simpan tanpa jadwal.");
    validationState = "needs_clarification";
  } else if (startTime && !endTime && !durationMinutes) {
    messages.push("Durasi atau waktu selesai belum ditentukan.");
    validationState = "needs_clarification";
  }

  // Ensure startTime without endTime isn't silently left as invalid
  if (!startTime && endTime) {
    startTime = null;
    endTime = null;
  }

  return {
    validationState,
    messages,
    conflicts,
    normalizedStartTime: startTime,
    normalizedEndTime: endTime,
    normalizedDuration: durationMinutes,
    normalizedCategoryName
  };
}

function normalizeModelClarification(output: AIModelOutput): {
  clarificationRequired: boolean;
  primaryQuestion: AIClarificationQuestion | null;
} {
  if (!output.clarification_required || output.clarification_questions.length === 0) {
    return { clarificationRequired: false, primaryQuestion: null };
  }

  // Filter out optional fields that have safe defaults (AI_SPEC section 5).
  const essentialQuestions = output.clarification_questions.filter(
    (q) => !OPTIONAL_DEFAULT_FIELDS.has(q.field.trim().toLowerCase())
  );

  if (essentialQuestions.length === 0) {
    if (output.activities.length > 0) {
      return { clarificationRequired: false, primaryQuestion: null };
    }
    return { clarificationRequired: true, primaryQuestion: output.clarification_questions[0]! };
  }

  // Only show ONE primary clarification question per turn.
  return { clarificationRequired: true, primaryQuestion: essentialQuestions[0]! };
}

async function invokeProviderWithRepair(params: {
  provider: AIProvider;
  rawInput: string;
  context: AIParseContext;
  clarificationHistory?: ClarificationTurn[];
}): Promise<{
  provider: string;
  model: string;
  output: AIModelOutput;
}> {
  const firstResponse = await params.provider.parseActivity({
    rawInput: params.rawInput,
    context: params.context,
    clarificationHistory: params.clarificationHistory
  });

  const firstCheck = aiModelOutputSchema.safeParse(firstResponse.parsedJson);
  if (firstCheck.success) {
    return {
      provider: firstResponse.provider,
      model: firstResponse.model,
      output: firstCheck.data
    };
  }

  // Max 1 repair attempt for schema validation failures (AI_SPEC section 2).
  const repairDetail = firstCheck.error.issues
    .slice(0, 5)
    .map((issue) => `${issue.path.join(".") || "root"}: ${issue.message}`)
    .join("; ");

  const repairedResponse = await params.provider.parseActivity({
    rawInput: params.rawInput,
    context: params.context,
    clarificationHistory: params.clarificationHistory,
    repairInstruction: `Output sebelumnya tidak lolos validasi: ${repairDetail}`
  });

  const secondCheck = aiModelOutputSchema.safeParse(repairedResponse.parsedJson);
  if (!secondCheck.success) {
    throw new AppError(
      422,
      "AI_OUTPUT_INVALID",
      "Hasil interpretasi AI tidak sesuai format yang diharapkan. Silakan coba lagi atau gunakan input manual."
    );
  }

  return {
    provider: repairedResponse.provider,
    model: repairedResponse.model,
    output: secondCheck.data
  };
}

function mapProviderErrorToAppError(error: unknown): AppError {
  if (error instanceof AppError) {
    return error;
  }
  if (error instanceof AIProviderError) {
    if (error.kind === "invalid_response") {
      return new AppError(
        422,
        "AI_OUTPUT_INVALID",
        "Respons layanan AI tidak valid. Silakan coba lagi atau gunakan input manual."
      );
    }
    return new AppError(
      503,
      "AI_PROVIDER_UNAVAILABLE",
      error.kind === "timeout"
        ? "Layanan AI melewati batas waktu tunggu. Teks kamu tetap tersimpan."
        : error.kind === "not_configured"
          ? "Layanan AI belum dikonfigurasi di server. Gunakan input manual sementara waktu."
          : "Layanan AI sedang tidak tersedia. Teks kamu tetap tersimpan."
    );
  }
  return new AppError(
    503,
    "AI_PROVIDER_UNAVAILABLE",
    "Layanan AI sedang tidak tersedia. Teks kamu tetap tersimpan."
  );
}

function buildReminderRows(
  occurrenceId: string,
  plannedStartAt: Date,
  settings: ReminderSettingsJson
): Array<{
  occurrenceId: string;
  scheduledAt: Date;
  reminderType: ReminderType;
  dedupeKey: string;
}> {
  const rows: Array<{
    occurrenceId: string;
    scheduledAt: Date;
    reminderType: ReminderType;
    dedupeKey: string;
  }> = [];
  const startIso = plannedStartAt.toISOString();

  if (settings.before !== false) {
    rows.push({
      occurrenceId,
      scheduledAt: new Date(plannedStartAt.getTime() - 15 * 60_000),
      reminderType: "before_start",
      dedupeKey: `${occurrenceId}:before_start:${startIso}`
    });
  }
  if (settings.atStart !== false) {
    rows.push({
      occurrenceId,
      scheduledAt: plannedStartAt,
      reminderType: "at_start",
      dedupeKey: `${occurrenceId}:at_start:${startIso}`
    });
  }
  if (settings.after5 !== false) {
    rows.push({
      occurrenceId,
      scheduledAt: new Date(plannedStartAt.getTime() + 5 * 60_000),
      reminderType: "after_start",
      dedupeKey: `${occurrenceId}:after_start:${startIso}`
    });
  }
  if (settings.inApp15 !== false) {
    rows.push({
      occurrenceId,
      scheduledAt: new Date(plannedStartAt.getTime() + 15 * 60_000),
      reminderType: "in_app_confirmation",
      dedupeKey: `${occurrenceId}:in_app_confirmation:${startIso}`
    });
  }

  return rows;
}

async function persistDraftItemsAndComputeState(
  tx: Prisma.TransactionClient,
  interactionId: string,
  activities: AIModelActivity[],
  userContext: UserAIContext,
  existingOccurrences: EngineOccurrence[],
  now: Date
): Promise<{ hasConflict: boolean }> {
  await tx.aIDraftItem.deleteMany({ where: { interactionId } });

  let hasConflict = false;
  for (const act of activities) {
    const evaluation = evaluateDraftItem({
      title: act.title,
      activityDate: act.date,
      startTime: act.start_time,
      endTime: act.end_time,
      durationMinutes: act.duration_minutes,
      categoryName: act.category_name,
      recurrenceRule: act.recurrence,
      scheduleRequested: act.schedule_requested,
      categories: userContext.categories,
      existingOccurrences,
      timeZone: userContext.timezone,
      now
    });

    if (evaluation.validationState === "conflict") {
      hasConflict = true;
    }

    await tx.aIDraftItem.create({
      data: {
        interactionId,
        title: act.title,
        activityDate: act.date ? parseDateOnly(act.date) : null,
        startTime: evaluation.normalizedStartTime
          ? parseTimeOnly(evaluation.normalizedStartTime)
          : null,
        endTime: evaluation.normalizedEndTime
          ? parseTimeOnly(evaluation.normalizedEndTime)
          : null,
        durationMinutes: evaluation.normalizedDuration,
        categoryName: evaluation.normalizedCategoryName,
        priority: act.priority,
        flexibility: act.flexibility,
        recurrenceRule: act.recurrence ? (act.recurrence as Prisma.InputJsonValue) : Prisma.JsonNull,
        deadlineAt: act.deadline ? localDateTimeToUtc(act.deadline, "23:59", userContext.timezone) : null,
        notes: act.notes,
        scheduleRequested: act.schedule_requested,
        validationState: evaluation.validationState,
        validationMessages: evaluation.messages as Prisma.InputJsonValue
      }
    });
  }

  return { hasConflict };
}

async function serializeInteraction(userId: string, interactionId: string) {
  const interaction = await prisma.aIInteraction.findFirst({
    where: { id: interactionId, userId },
    include: {
      draftItems: {
        orderBy: { createdAt: "asc" }
      }
    }
  });

  if (!interaction) {
    throw new AppError(404, "NOT_FOUND", "Interaksi AI tidak ditemukan.");
  }

  const now = new Date();
  let status: AIInteractionStatus = interaction.status;
  if (
    (status === "draft" || status === "needs_clarification") &&
    interaction.expiresAt.getTime() <= now.getTime()
  ) {
    await prisma.aIInteraction.update({
      where: { id: interaction.id },
      data: { status: "expired" }
    });
    status = "expired";
  }

  const userContext = await loadUserAIContext(userId);
  const datesToCheck = interaction.draftItems
    .map((item) => (item.activityDate ? formatDateOnly(item.activityDate) : null))
    .filter((d): d is string => d !== null);
  const existingOccurrences =
    status === "draft" || status === "needs_clarification"
      ? await loadOccurrencesForConflictCheck(prisma, userId, datesToCheck)
      : [];

  const items = interaction.draftItems.map((item) => {
    const activityDate = item.activityDate ? formatDateOnly(item.activityDate) : null;
    const startTime = item.startTime ? formatTimeOnly(item.startTime) : null;
    const endTime = item.endTime ? formatTimeOnly(item.endTime) : null;
    const recurrenceRule = item.recurrenceRule
      ? (recurrenceRuleSchema.safeParse(item.recurrenceRule).data ?? null)
      : null;
    const deadlineDate = item.deadlineAt
      ? getTodayInTimeZone(interaction.timezone, item.deadlineAt)
      : null;

    let validationState = item.validationState;
    let validationMessages = Array.isArray(item.validationMessages)
      ? (item.validationMessages as string[])
      : [];
    let conflicts: SerializedConflict[] = [];

    if (status === "draft" || status === "needs_clarification") {
      const evalResult = evaluateDraftItem({
        title: item.title,
        activityDate,
        startTime,
        endTime,
        durationMinutes: item.durationMinutes,
        categoryName: item.categoryName,
        recurrenceRule,
        scheduleRequested: item.scheduleRequested,
        categories: userContext.categories,
        existingOccurrences,
        timeZone: interaction.timezone,
        now
      });
      validationState = evalResult.validationState;
      validationMessages = evalResult.messages;
      conflicts = evalResult.conflicts;
    }

    return {
      id: item.id,
      title: item.title,
      activityDate,
      startTime,
      endTime,
      durationMinutes: item.durationMinutes,
      categoryName: item.categoryName,
      priority: item.priority,
      flexibility: item.flexibility,
      recurrenceRule,
      deadlineDate,
      notes: item.notes,
      scheduleRequested: item.scheduleRequested,
      validationState,
      validationMessages,
      conflicts,
      createdTaskId: item.createdTaskId,
      createdOccurrenceId: item.createdOccurrenceId,
      createdTemplateId: item.createdTemplateId
    };
  });

  const clarificationQuestions = Array.isArray(interaction.clarificationQuestions)
    ? (interaction.clarificationQuestions as AIClarificationQuestion[])
    : [];
  const clarificationHistory = Array.isArray(interaction.clarificationHistory)
    ? (interaction.clarificationHistory as ClarificationTurn[])
    : [];

  return {
    id: interaction.id,
    rawInput: interaction.rawInput,
    requestDate: formatDateOnly(interaction.requestDate),
    timezone: interaction.timezone,
    status,
    provider: interaction.provider,
    model: interaction.model,
    clarificationQuestion: clarificationQuestions[0] ?? null,
    clarificationRounds: interaction.clarificationRounds,
    maxClarificationRounds: env.AI_MAX_CLARIFICATION_ROUNDS,
    clarificationHistory,
    errorCode: interaction.errorCode,
    expiresAt: interaction.expiresAt.toISOString(),
    confirmedAt: interaction.confirmedAt ? interaction.confirmedAt.toISOString() : null,
    hasConflicts: items.some((item) => item.conflicts.length > 0),
    items,
    createdAt: interaction.createdAt.toISOString(),
    updatedAt: interaction.updatedAt.toISOString()
  };
}

export async function parseActivity(
  userId: string,
  input: { text: string; contextDate?: string | null }
) {
  const now = new Date();
  const userContext = await loadUserAIContext(userId);
  const requestDate = getTodayInTimeZone(userContext.timezone, now);
  const expiresAt = new Date(now.getTime() + env.AI_DRAFT_EXPIRY_HOURS * 60 * 60_000);

  const interaction = await prisma.aIInteraction.create({
    data: {
      userId,
      rawInput: input.text,
      requestDate: parseDateOnly(requestDate),
      timezone: userContext.timezone,
      status: "processing",
      expiresAt
    }
  });

  const context: AIParseContext = {
    referenceDatetimeIso: now.toISOString(),
    referenceDate: requestDate,
    timezone: userContext.timezone,
    locale: "id-ID",
    activeDays: userContext.activeDays,
    activeStart: userContext.activeStart,
    activeEnd: userContext.activeEnd,
    categoryNames: userContext.categories.map((cat) => cat.name),
    selectedDateContext: input.contextDate ?? null
  };

  try {
    const provider = getAIProvider();
    const result = await invokeProviderWithRepair({
      provider,
      rawInput: input.text,
      context
    });

    const { clarificationRequired, primaryQuestion } = normalizeModelClarification(result.output);
    const datesToCheck = result.output.activities
      .map((a) => a.date)
      .filter((d): d is string => d !== null);
    const existingOccurrences = await loadOccurrencesForConflictCheck(
      prisma,
      userId,
      datesToCheck
    );

    const nextStatus: AIInteractionStatus = clarificationRequired ? "needs_clarification" : "draft";

    await prisma.$transaction(async (tx) => {
      await persistDraftItemsAndComputeState(
        tx,
        interaction.id,
        result.output.activities,
        userContext,
        existingOccurrences,
        now
      );

      await tx.aIInteraction.update({
        where: { id: interaction.id },
        data: {
          status: nextStatus,
          provider: result.provider,
          model: result.model,
          parsedOutput: result.output as Prisma.InputJsonValue,
          clarificationQuestions: primaryQuestion
            ? ([primaryQuestion] as Prisma.InputJsonValue)
            : ([] as Prisma.InputJsonValue),
          errorCode: null
        }
      });
    });

    return serializeInteraction(userId, interaction.id);
  } catch (error) {
    const appError = mapProviderErrorToAppError(error);
    await prisma.aIInteraction.update({
      where: { id: interaction.id },
      data: {
        status: "failed",
        errorCode: appError.code
      }
    });
    throw new AppError(appError.statusCode, appError.code, appError.message, {
      interactionId: interaction.id,
      rawInput: input.text
    });
  }
}

export async function getInteraction(userId: string, interactionId: string) {
  return serializeInteraction(userId, interactionId);
}

export async function clarifyInteraction(
  userId: string,
  interactionId: string,
  answer: string
) {
  const existing = await prisma.aIInteraction.findFirst({
    where: { id: interactionId, userId }
  });
  if (!existing) {
    throw new AppError(404, "NOT_FOUND", "Interaksi AI tidak ditemukan.");
  }

  const now = new Date();
  if (existing.expiresAt.getTime() <= now.getTime()) {
    await prisma.aIInteraction.update({
      where: { id: existing.id },
      data: { status: "expired" }
    });
    throw new AppError(410, "DRAFT_EXPIRED", "Draft AI sudah kedaluwarsa. Buat permintaan baru.");
  }

  if (existing.status !== "needs_clarification" && existing.status !== "draft") {
    throw new AppError(
      409,
      "INVALID_STATE_TRANSITION",
      "Interaksi ini tidak dapat menerima klarifikasi."
    );
  }

  // Enforce max 3 clarification rounds (DEC-04B) WITHOUT calling the provider.
  if (existing.clarificationRounds >= env.AI_MAX_CLARIFICATION_ROUNDS) {
    throw new AppError(
      422,
      "AI_CLARIFICATION_LIMIT_REACHED",
      `Batas maksimal ${env.AI_MAX_CLARIFICATION_ROUNDS} putaran klarifikasi telah tercapai. Silakan edit draft secara manual.`
    );
  }

  const userContext = await loadUserAIContext(userId);
  const existingQuestions = Array.isArray(existing.clarificationQuestions)
    ? (existing.clarificationQuestions as AIClarificationQuestion[])
    : [];
  const prevHistory = Array.isArray(existing.clarificationHistory)
    ? (existing.clarificationHistory as ClarificationTurn[])
    : [];
  const nextRound = existing.clarificationRounds + 1;
  const nextHistory: ClarificationTurn[] = [
    ...prevHistory,
    {
      round: nextRound,
      question: existingQuestions[0]?.question ?? "Informasi tambahan",
      answer
    }
  ];

  const context: AIParseContext = {
    referenceDatetimeIso: now.toISOString(),
    referenceDate: formatDateOnly(existing.requestDate),
    timezone: existing.timezone,
    locale: "id-ID",
    activeDays: userContext.activeDays,
    activeStart: userContext.activeStart,
    activeEnd: userContext.activeEnd,
    categoryNames: userContext.categories.map((cat) => cat.name)
  };

  try {
    const provider = getAIProvider();
    const result = await invokeProviderWithRepair({
      provider,
      rawInput: existing.rawInput,
      context,
      clarificationHistory: nextHistory
    });

    const { clarificationRequired, primaryQuestion } = normalizeModelClarification(result.output);
    const datesToCheck = result.output.activities
      .map((a) => a.date)
      .filter((d): d is string => d !== null);
    const existingOccurrences = await loadOccurrencesForConflictCheck(
      prisma,
      userId,
      datesToCheck
    );

    const nextStatus: AIInteractionStatus = clarificationRequired ? "needs_clarification" : "draft";

    await prisma.$transaction(async (tx) => {
      await persistDraftItemsAndComputeState(
        tx,
        existing.id,
        result.output.activities,
        userContext,
        existingOccurrences,
        now
      );

      await tx.aIInteraction.update({
        where: { id: existing.id },
        data: {
          status: nextStatus,
          provider: result.provider,
          model: result.model,
          parsedOutput: result.output as Prisma.InputJsonValue,
          clarificationQuestions: primaryQuestion
            ? ([primaryQuestion] as Prisma.InputJsonValue)
            : ([] as Prisma.InputJsonValue),
          clarificationRounds: nextRound,
          clarificationHistory: nextHistory as Prisma.InputJsonValue,
          errorCode: null
        }
      });
    });

    return serializeInteraction(userId, existing.id);
  } catch (error) {
    const appError = mapProviderErrorToAppError(error);
    // Keep existing draft items & status intact so user input is never lost.
    throw new AppError(appError.statusCode, appError.code, appError.message, {
      interactionId: existing.id,
      rawInput: existing.rawInput
    });
  }
}

export async function updateDraftItem(
  userId: string,
  interactionId: string,
  itemId: string,
  patch: UpdateDraftItemInput
) {
  const interaction = await prisma.aIInteraction.findFirst({
    where: { id: interactionId, userId },
    include: { draftItems: { where: { id: itemId } } }
  });
  if (!interaction) {
    throw new AppError(404, "NOT_FOUND", "Interaksi AI tidak ditemukan.");
  }

  const item = interaction.draftItems[0];
  if (!item) {
    throw new AppError(404, "NOT_FOUND", "Item draft tidak ditemukan.");
  }

  if (interaction.expiresAt.getTime() <= Date.now()) {
    await prisma.aIInteraction.update({
      where: { id: interaction.id },
      data: { status: "expired" }
    });
    throw new AppError(410, "DRAFT_EXPIRED", "Draft AI sudah kedaluwarsa.");
  }

  if (interaction.status !== "draft" && interaction.status !== "needs_clarification") {
    throw new AppError(409, "INVALID_STATE_TRANSITION", "Item draft tidak dapat diubah.");
  }

  const nextStartTime =
    patch.startTime !== undefined
      ? patch.startTime
      : item.startTime
        ? formatTimeOnly(item.startTime)
        : null;
  let nextEndTime =
    patch.endTime !== undefined
      ? patch.endTime
      : item.endTime
        ? formatTimeOnly(item.endTime)
        : null;
  let nextDuration =
    patch.durationMinutes !== undefined ? patch.durationMinutes : item.durationMinutes;

  if (nextStartTime && nextEndTime && timeToMinutes(nextEndTime) <= timeToMinutes(nextStartTime)) {
    throw new AppError(400, "VALIDATION_ERROR", "Waktu selesai harus setelah waktu mulai.");
  }
  if (nextStartTime && !nextEndTime && nextDuration) {
    nextEndTime = computeEndTime(nextStartTime, nextDuration);
  }
  if (nextStartTime && nextEndTime && patch.durationMinutes === undefined) {
    nextDuration = computeDurationMinutes(nextStartTime, nextEndTime);
  }

  const userContext = await loadUserAIContext(userId);
  const nextActivityDate =
    patch.activityDate !== undefined
      ? patch.activityDate
      : item.activityDate
        ? formatDateOnly(item.activityDate)
        : null;
  const nextTitle = patch.title ?? item.title;
  const nextCategoryName =
    patch.categoryName !== undefined ? patch.categoryName : item.categoryName;
  const nextRecurrence =
    patch.recurrenceRule !== undefined
      ? patch.recurrenceRule
      : item.recurrenceRule
        ? (recurrenceRuleSchema.safeParse(item.recurrenceRule).data ?? null)
        : null;
  const nextScheduleRequested =
    patch.scheduleRequested !== undefined ? patch.scheduleRequested : item.scheduleRequested;

  const existingOccurrences = nextActivityDate
    ? await loadOccurrencesForConflictCheck(prisma, userId, [nextActivityDate])
    : [];

  const evaluation = evaluateDraftItem({
    title: nextTitle,
    activityDate: nextActivityDate,
    startTime: nextStartTime,
    endTime: nextEndTime,
    durationMinutes: nextDuration,
    categoryName: nextCategoryName,
    recurrenceRule: nextRecurrence,
    scheduleRequested: nextScheduleRequested,
    categories: userContext.categories,
    existingOccurrences,
    timeZone: interaction.timezone,
    now: new Date()
  });

  await prisma.$transaction(async (tx) => {
    await tx.aIDraftItem.update({
      where: { id: item.id },
      data: {
        title: nextTitle,
        activityDate: nextActivityDate ? parseDateOnly(nextActivityDate) : null,
        startTime: evaluation.normalizedStartTime
          ? parseTimeOnly(evaluation.normalizedStartTime)
          : null,
        endTime: evaluation.normalizedEndTime
          ? parseTimeOnly(evaluation.normalizedEndTime)
          : null,
        durationMinutes: evaluation.normalizedDuration,
        categoryName: evaluation.normalizedCategoryName,
        ...(patch.priority !== undefined ? { priority: patch.priority } : {}),
        ...(patch.flexibility !== undefined ? { flexibility: patch.flexibility } : {}),
        ...(patch.recurrenceRule !== undefined
          ? {
              recurrenceRule: patch.recurrenceRule
                ? (patch.recurrenceRule as Prisma.InputJsonValue)
                : Prisma.JsonNull
            }
          : {}),
        ...(patch.deadlineDate !== undefined
          ? {
              deadlineAt: patch.deadlineDate
                ? localDateTimeToUtc(patch.deadlineDate, "23:59", interaction.timezone)
                : null
            }
          : {}),
        ...(patch.notes !== undefined ? { notes: patch.notes } : {}),
        scheduleRequested: nextScheduleRequested,
        validationState: evaluation.validationState,
        validationMessages: evaluation.messages as Prisma.InputJsonValue
      }
    });

    // If user manually edited while in needs_clarification, transition to draft for review.
    if (interaction.status === "needs_clarification") {
      await tx.aIInteraction.update({
        where: { id: interaction.id },
        data: { status: "draft", clarificationQuestions: [] }
      });
    }
  });

  return serializeInteraction(userId, interaction.id);
}

export async function deleteDraftItem(userId: string, interactionId: string, itemId: string) {
  const interaction = await prisma.aIInteraction.findFirst({
    where: { id: interactionId, userId },
    include: { draftItems: { select: { id: true } } }
  });
  if (!interaction) {
    throw new AppError(404, "NOT_FOUND", "Interaksi AI tidak ditemukan.");
  }

  if (interaction.status !== "draft" && interaction.status !== "needs_clarification") {
    throw new AppError(409, "INVALID_STATE_TRANSITION", "Item draft tidak dapat dihapus.");
  }

  const target = interaction.draftItems.find((d) => d.id === itemId);
  if (!target) {
    throw new AppError(404, "NOT_FOUND", "Item draft tidak ditemukan.");
  }

  await prisma.aIDraftItem.delete({ where: { id: target.id } });
  return serializeInteraction(userId, interaction.id);
}

export async function cancelInteraction(userId: string, interactionId: string) {
  const interaction = await prisma.aIInteraction.findFirst({
    where: { id: interactionId, userId }
  });
  if (!interaction) {
    throw new AppError(404, "NOT_FOUND", "Interaksi AI tidak ditemukan.");
  }

  if (interaction.status === "confirmed") {
    throw new AppError(
      409,
      "INVALID_STATE_TRANSITION",
      "Draft yang sudah dikonfirmasi tidak dapat dibatalkan."
    );
  }

  if (interaction.status !== "cancelled") {
    await prisma.aIInteraction.update({
      where: { id: interaction.id },
      data: { status: "cancelled" }
    });
  }

  return serializeInteraction(userId, interaction.id);
}

export async function confirmInteraction(userId: string, interactionId: string) {
  const userContext = await loadUserAIContext(userId);

  const txResult = await prisma.$transaction(async (tx) => {
    // Lock interaction row for idempotency & race safety.
    const locked = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM ai_interactions
      WHERE id = ${interactionId}::uuid AND user_id = ${userId}::uuid
      FOR UPDATE
    `;
    if (locked.length === 0) {
      throw new AppError(404, "NOT_FOUND", "Interaksi AI tidak ditemukan.");
    }

    const interaction = await tx.aIInteraction.findUniqueOrThrow({
      where: { id: interactionId },
      include: { draftItems: { orderBy: { createdAt: "asc" } } }
    });

    // Idempotent confirmation: if already confirmed, return previously created resources.
    if (interaction.status === "confirmed") {
      return {
        alreadyConfirmed: true,
        interactionId: interaction.id,
        taskIds: interaction.draftItems
          .map((i) => i.createdTaskId)
          .filter((id): id is string => id !== null),
        occurrenceIds: interaction.draftItems
          .map((i) => i.createdOccurrenceId)
          .filter((id): id is string => id !== null),
        templateIds: interaction.draftItems
          .map((i) => i.createdTemplateId)
          .filter((id): id is string => id !== null)
      };
    }

    const now = new Date();
    if (interaction.expiresAt.getTime() <= now.getTime()) {
      throw new AppError(410, "DRAFT_EXPIRED", "Draft AI sudah kedaluwarsa.");
    }

    if (interaction.status === "needs_clarification") {
      throw new AppError(
        409,
        "AI_CLARIFICATION_REQUIRED",
        "Jawab pertanyaan klarifikasi atau lengkapi draft terlebih dahulu."
      );
    }

    if (interaction.status !== "draft") {
      throw new AppError(
        409,
        "DRAFT_NOT_CONFIRMED",
        "Draft ini tidak dalam status siap disimpan."
      );
    }

    if (interaction.draftItems.length === 0) {
      throw new AppError(400, "VALIDATION_ERROR", "Tidak ada item draft untuk disimpan.");
    }

    // Re-read & re-validate ALL items atomically (DEC-12).
    const datesToCheck = interaction.draftItems
      .map((item) => (item.activityDate ? formatDateOnly(item.activityDate) : null))
      .filter((d): d is string => d !== null);
    const existingOccurrences = await loadOccurrencesForConflictCheck(tx, userId, datesToCheck);

    const allConflicts: Array<{ itemId: string; title: string; conflicts: SerializedConflict[] }> =
      [];

    for (const item of interaction.draftItems) {
      const activityDate = item.activityDate ? formatDateOnly(item.activityDate) : null;
      const startTime = item.startTime ? formatTimeOnly(item.startTime) : null;
      const endTime = item.endTime ? formatTimeOnly(item.endTime) : null;
      const recurrenceRule = item.recurrenceRule
        ? (recurrenceRuleSchema.safeParse(item.recurrenceRule).data ?? null)
        : null;

      if (item.recurrenceRule && !recurrenceRule) {
        throw new AppError(
          422,
          "VALIDATION_ERROR",
          `Aturan pengulangan pada "${item.title}" tidak valid.`
        );
      }

      const evalResult = evaluateDraftItem({
        title: item.title,
        activityDate,
        startTime,
        endTime,
        durationMinutes: item.durationMinutes,
        categoryName: item.categoryName,
        recurrenceRule,
        scheduleRequested: item.scheduleRequested,
        categories: userContext.categories,
        existingOccurrences,
        timeZone: interaction.timezone,
        now
      });

      if (evalResult.validationState === "invalid") {
        throw new AppError(
          422,
          "VALIDATION_ERROR",
          `Item "${item.title}" tidak valid: ${evalResult.messages.join(" ")}`
        );
      }

      if (evalResult.conflicts.length > 0) {
        allConflicts.push({
          itemId: item.id,
          title: item.title,
          conflicts: evalResult.conflicts
        });
      }

      // Check internal batch overlaps between scheduled one-time items.
      if (activityDate && evalResult.normalizedStartTime && evalResult.normalizedEndTime) {
        const startUtc = localDateTimeToUtc(
          activityDate,
          evalResult.normalizedStartTime,
          interaction.timezone
        );
        const endUtc = localDateTimeToUtc(
          activityDate,
          evalResult.normalizedEndTime,
          interaction.timezone
        );
        existingOccurrences.push({
          id: `batch:${item.id}`,
          taskId: `batch:${item.id}`,
          title: item.title,
          scheduleDate: activityDate,
          plannedStartAt: startUtc,
          plannedEndAt: endUtc,
          durationMinutes: Math.max(1, Math.round((endUtc.getTime() - startUtc.getTime()) / 60_000)),
          priority: item.priority,
          flexibility: item.flexibility,
          status: "scheduled",
          timezone: interaction.timezone
        });
      }
    }

    if (allConflicts.length > 0) {
      throw new AppError(
        409,
        "SCHEDULE_CONFLICT",
        "Terdapat benturan jadwal pada draft. Ubah waktu atau simpan tanpa jadwal sebelum konfirmasi.",
        allConflicts
      );
    }

    const createdTaskIds: string[] = [];
    const createdOccurrenceIds: string[] = [];
    const createdTemplateIds: string[] = [];

    for (const item of interaction.draftItems) {
      const matchedCategory = findCategoryByNameCaseInsensitive(
        userContext.categories,
        item.categoryName
      );
      const activityDate = item.activityDate ? formatDateOnly(item.activityDate) : null;
      const startTime = item.startTime ? formatTimeOnly(item.startTime) : null;
      const endTime = item.endTime ? formatTimeOnly(item.endTime) : null;
      const recurrenceRule = item.recurrenceRule
        ? (recurrenceRuleSchema.safeParse(item.recurrenceRule).data ?? null)
        : null;

      const task = await tx.task.create({
        data: {
          userId,
          categoryId: matchedCategory?.id ?? null,
          title: item.title,
          notes: item.notes,
          priority: item.priority,
          flexibility: item.flexibility,
          estimatedDurationMinutes: item.durationMinutes,
          deadline: item.deadlineAt
            ? parseDateOnly(getTodayInTimeZone(interaction.timezone, item.deadlineAt))
            : null,
          status: "active"
        }
      });
      createdTaskIds.push(task.id);

      let createdOccurrenceId: string | null = null;
      let createdTemplateId: string | null = null;

      if (recurrenceRule && startTime && endTime) {
        const durationMinutes =
          item.durationMinutes ?? Math.max(1, computeDurationMinutes(startTime, endTime));
        const template = await tx.scheduleTemplate.create({
          data: {
            userId,
            taskId: task.id,
            timezone: interaction.timezone,
            localStartTime: parseTimeOnly(startTime),
            localEndTime: parseTimeOnly(endTime),
            startsOn: parseDateOnly(recurrenceRule.starts_on),
            endsOn: recurrenceRule.ends_on ? parseDateOnly(recurrenceRule.ends_on) : null,
            durationMinutes,
            status: "active",
            days: {
              create: recurrenceRule.iso_weekdays.map((isoWeekday) => ({ isoWeekday }))
            }
          },
          include: {
            days: { orderBy: { isoWeekday: "asc" } },
            task: { select: { priority: true, flexibility: true } }
          }
        });
        createdTemplateId = template.id;
        createdTemplateIds.push(template.id);

        await generateOccurrencesForTemplate(tx, template);

        const generatedOccs = await tx.scheduleOccurrence.findMany({
          where: { templateId: template.id },
          orderBy: { plannedStartAt: "asc" },
          select: { id: true, plannedStartAt: true }
        });
        for (const occ of generatedOccs) {
          createdOccurrenceIds.push(occ.id);
          const reminders = buildReminderRows(
            occ.id,
            occ.plannedStartAt,
            userContext.reminderSettings
          );
          if (reminders.length > 0) {
            await tx.reminder.createMany({ data: reminders, skipDuplicates: true });
          }
        }
      } else if (activityDate && startTime && endTime) {
        const plannedStartAt = localDateTimeToUtc(activityDate, startTime, interaction.timezone);
        const plannedEndAt = localDateTimeToUtc(activityDate, endTime, interaction.timezone);
        const durationMinutes = Math.max(
          1,
          Math.round((plannedEndAt.getTime() - plannedStartAt.getTime()) / 60_000)
        );

        const occ = await tx.scheduleOccurrence.create({
          data: {
            userId,
            taskId: task.id,
            scheduleDate: parseDateOnly(activityDate),
            timezone: interaction.timezone,
            plannedStartAt,
            plannedEndAt,
            durationMinutes,
            priority: task.priority,
            flexibility: task.flexibility,
            status: "scheduled",
            originKey: `ai-draft:${item.id}`
          }
        });
        createdOccurrenceId = occ.id;
        createdOccurrenceIds.push(occ.id);

        const reminders = buildReminderRows(
          occ.id,
          occ.plannedStartAt,
          userContext.reminderSettings
        );
        if (reminders.length > 0) {
          await tx.reminder.createMany({ data: reminders, skipDuplicates: true });
        }
      }

      await tx.aIDraftItem.update({
        where: { id: item.id },
        data: {
          createdTaskId: task.id,
          createdOccurrenceId,
          createdTemplateId,
          validationState: "valid",
          validationMessages: []
        }
      });
    }

    await tx.aIInteraction.update({
      where: { id: interaction.id },
      data: {
        status: "confirmed",
        confirmedAt: now
      }
    });

    return {
      alreadyConfirmed: false,
      interactionId: interaction.id,
      taskIds: createdTaskIds,
      occurrenceIds: createdOccurrenceIds,
      templateIds: createdTemplateIds
    };
  });

  const detail = await serializeInteraction(userId, interactionId);
  return {
    interaction: detail,
    alreadyConfirmed: txResult.alreadyConfirmed,
    created: {
      taskIds: txResult.taskIds,
      occurrenceIds: txResult.occurrenceIds,
      templateIds: txResult.templateIds
    }
  };
}
