import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../shared/errors.js";
import { formatDateOnly, parseDateOnly } from "../../shared/time.js";
import {
  findAvailableSlots,
  formatTimeInTimeZone,
  isImmovableOccurrence
} from "../scheduling/scheduling.engine.js";
import { loadEnginePreferences } from "../scheduling/scheduling.service.js";
import type { EngineOccurrence } from "../scheduling/scheduling.types.js";

const proposalInclude = {
  items: { include: { occurrence: { include: { task: { select: { title: true } } } } } }
} as const;

type ProposalRecord = {
  id: string;
  status: string;
  triggerReason: string;
  summary: string | null;
  expiresAt: Date;
  createdAt: Date;
  decidedAt: Date | null;
  items: Array<{
    id: string;
    occurrenceId: string;
    expectedVersion: number;
    oldScheduleDate: Date;
    newScheduleDate: Date;
    oldStartAt: Date;
    oldEndAt: Date;
    newStartAt: Date;
    newEndAt: Date;
    reason: string;
    occurrence: { task: { title: string } };
  }>;
};

type ReminderSettings = {
  before?: boolean;
  atStart?: boolean;
  after5?: boolean;
  inApp15?: boolean;
};

function buildReminderRows(occurrenceId: string, plannedStartAt: Date, settings: ReminderSettings) {
  const startIso = plannedStartAt.toISOString();
  const rows = [];
  if (settings.before !== false) {
    rows.push({
      occurrenceId,
      scheduledAt: new Date(plannedStartAt.getTime() - 15 * 60_000),
      reminderType: "before_start" as const,
      dedupeKey: `${occurrenceId}:before_start:${startIso}`
    });
  }
  if (settings.atStart !== false) {
    rows.push({
      occurrenceId,
      scheduledAt: plannedStartAt,
      reminderType: "at_start" as const,
      dedupeKey: `${occurrenceId}:at_start:${startIso}`
    });
  }
  if (settings.after5 !== false) {
    rows.push({
      occurrenceId,
      scheduledAt: new Date(plannedStartAt.getTime() + 5 * 60_000),
      reminderType: "after_start" as const,
      dedupeKey: `${occurrenceId}:after_start:${startIso}`
    });
  }
  if (settings.inApp15 !== false) {
    rows.push({
      occurrenceId,
      scheduledAt: new Date(plannedStartAt.getTime() + 15 * 60_000),
      reminderType: "in_app_confirmation" as const,
      dedupeKey: `${occurrenceId}:in_app_confirmation:${startIso}`
    });
  }
  return rows;
}

function serialize(proposal: ProposalRecord) {
  return {
    id: proposal.id,
    status: proposal.status,
    triggerReason: proposal.triggerReason,
    summary: proposal.summary,
    expiresAt: proposal.expiresAt.toISOString(),
    createdAt: proposal.createdAt.toISOString(),
    decidedAt: proposal.decidedAt?.toISOString() ?? null,
    items: proposal.items.map((item) => ({
      id: item.id,
      occurrenceId: item.occurrenceId,
      title: item.occurrence.task.title,
      expectedVersion: item.expectedVersion,
      oldScheduleDate: formatDateOnly(item.oldScheduleDate),
      newScheduleDate: formatDateOnly(item.newScheduleDate),
      oldStartAt: item.oldStartAt.toISOString(),
      oldEndAt: item.oldEndAt.toISOString(),
      newStartAt: item.newStartAt.toISOString(),
      newEndAt: item.newEndAt.toISOString(),
      reason: item.reason
    }))
  };
}

async function loadOccurrences(userId: string) {
  return prisma.scheduleOccurrence.findMany({
    where: { userId },
    include: { task: { select: { title: true } } },
    orderBy: { plannedStartAt: "asc" }
  });
}

export async function analyzeReschedule(userId: string, input: { occurrenceIds: string[]; triggerReason?: string; expiresInHours?: number }) {
  const occurrences = await prisma.scheduleOccurrence.findMany({
    where: { userId, id: { in: input.occurrenceIds } },
    include: { task: { select: { title: true, deadline: true } } }
  });
  if (occurrences.length !== input.occurrenceIds.length) throw new AppError(404, "NOT_FOUND", "Occurrence tidak ditemukan.");

  const movable = occurrences.filter((occ) => !isImmovableOccurrence(occ));
  if (movable.length === 0) throw new AppError(422, "NO_MOVABLE_OCCURRENCES", "Tidak ada aktivitas yang dapat dipindahkan.");
  const all = await loadOccurrences(userId);
  const preferences = await loadEnginePreferences(userId);
  const engineOccurrences: EngineOccurrence[] = all.map((occ) => ({
    id: occ.id, taskId: occ.taskId, title: occ.task.title, scheduleDate: formatDateOnly(occ.scheduleDate),
    plannedStartAt: occ.plannedStartAt, plannedEndAt: occ.plannedEndAt, durationMinutes: occ.durationMinutes,
    priority: occ.priority, flexibility: occ.flexibility, status: occ.status, timezone: occ.timezone
  }));
  const items = [];
  for (const occ of movable) {
    const result = findAvailableSlots({
      durationMinutes: occ.durationMinutes,
      startDate: formatDateOnly(occ.scheduleDate),
      requestedStartTime: formatTimeInTimeZone(occ.plannedStartAt.getTime(), occ.timezone),
      priority: occ.priority,
      flexibility: occ.flexibility,
      deadlineDate: occ.task.deadline ? formatDateOnly(occ.task.deadline) : null,
      excludeOccurrenceId: occ.id,
      preferences,
      existingOccurrences: engineOccurrences,
      maxResults: 1
    });
    if (result.status === "ok" && result.candidates[0]) {
      const candidate = result.candidates[0];
      items.push({ occurrenceId: occ.id, expectedVersion: occ.version, oldScheduleDate: occ.scheduleDate, newScheduleDate: parseDateOnly(candidate.scheduleDate), oldStartAt: occ.plannedStartAt, oldEndAt: occ.plannedEndAt, newStartAt: new Date(candidate.plannedStartAt), newEndAt: new Date(candidate.plannedEndAt), reason: candidate.reasons.join("; ") || "Slot valid dengan gangguan minimal." });
    }
  }
  if (!items.length) throw new AppError(422, "NO_VALID_SLOT", "Tidak ada slot pengganti yang valid.");
  const triggerOccurrenceId = occurrences[0]?.id;
  const proposal = await prisma.rescheduleProposal.create({
    data: { userId, triggerReason: input.triggerReason ?? "manual_request", triggerOccurrenceId, summary: `${items.length} aktivitas memiliki rekomendasi waktu baru.`, expiresAt: new Date(Date.now() + (input.expiresInHours ?? 24) * 3600000), items: { create: items } },
    include: proposalInclude
  });
  return serialize(proposal);
}

export async function createConflictProposal(userId: string, occurrenceId: string) {
  const occurrence = await prisma.scheduleOccurrence.findFirst({
    where: { id: occurrenceId, userId },
    select: { id: true, plannedStartAt: true, plannedEndAt: true }
  });
  if (!occurrence) return null;

  const conflicts = await prisma.scheduleOccurrence.findMany({
    where: {
      userId,
      id: { not: occurrence.id },
      plannedStartAt: { lt: occurrence.plannedEndAt },
      plannedEndAt: { gt: occurrence.plannedStartAt },
      status: { notIn: ["completed", "skipped"] }
    },
    select: { id: true, flexibility: true, status: true }
  });
  const movableIds = conflicts
    .filter((item) => item.flexibility !== "fixed" && item.status !== "completed" && item.status !== "in_progress")
    .map((item) => item.id);
  if (movableIds.length === 0) return null;

  return analyzeReschedule(userId, {
    occurrenceIds: movableIds,
    triggerReason: "new_activity_conflict"
  });
}

export async function triggerReschedule(
  userId: string,
  occurrenceId: string,
  reason:
    | "new_activity_conflict"
    | "overdue"
    | "postponed_requests_slot"
    | "skipped_requests_slot"
    | "actual_change"
) {
  if (reason === "new_activity_conflict" || reason === "actual_change") {
    return createConflictProposal(userId, occurrenceId);
  }
  return analyzeReschedule(userId, {
    occurrenceIds: [occurrenceId],
    triggerReason: reason
  });
}

export async function listProposals(userId: string) {
  const proposals = await prisma.rescheduleProposal.findMany({ where: { userId }, include: { items: true }, orderBy: { createdAt: "desc" } });
  return proposals.map((proposal) => ({
    id: proposal.id,
    status: proposal.status,
    summary: proposal.summary,
    triggerReason: proposal.triggerReason,
    expiresAt: proposal.expiresAt.toISOString(),
    createdAt: proposal.createdAt.toISOString(),
    decidedAt: proposal.decidedAt?.toISOString() ?? null,
    itemCount: proposal.items.length
  }));
}

export async function getProposal(userId: string, id: string) {
  const proposal = await prisma.rescheduleProposal.findFirst({ where: { id, userId }, include: proposalInclude });
  if (!proposal) throw new AppError(404, "NOT_FOUND", "Proposal tidak ditemukan.");
  return serialize(proposal);
}

export async function expireProposals() {
  const result = await prisma.rescheduleProposal.updateMany({
    where: { status: "pending", expiresAt: { lte: new Date() } },
    data: { status: "expired", decidedAt: new Date() }
  });
  return result.count;
}

export async function editProposal(userId: string, id: string) {
  const proposal = await prisma.rescheduleProposal.findFirst({
    where: { id, userId },
    include: { items: { select: { occurrenceId: true } } }
  });
  if (!proposal) throw new AppError(404, "NOT_FOUND", "Proposal tidak ditemukan.");
  if (proposal.status !== "pending" && proposal.status !== "stale") {
    throw new AppError(409, "INVALID_STATE", "Proposal tidak dapat diedit.");
  }

  await prisma.rescheduleProposal.update({
    where: { id },
    data: { status: "stale", decidedAt: new Date() }
  });
  return analyzeReschedule(userId, {
    occurrenceIds: proposal.items.map((item) => item.occurrenceId),
    triggerReason: "recommendation_edit"
  });
}

export async function rejectProposal(userId: string, id: string) {
  const result = await prisma.rescheduleProposal.updateMany({ where: { id, userId, status: "pending" }, data: { status: "rejected", decidedAt: new Date() } });
  if (!result.count) throw new AppError(409, "INVALID_STATE", "Proposal tidak dapat ditolak.");
  return getProposal(userId, id);
}

export async function approveProposal(userId: string, id: string) {
  let result;
  try {
    result = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "reschedule_proposals"
      WHERE "id" = ${id}::uuid AND "user_id" = ${userId}::uuid
      FOR UPDATE
    `;
      const proposal = await tx.rescheduleProposal.findFirst({ where: { id, userId }, include: { items: true } });
      if (!proposal) throw new AppError(404, "NOT_FOUND", "Proposal tidak ditemukan.");
      if (proposal.status !== "pending") throw new AppError(409, "INVALID_STATE", "Proposal sudah diproses.");
      if (proposal.expiresAt <= new Date()) throw new AppError(409, "PROPOSAL_EXPIRED", "Proposal sudah kedaluwarsa.");
      for (const item of proposal.items) {
        const occurrence = await tx.scheduleOccurrence.findFirst({ where: { id: item.occurrenceId, userId } });
        if (!occurrence || occurrence.version !== item.expectedVersion || isImmovableOccurrence(occurrence)) {
          throw new AppError(409, "PROPOSAL_STALE", "Jadwal berubah atau tidak dapat dipindahkan.");
        }
        const conflict = await tx.scheduleOccurrence.findFirst({ where: { userId, id: { not: occurrence.id }, status: { notIn: ["completed", "skipped"] }, plannedStartAt: { lt: item.newEndAt }, plannedEndAt: { gt: item.newStartAt } } });
        if (conflict) throw new AppError(409, "SCHEDULE_CONFLICT", "Slot proposal sudah terisi.");
      }
      const preference = await tx.userPreference.findUnique({ where: { userId } });
      const reminderSettings =
        preference?.reminderSettings && typeof preference.reminderSettings === "object"
          ? (preference.reminderSettings as ReminderSettings)
          : {};
      for (const item of proposal.items) {
        await tx.reminder.updateMany({ where: { occurrenceId: item.occurrenceId, status: "pending" }, data: { status: "cancelled" } });
        await tx.scheduleOccurrence.update({ where: { id: item.occurrenceId }, data: { scheduleDate: item.newScheduleDate, plannedStartAt: item.newStartAt, plannedEndAt: item.newEndAt, version: { increment: 1 } } });
        await tx.scheduleHistory.create({ data: { occurrenceId: item.occurrenceId, changedBy: userId, reason: item.reason, oldValues: { startAt: item.oldStartAt, endAt: item.oldEndAt }, newValues: { startAt: item.newStartAt, endAt: item.newEndAt } } });
        await tx.reminder.createMany({
          data: buildReminderRows(item.occurrenceId, item.newStartAt, reminderSettings),
          skipDuplicates: true
        });
      }
      return tx.rescheduleProposal.update({ where: { id }, data: { status: "approved", decidedAt: new Date() }, include: proposalInclude });
    });
  } catch (error) {
    if (error instanceof AppError && (error.code === "PROPOSAL_STALE" || error.code === "SCHEDULE_CONFLICT")) {
      await prisma.rescheduleProposal.updateMany({
        where: { id, userId, status: "pending" },
        data: { status: "stale", decidedAt: new Date() }
      });
    } else if (error instanceof AppError && error.code === "PROPOSAL_EXPIRED") {
      await prisma.rescheduleProposal.updateMany({
        where: { id, userId, status: "pending" },
        data: { status: "expired", decidedAt: new Date() }
      });
    }
    throw error;
  }
  return serialize(result);
}
