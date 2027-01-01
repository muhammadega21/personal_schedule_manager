import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../shared/errors.js";
import {
  cancelPendingReminders,
  replaceRemindersForOccurrence
} from "../reminders/reminder.service.js";
import { triggerReschedule } from "../rescheduler/rescheduler.service.js";

type TransitionInput = {
  action: "start" | "complete" | "postpone" | "skip";
  actualStartAt?: string;
  actualEndAt?: string;
  postponeMinutes?: number;
  notes?: string;
};

export async function transitionOccurrence(
  userId: string,
  occurrenceId: string,
  input: TransitionInput
) {
  const transitioned = await prisma.$transaction(async (tx) => {
    const occurrence = await tx.scheduleOccurrence.findFirst({
      where: { id: occurrenceId, userId },
      include: { task: { select: { title: true } } }
    });
    if (!occurrence) throw new AppError(404, "NOT_FOUND", "Occurrence tidak ditemukan.");

    const now = new Date();
    let status = occurrence.status;
    let event: "started" | "completed" | "postponed" | "skipped";
    let actualStartAt = occurrence.actualStartAt ?? null;
    let actualEndAt: Date | null = null;
    let plannedStartAt = occurrence.plannedStartAt;
    let plannedEndAt = occurrence.plannedEndAt;

    if (input.action === "start") {
      if (occurrence.status !== "scheduled" && occurrence.status !== "postponed") {
        throw new AppError(409, "INVALID_STATE_TRANSITION", "Aktivitas tidak dapat dimulai.");
      }
      status = "in_progress";
      event = "started";
      actualStartAt = input.actualStartAt ? new Date(input.actualStartAt) : now;
    } else if (input.action === "complete") {
      if (occurrence.status !== "in_progress") {
        throw new AppError(
          409,
          "INVALID_STATE_TRANSITION",
          "Aktivitas harus sedang berlangsung sebelum diselesaikan."
        );
      }
      status = "completed";
      event = "completed";
      actualEndAt = input.actualEndAt ? new Date(input.actualEndAt) : now;
      if (actualStartAt && actualEndAt.getTime() < actualStartAt.getTime()) {
        throw new AppError(
          400,
          "VALIDATION_ERROR",
          "Waktu selesai aktual tidak boleh lebih awal dari waktu mulai aktual."
        );
      }
    } else if (input.action === "postpone") {
      if (occurrence.status !== "scheduled" && occurrence.status !== "postponed") {
        throw new AppError(409, "INVALID_STATE_TRANSITION", "Aktivitas tidak dapat ditunda.");
      }
      const minutes = input.postponeMinutes ?? 10;
      plannedStartAt = new Date(occurrence.plannedStartAt.getTime() + minutes * 60_000);
      plannedEndAt = new Date(occurrence.plannedEndAt.getTime() + minutes * 60_000);
      status = "postponed";
      event = "postponed";
      actualStartAt = null;
    } else {
      if (
        occurrence.status === "completed" ||
        occurrence.status === "in_progress" ||
        occurrence.status === "skipped"
      ) {
        throw new AppError(409, "INVALID_STATE_TRANSITION", "Aktivitas tidak dapat dilewati.");
      }
      status = "skipped";
      event = "skipped";
    }

    await tx.scheduleOccurrence.update({
      where: { id: occurrence.id },
      data: {
        status,
        plannedStartAt,
        plannedEndAt,
        actualStartAt,
        actualEndAt,
        version: { increment: 1 }
      }
    });

    await tx.activityLog.create({
      data: {
        occurrenceId,
        event,
        actualStartAt,
        actualEndAt,
        notes: input.notes ?? null
      }
    });

    if (input.action === "postpone") {
      await replaceRemindersForOccurrence(tx, userId, occurrenceId, plannedStartAt);
    } else {
      await cancelPendingReminders(tx, occurrenceId);
    }

    if (input.action === "complete" && occurrence.actualStartAt) {
      await tx.scheduleHistory.create({
        data: {
          occurrenceId,
          changedBy: userId,
          reason: "Aktivitas diselesaikan",
          oldValues: { status: occurrence.status },
          newValues: { status, actualEndAt }
        }
      });
    }

    return {
      id: occurrence.id,
      title: occurrence.task.title,
      status,
      plannedStartAt,
      plannedEndAt,
      actualStartAt,
      actualEndAt,
      event
    };
  });

  if (input.action === "complete" && transitioned.actualStartAt && transitioned.actualEndAt) {
    const actualDurationMinutes = Math.max(
      1,
      Math.round(
        (transitioned.actualEndAt.getTime() - transitioned.actualStartAt.getTime()) / 60_000
      )
    );
    const occurrence = await prisma.scheduleOccurrence.findUnique({
      where: { id: occurrenceId },
      select: { durationMinutes: true }
    });
    if (occurrence && actualDurationMinutes > occurrence.durationMinutes) {
      try {
        await triggerReschedule(userId, occurrenceId, "actual_change");
      } catch {
        // Completing an activity must succeed even if no reschedule candidate exists.
      }
    }
  }

  return transitioned;
}
