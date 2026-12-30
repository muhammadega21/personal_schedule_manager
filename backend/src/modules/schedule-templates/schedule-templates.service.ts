import { Prisma, ScheduleFlexibility, TaskPriority, TemplateStatus } from "@prisma/client";
import { env } from "../../config/env.js";
import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../shared/errors.js";
import {
  addDaysToDateOnly,
  compareDateOnly,
  computeDurationMinutes,
  formatDateOnly,
  formatTimeOnly,
  getIsoWeekday,
  getTodayInTimeZone,
  localDateTimeToUtc,
  parseDateOnly,
  parseTimeOnly,
  timeToMinutes
} from "../../shared/time.js";
import {
  CreateTemplateInput,
  GenerateOccurrencesInput,
  ListTemplatesQuery,
  UpdateTemplateInput
} from "./schedule-templates.schema.js";

export type RecurrenceWindowInput = {
  startsOn: string;
  endsOn: string | null;
  isoWeekdays: number[];
  fromDate: string;
  toDate: string;
};

/**
 * Pure function: computes sorted local dates (YYYY-MM-DD) within [fromDate, toDate]
 * clamped to [startsOn, endsOn] that match one of the selected ISO weekdays (1=Mon..7=Sun).
 */
export function computeMatchingDates(input: RecurrenceWindowInput): string[] {
  const weekdaySet = new Set(input.isoWeekdays);
  if (weekdaySet.size === 0) return [];

  const startBound =
    compareDateOnly(input.fromDate, input.startsOn) >= 0 ? input.fromDate : input.startsOn;
  const endBound =
    input.endsOn && compareDateOnly(input.endsOn, input.toDate) < 0
      ? input.endsOn
      : input.toDate;

  if (compareDateOnly(startBound, endBound) > 0) {
    return [];
  }

  const results: string[] = [];
  let cursor = startBound;
  while (compareDateOnly(cursor, endBound) <= 0) {
    if (weekdaySet.has(getIsoWeekday(cursor))) {
      results.push(cursor);
    }
    cursor = addDaysToDateOnly(cursor, 1);
  }
  return results;
}

export function buildTemplateOriginKey(templateId: string, scheduleDate: string): string {
  return `template:${templateId}:${scheduleDate}`;
}

type DbClient = Prisma.TransactionClient | typeof prisma;

type TemplateGenerationRecord = {
  id: string;
  userId: string;
  taskId: string;
  timezone: string;
  localStartTime: Date;
  localEndTime: Date;
  startsOn: Date;
  endsOn: Date | null;
  durationMinutes: number;
  status: TemplateStatus;
  generatedUntil: Date | null;
  days: Array<{ isoWeekday: number }>;
  task: {
    priority: TaskPriority;
    flexibility: ScheduleFlexibility;
  };
};

export async function generateOccurrencesForTemplate(
  db: DbClient,
  template: TemplateGenerationRecord,
  options?: {
    todayDateStr?: string;
    horizonDays?: number;
    fromDate?: string;
    toDate?: string;
  }
): Promise<{ createdCount: number; matchedDates: string[]; windowStart: string; windowEnd: string }> {
  const horizonDays = options?.horizonDays ?? env.RECURRENCE_HORIZON_DAYS;
  const todayStr = options?.todayDateStr ?? getTodayInTimeZone(template.timezone);
  const windowStart = options?.fromDate ?? todayStr;
  const windowEnd = options?.toDate ?? addDaysToDateOnly(todayStr, horizonDays);

  if (template.status !== "active") {
    return { createdCount: 0, matchedDates: [], windowStart, windowEnd };
  }

  const startsOnStr = formatDateOnly(template.startsOn);
  const endsOnStr = template.endsOn ? formatDateOnly(template.endsOn) : null;
  const isoWeekdays = template.days.map((day) => day.isoWeekday);

  const matchedDates = computeMatchingDates({
    startsOn: startsOnStr,
    endsOn: endsOnStr,
    isoWeekdays,
    fromDate: windowStart,
    toDate: windowEnd
  });

  if (matchedDates.length === 0) {
    return { createdCount: 0, matchedDates: [], windowStart, windowEnd };
  }

  const startTimeStr = formatTimeOnly(template.localStartTime);
  const endTimeStr = formatTimeOnly(template.localEndTime);

  const rows = matchedDates.map((dateStr) => {
    const plannedStartAt = localDateTimeToUtc(dateStr, startTimeStr, template.timezone);
    const plannedEndAt = localDateTimeToUtc(dateStr, endTimeStr, template.timezone);
    return {
      userId: template.userId,
      taskId: template.taskId,
      templateId: template.id,
      scheduleDate: parseDateOnly(dateStr),
      timezone: template.timezone,
      plannedStartAt,
      plannedEndAt,
      durationMinutes: template.durationMinutes,
      priority: template.task.priority,
      flexibility: template.task.flexibility,
      status: "scheduled" as const,
      originKey: buildTemplateOriginKey(template.id, dateStr)
    };
  });

  const insertResult = await db.scheduleOccurrence.createMany({
    data: rows,
    skipDuplicates: true
  });

  const effectiveEnd =
    endsOnStr && compareDateOnly(endsOnStr, windowEnd) < 0 ? endsOnStr : windowEnd;
  const currentGeneratedUntil = template.generatedUntil
    ? formatDateOnly(template.generatedUntil)
    : null;

  if (!currentGeneratedUntil || compareDateOnly(effectiveEnd, currentGeneratedUntil) > 0) {
    await db.scheduleTemplate.update({
      where: { id: template.id },
      data: { generatedUntil: parseDateOnly(effectiveEnd) }
    });
  }

  return {
    createdCount: insertResult.count,
    matchedDates,
    windowStart,
    windowEnd
  };
}

/**
 * Syncs ONLY future unstarted, unlocked occurrences when a template is edited.
 * Historical dates (< today), completed, in_progress, postponed, skipped, and locked occurrences
 * are NEVER modified or deleted.
 */
async function syncFutureOccurrencesForTemplate(
  tx: Prisma.TransactionClient,
  template: TemplateGenerationRecord,
  todayStr: string
): Promise<{ removedCount: number; updatedCount: number; createdCount: number }> {
  const horizonEnd = addDaysToDateOnly(todayStr, env.RECURRENCE_HORIZON_DAYS);
  const startsOnStr = formatDateOnly(template.startsOn);
  const endsOnStr = template.endsOn ? formatDateOnly(template.endsOn) : null;
  const isoWeekdays = template.days.map((day) => day.isoWeekday);
  const weekdaySet = new Set(isoWeekdays);

  // Only inspect future, unstarted, unlocked occurrences linked to this template
  const futureEditableOccurrences = await tx.scheduleOccurrence.findMany({
    where: {
      userId: template.userId,
      templateId: template.id,
      status: "scheduled",
      lockedAt: null,
      scheduleDate: { gte: parseDateOnly(todayStr) }
    }
  });

  const startTimeStr = formatTimeOnly(template.localStartTime);
  const endTimeStr = formatTimeOnly(template.localEndTime);

  const idsToDelete: string[] = [];
  let updatedCount = 0;

  for (const occ of futureEditableOccurrences) {
    const occDateStr = formatDateOnly(occ.scheduleDate);
    const inRange =
      compareDateOnly(occDateStr, startsOnStr) >= 0 &&
      (!endsOnStr || compareDateOnly(occDateStr, endsOnStr) <= 0);
    const matchesDay = weekdaySet.has(getIsoWeekday(occDateStr));

    if (!inRange || !matchesDay) {
      idsToDelete.push(occ.id);
      continue;
    }

    const newStartAt = localDateTimeToUtc(occDateStr, startTimeStr, template.timezone);
    const newEndAt = localDateTimeToUtc(occDateStr, endTimeStr, template.timezone);

    const changed =
      occ.plannedStartAt.getTime() !== newStartAt.getTime() ||
      occ.plannedEndAt.getTime() !== newEndAt.getTime() ||
      occ.durationMinutes !== template.durationMinutes ||
      occ.timezone !== template.timezone;

    if (changed) {
      await tx.scheduleOccurrence.update({
        where: { id: occ.id },
        data: {
          plannedStartAt: newStartAt,
          plannedEndAt: newEndAt,
          durationMinutes: template.durationMinutes,
          timezone: template.timezone,
          version: { increment: 1 }
        }
      });
      updatedCount += 1;
    }
  }

  let removedCount = 0;
  if (idsToDelete.length > 0) {
    // Safety: ensure we only delete scheduled, unlocked occurrences that have no logs or proposals.
    const removable = await tx.scheduleOccurrence.findMany({
      where: {
        id: { in: idsToDelete },
        status: "scheduled",
        lockedAt: null,
        logs: { none: {} },
        proposalItems: { none: {} }
      },
      select: { id: true }
    });
    if (removable.length > 0) {
      const deleted = await tx.scheduleOccurrence.deleteMany({
        where: { id: { in: removable.map((item) => item.id) } }
      });
      removedCount = deleted.count;
    }
  }

  let createdCount = 0;
  if (template.status === "active") {
    const genResult = await generateOccurrencesForTemplate(tx, template, {
      todayDateStr: todayStr,
      fromDate: todayStr,
      toDate: horizonEnd
    });
    createdCount = genResult.createdCount;
  }

  return { removedCount, updatedCount, createdCount };
}

function serializeTemplate(
  template: {
    id: string;
    taskId: string;
    timezone: string;
    localStartTime: Date;
    localEndTime: Date;
    startsOn: Date;
    endsOn: Date | null;
    status: TemplateStatus;
    durationMinutes: number;
    generatedUntil: Date | null;
    createdAt: Date;
    updatedAt: Date;
    days: Array<{ isoWeekday: number }>;
    task: {
      id: string;
      title: string;
      priority: TaskPriority;
      flexibility: ScheduleFlexibility;
      status: string;
      category: { id: string; name: string; color: string } | null;
    };
    occurrences?: Array<{
      id: string;
      scheduleDate: Date;
      plannedStartAt: Date;
      plannedEndAt: Date;
      status: string;
    }>;
    _count?: { occurrences: number };
  }
) {
  const isoWeekdays = template.days.map((day) => day.isoWeekday).sort((a, b) => a - b);
  const startsOnStr = formatDateOnly(template.startsOn);
  const endsOnStr = template.endsOn ? formatDateOnly(template.endsOn) : null;
  const startTimeStr = formatTimeOnly(template.localStartTime);
  const endTimeStr = formatTimeOnly(template.localEndTime);
  const todayStr = getTodayInTimeZone(template.timezone);
  const previewDates = computeMatchingDates({
    startsOn: startsOnStr,
    endsOn: endsOnStr,
    isoWeekdays,
    fromDate: todayStr,
    toDate: addDaysToDateOnly(todayStr, env.RECURRENCE_HORIZON_DAYS)
  }).slice(0, 6);

  const nextOccurrence = template.occurrences?.[0] ?? null;

  return {
    id: template.id,
    taskId: template.taskId,
    task: template.task,
    timezone: template.timezone,
    localStartTime: startTimeStr,
    localEndTime: endTimeStr,
    startsOn: startsOnStr,
    endsOn: endsOnStr,
    status: template.status,
    durationMinutes: template.durationMinutes,
    generatedUntil: template.generatedUntil ? formatDateOnly(template.generatedUntil) : null,
    isoWeekdays,
    occurrenceCount: template._count?.occurrences ?? 0,
    nextOccurrence: nextOccurrence
      ? {
          id: nextOccurrence.id,
          scheduleDate: formatDateOnly(nextOccurrence.scheduleDate),
          plannedStartAt: nextOccurrence.plannedStartAt,
          plannedEndAt: nextOccurrence.plannedEndAt,
          status: nextOccurrence.status
        }
      : null,
    previewDates,
    createdAt: template.createdAt,
    updatedAt: template.updatedAt
  };
}

async function getUserTimezone(userId: string): Promise<string> {
  const preferences = await prisma.userPreference.findUnique({
    where: { userId },
    select: { timezone: true }
  });
  return preferences?.timezone ?? "Asia/Jakarta";
}

export async function listTemplates(userId: string, query: ListTemplatesQuery) {
  const now = new Date();
  const templates = await prisma.scheduleTemplate.findMany({
    where: {
      userId,
      ...(query.status !== "all" ? { status: query.status } : {}),
      ...(query.taskId ? { taskId: query.taskId } : {})
    },
    orderBy: [{ status: "asc" }, { updatedAt: "desc" }],
    include: {
      days: { orderBy: { isoWeekday: "asc" } },
      task: {
        select: {
          id: true,
          title: true,
          priority: true,
          flexibility: true,
          status: true,
          category: { select: { id: true, name: true, color: true } }
        }
      },
      occurrences: {
        where: {
          status: { in: ["scheduled", "in_progress", "postponed"] },
          plannedEndAt: { gte: now }
        },
        orderBy: { plannedStartAt: "asc" },
        take: 1,
        select: {
          id: true,
          scheduleDate: true,
          plannedStartAt: true,
          plannedEndAt: true,
          status: true
        }
      },
      _count: {
        select: { occurrences: true }
      }
    }
  });

  return templates.map(serializeTemplate);
}

export async function getTemplateDetail(userId: string, templateId: string) {
  const template = await prisma.scheduleTemplate.findFirst({
    where: { id: templateId, userId },
    include: {
      days: { orderBy: { isoWeekday: "asc" } },
      task: {
        select: {
          id: true,
          title: true,
          priority: true,
          flexibility: true,
          status: true,
          category: { select: { id: true, name: true, color: true } }
        }
      },
      occurrences: {
        orderBy: { scheduleDate: "asc" },
        take: 30,
        select: {
          id: true,
          scheduleDate: true,
          plannedStartAt: true,
          plannedEndAt: true,
          durationMinutes: true,
          status: true,
          version: true,
          originKey: true
        }
      },
      _count: {
        select: { occurrences: true }
      }
    }
  });

  if (!template) {
    throw new AppError(404, "NOT_FOUND", "Template jadwal tidak ditemukan.");
  }

  return {
    ...serializeTemplate(template),
    occurrences: template.occurrences.map((occ) => ({
      id: occ.id,
      scheduleDate: formatDateOnly(occ.scheduleDate),
      plannedStartAt: occ.plannedStartAt,
      plannedEndAt: occ.plannedEndAt,
      durationMinutes: occ.durationMinutes,
      status: occ.status,
      version: occ.version,
      originKey: occ.originKey
    }))
  };
}

export async function createTemplate(userId: string, input: CreateTemplateInput) {
  const task = await prisma.task.findFirst({
    where: { id: input.taskId, userId },
    select: { id: true, priority: true, flexibility: true }
  });
  if (!task) {
    throw new AppError(404, "NOT_FOUND", "Aktivitas tidak ditemukan.");
  }

  const timezone = input.timezone ?? (await getUserTimezone(userId));
  const durationMinutes = computeDurationMinutes(input.localStartTime, input.localEndTime);

  const created = await prisma.$transaction(async (tx) => {
    const template = await tx.scheduleTemplate.create({
      data: {
        userId,
        taskId: task.id,
        timezone,
        localStartTime: parseTimeOnly(input.localStartTime),
        localEndTime: parseTimeOnly(input.localEndTime),
        startsOn: parseDateOnly(input.startsOn),
        endsOn: input.endsOn ? parseDateOnly(input.endsOn) : null,
        durationMinutes,
        status: input.status,
        days: {
          create: input.isoWeekdays.map((isoWeekday) => ({ isoWeekday }))
        }
      },
      include: {
        days: { orderBy: { isoWeekday: "asc" } },
        task: { select: { priority: true, flexibility: true } }
      }
    });

    const generation =
      template.status === "active"
        ? await generateOccurrencesForTemplate(tx, template)
        : { createdCount: 0 };

    return { templateId: template.id, generatedCount: generation.createdCount };
  });

  const detail = await getTemplateDetail(userId, created.templateId);
  return { template: detail, generatedCount: created.generatedCount };
}

export async function updateTemplate(
  userId: string,
  templateId: string,
  input: UpdateTemplateInput
) {
  const existing = await prisma.scheduleTemplate.findFirst({
    where: { id: templateId, userId },
    include: {
      days: { orderBy: { isoWeekday: "asc" } },
      task: { select: { priority: true, flexibility: true } }
    }
  });

  if (!existing) {
    throw new AppError(404, "NOT_FOUND", "Template jadwal tidak ditemukan.");
  }

  if (existing.status === "archived") {
    throw new AppError(
      409,
      "INVALID_STATE_TRANSITION",
      "Template yang sudah diarsipkan tidak dapat diubah."
    );
  }

  const nextStartTime = input.localStartTime ?? formatTimeOnly(existing.localStartTime);
  const nextEndTime = input.localEndTime ?? formatTimeOnly(existing.localEndTime);
  if (timeToMinutes(nextEndTime) <= timeToMinutes(nextStartTime)) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "Waktu selesai harus setelah waktu mulai.",
      { field: "localEndTime" }
    );
  }

  const nextStartsOn = input.startsOn ?? formatDateOnly(existing.startsOn);
  const nextEndsOn =
    input.endsOn !== undefined
      ? input.endsOn
      : existing.endsOn
        ? formatDateOnly(existing.endsOn)
        : null;
  if (nextEndsOn && compareDateOnly(nextEndsOn, nextStartsOn) < 0) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "Tanggal akhir tidak boleh lebih awal dari tanggal mulai.",
      { field: "endsOn" }
    );
  }

  const nextTimezone = input.timezone ?? existing.timezone;
  const nextStatus = input.status ?? existing.status;
  const nextDurationMinutes = computeDurationMinutes(nextStartTime, nextEndTime);
  const todayStr = getTodayInTimeZone(nextTimezone);

  const syncResult = await prisma.$transaction(async (tx) => {
    if (input.isoWeekdays !== undefined) {
      await tx.templateDay.deleteMany({ where: { templateId: existing.id } });
      await tx.templateDay.createMany({
        data: input.isoWeekdays.map((isoWeekday) => ({
          templateId: existing.id,
          isoWeekday
        }))
      });
    }

    const updated = await tx.scheduleTemplate.update({
      where: { id: existing.id },
      data: {
        timezone: nextTimezone,
        localStartTime: parseTimeOnly(nextStartTime),
        localEndTime: parseTimeOnly(nextEndTime),
        startsOn: parseDateOnly(nextStartsOn),
        endsOn: nextEndsOn ? parseDateOnly(nextEndsOn) : null,
        durationMinutes: nextDurationMinutes,
        status: nextStatus
      },
      include: {
        days: { orderBy: { isoWeekday: "asc" } },
        task: { select: { priority: true, flexibility: true } }
      }
    });

    return syncFutureOccurrencesForTemplate(tx, updated, todayStr);
  });

  const detail = await getTemplateDetail(userId, existing.id);
  return { template: detail, sync: syncResult };
}

export async function pauseTemplate(userId: string, templateId: string) {
  const existing = await prisma.scheduleTemplate.findFirst({
    where: { id: templateId, userId },
    select: { id: true, status: true }
  });

  if (!existing) {
    throw new AppError(404, "NOT_FOUND", "Template jadwal tidak ditemukan.");
  }

  if (existing.status === "archived") {
    throw new AppError(
      409,
      "INVALID_STATE_TRANSITION",
      "Template yang sudah diarsipkan tidak dapat dijeda."
    );
  }

  if (existing.status !== "paused") {
    // Pausing stops future generation while keeping all existing/historical occurrences intact.
    await prisma.scheduleTemplate.update({
      where: { id: existing.id },
      data: { status: "paused" }
    });
  }

  return getTemplateDetail(userId, existing.id);
}

export async function resumeTemplate(userId: string, templateId: string) {
  const existing = await prisma.scheduleTemplate.findFirst({
    where: { id: templateId, userId },
    select: { id: true, status: true }
  });

  if (!existing) {
    throw new AppError(404, "NOT_FOUND", "Template jadwal tidak ditemukan.");
  }

  if (existing.status === "archived") {
    throw new AppError(
      409,
      "INVALID_STATE_TRANSITION",
      "Template yang sudah diarsipkan tidak dapat diaktifkan kembali."
    );
  }

  const generated = await prisma.$transaction(async (tx) => {
    const updated = await tx.scheduleTemplate.update({
      where: { id: existing.id },
      data: { status: "active" },
      include: {
        days: { orderBy: { isoWeekday: "asc" } },
        task: { select: { priority: true, flexibility: true } }
      }
    });

    return generateOccurrencesForTemplate(tx, updated);
  });

  const detail = await getTemplateDetail(userId, existing.id);
  return { template: detail, generatedCount: generated.createdCount };
}

export async function archiveTemplate(userId: string, templateId: string) {
  const existing = await prisma.scheduleTemplate.findFirst({
    where: { id: templateId, userId },
    select: { id: true, status: true }
  });

  if (!existing) {
    throw new AppError(404, "NOT_FOUND", "Template jadwal tidak ditemukan.");
  }

  if (existing.status !== "archived") {
    // Archiving stops future generation while preserving all existing/historical occurrences.
    await prisma.scheduleTemplate.update({
      where: { id: existing.id },
      data: { status: "archived" }
    });
  }

  return getTemplateDetail(userId, existing.id);
}

export async function triggerTemplateGeneration(
  userId: string,
  templateId: string,
  input: GenerateOccurrencesInput
) {
  const existing = await prisma.scheduleTemplate.findFirst({
    where: { id: templateId, userId },
    include: {
      days: { orderBy: { isoWeekday: "asc" } },
      task: { select: { priority: true, flexibility: true } }
    }
  });

  if (!existing) {
    throw new AppError(404, "NOT_FOUND", "Template jadwal tidak ditemukan.");
  }

  if (existing.status !== "active") {
    throw new AppError(
      409,
      "INVALID_STATE_TRANSITION",
      "Hanya template aktif yang dapat menghasilkan jadwal baru."
    );
  }

  if (input.fromDate && input.toDate && compareDateOnly(input.toDate, input.fromDate) < 0) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "Tanggal akhir tidak boleh lebih awal dari tanggal mulai."
    );
  }

  const result = await prisma.$transaction(async (tx) => {
    return generateOccurrencesForTemplate(tx, existing, {
      horizonDays: input.horizonDays,
      fromDate: input.fromDate,
      toDate: input.toDate
    });
  });

  return result;
}

