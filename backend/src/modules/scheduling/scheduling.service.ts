import crypto from "node:crypto";
import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../shared/errors.js";
import {
  addDaysToDateOnly,
  compareDateOnly,
  formatDateOnly,
  formatTimeOnly,
  getIsoWeekday,
  getTodayInTimeZone,
  localDateTimeToUtc,
  parseDateOnly
} from "../../shared/time.js";
import { replaceRemindersForOccurrence } from "../reminders/reminder.service.js";
import {
  DEFAULT_SEARCH_WINDOW_DAYS,
  annotateScheduleConflicts,
  detectConflicts,
  findAvailableSlots,
  formatTimeInTimeZone,
  isImmovableOccurrence
} from "./scheduling.engine.js";
import type { EngineOccurrence, EnginePreferences } from "./scheduling.types.js";

export async function loadEnginePreferences(userId: string): Promise<EnginePreferences> {
  const pref = await prisma.userPreference.findUnique({
    where: { userId }
  });

  if (!pref) {
    return {
      timezone: "Asia/Jakarta",
      activeStart: "07:00",
      activeEnd: "22:00",
      activeDays: [1, 2, 3, 4, 5],
      bufferMinutes: 15
    };
  }

  return {
    timezone: pref.timezone,
    activeStart: formatTimeOnly(pref.activeStart),
    activeEnd: formatTimeOnly(pref.activeEnd),
    activeDays: pref.activeDays,
    bufferMinutes: pref.bufferMinutes
  };
}

function toEngineOccurrence(occ: {
  id: string;
  taskId: string;
  scheduleDate: Date;
  plannedStartAt: Date;
  plannedEndAt: Date;
  durationMinutes: number;
  priority: EngineOccurrence["priority"];
  flexibility: EngineOccurrence["flexibility"];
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

async function loadUnscheduledTasks(userId: string) {
  const tasks = await prisma.task.findMany({
    where: {
      userId,
      status: "active",
      occurrences: { none: {} },
      templates: { none: {} }
    },
    orderBy: [{ priority: "asc" }, { updatedAt: "desc" }],
    include: {
      category: { select: { id: true, name: true, color: true } }
    }
  });

  return tasks.map((task) => ({
    id: task.id,
    title: task.title,
    category: task.category,
    priority: task.priority,
    flexibility: task.flexibility,
    estimatedDurationMinutes: task.estimatedDurationMinutes,
    deadline: task.deadline ? formatDateOnly(task.deadline) : null
  }));
}

function serializeCalendarOccurrence(
  occ: {
    id: string;
    taskId: string;
    templateId: string | null;
    scheduleDate: Date;
    plannedStartAt: Date;
    plannedEndAt: Date;
    durationMinutes: number;
    priority: EngineOccurrence["priority"];
    flexibility: EngineOccurrence["flexibility"];
    status: EngineOccurrence["status"];
    actualStartAt: Date | null;
    actualEndAt: Date | null;
    timezone: string;
    version: number;
    task: {
      title: string;
      notes: string | null;
      category: { id: string; name: string; color: string } | null;
    };
  },
  conflictWithIds: string[],
  displayTimeZone: string
) {
  return {
    id: occ.id,
    taskId: occ.taskId,
    templateId: occ.templateId,
    title: occ.task.title,
    notes: occ.task.notes,
    category: occ.task.category,
    scheduleDate: formatDateOnly(occ.scheduleDate),
    plannedStartAt: occ.plannedStartAt.toISOString(),
    plannedEndAt: occ.plannedEndAt.toISOString(),
    actualStartAt: occ.actualStartAt?.toISOString() ?? null,
    actualEndAt: occ.actualEndAt?.toISOString() ?? null,
    startTime: formatTimeInTimeZone(occ.plannedStartAt.getTime(), displayTimeZone),
    endTime: formatTimeInTimeZone(occ.plannedEndAt.getTime(), displayTimeZone),
    durationMinutes: occ.durationMinutes,
    priority: occ.priority,
    flexibility: occ.flexibility,
    status: occ.status,
    isOverdue:
      (occ.status === "scheduled" || occ.status === "postponed") &&
      occ.plannedEndAt.getTime() < Date.now(),
    timezone: occ.timezone,
    version: occ.version,
    isImmovable: isImmovableOccurrence(occ),
    hasConflict: conflictWithIds.length > 0,
    conflictWithIds
  };
}

export async function getDailySchedule(userId: string, dateParam?: string) {
  const preferences = await loadEnginePreferences(userId);
  const dateStr = dateParam ?? getTodayInTimeZone(preferences.timezone);

  const occurrences = await prisma.scheduleOccurrence.findMany({
    where: {
      userId,
      scheduleDate: parseDateOnly(dateStr)
    },
    orderBy: [{ plannedStartAt: "asc" }, { id: "asc" }],
    include: {
      task: {
        select: {
          title: true,
          notes: true,
          category: { select: { id: true, name: true, color: true } }
        }
      }
    }
  });

  const engineOccurrences = occurrences.map(toEngineOccurrence);
  const conflictMap = annotateScheduleConflicts(engineOccurrences);
  const serialized = occurrences.map((occ) =>
    serializeCalendarOccurrence(occ, conflictMap.get(occ.id) ?? [], preferences.timezone)
  );
  const unscheduledTasks = await loadUnscheduledTasks(userId);

  return {
    date: dateStr,
    timezone: preferences.timezone,
    activeWindow: {
      start: preferences.activeStart,
      end: preferences.activeEnd,
      isActiveDay: preferences.activeDays.includes(getIsoWeekday(dateStr))
    },
    bufferMinutes: preferences.bufferMinutes,
    conflictCount: serialized.filter((item) => item.hasConflict).length,
    occurrences: serialized,
    unscheduledTasks
  };
}

export function getMondayOfWeek(dateStr: string): string {
  const isoDay = getIsoWeekday(dateStr);
  return addDaysToDateOnly(dateStr, -(isoDay - 1));
}

export async function getWeeklySchedule(userId: string, weekStartParam?: string) {
  const preferences = await loadEnginePreferences(userId);
  const todayStr = getTodayInTimeZone(preferences.timezone);
  const weekStart = weekStartParam ?? getMondayOfWeek(todayStr);
  const weekEnd = addDaysToDateOnly(weekStart, 6);

  const occurrences = await prisma.scheduleOccurrence.findMany({
    where: {
      userId,
      scheduleDate: {
        gte: parseDateOnly(weekStart),
        lte: parseDateOnly(weekEnd)
      }
    },
    orderBy: [{ scheduleDate: "asc" }, { plannedStartAt: "asc" }, { id: "asc" }],
    include: {
      task: {
        select: {
          title: true,
          notes: true,
          category: { select: { id: true, name: true, color: true } }
        }
      }
    }
  });

  const engineOccurrences = occurrences.map(toEngineOccurrence);
  const conflictMap = annotateScheduleConflicts(engineOccurrences);
  const serialized = occurrences.map((occ) =>
    serializeCalendarOccurrence(occ, conflictMap.get(occ.id) ?? [], preferences.timezone)
  );

  const byDate = new Map<string, typeof serialized>();
  for (const occ of serialized) {
    const bucket = byDate.get(occ.scheduleDate) ?? [];
    bucket.push(occ);
    byDate.set(occ.scheduleDate, bucket);
  }

  const days = [];
  for (let i = 0; i < 7; i += 1) {
    const dateStr = addDaysToDateOnly(weekStart, i);
    days.push({
      date: dateStr,
      isoWeekday: getIsoWeekday(dateStr),
      isActiveDay: preferences.activeDays.includes(getIsoWeekday(dateStr)),
      occurrences: byDate.get(dateStr) ?? []
    });
  }

  const unscheduledTasks = await loadUnscheduledTasks(userId);

  return {
    weekStart,
    weekEnd,
    timezone: preferences.timezone,
    activeWindow: {
      start: preferences.activeStart,
      end: preferences.activeEnd,
      activeDays: preferences.activeDays
    },
    bufferMinutes: preferences.bufferMinutes,
    conflictCount: serialized.filter((item) => item.hasConflict).length,
    days,
    unscheduledTasks
  };
}

export async function checkAvailability(
  userId: string,
  params: {
    durationMinutes: number;
    startDate: string;
    searchWindowDays?: number;
    requestedStartTime?: string | null;
    priority?: EngineOccurrence["priority"];
    flexibility?: EngineOccurrence["flexibility"];
    deadlineDate?: string | null;
    allowOutsideActiveHours?: boolean;
    excludeOccurrenceId?: string;
    stepMinutes?: number;
    maxResults?: number;
  }
) {
  const preferences = await loadEnginePreferences(userId);
  const windowDays = params.searchWindowDays ?? DEFAULT_SEARCH_WINDOW_DAYS;
  const queryStart = addDaysToDateOnly(params.startDate, -1);
  let queryEnd = addDaysToDateOnly(params.startDate, windowDays + 1);
  if (params.deadlineDate && compareDateOnly(params.deadlineDate, queryEnd) < 0) {
    queryEnd = addDaysToDateOnly(params.deadlineDate, 1);
  }

  const rows = await prisma.scheduleOccurrence.findMany({
    where: {
      userId,
      scheduleDate: {
        gte: parseDateOnly(queryStart),
        lte: parseDateOnly(queryEnd)
      }
    },
    include: { task: { select: { title: true } } }
  });

  return findAvailableSlots({
    durationMinutes: params.durationMinutes,
    startDate: params.startDate,
    searchWindowDays: windowDays,
    requestedStartTime: params.requestedStartTime,
    priority: params.priority,
    flexibility: params.flexibility,
    deadlineDate: params.deadlineDate,
    allowOutsideActiveHours: params.allowOutsideActiveHours,
    excludeOccurrenceId: params.excludeOccurrenceId,
    stepMinutes: params.stepMinutes,
    maxResults: params.maxResults,
    preferences,
    existingOccurrences: rows.map(toEngineOccurrence)
  });
}

export async function checkConflicts(
  userId: string,
  params: {
    date: string;
    startTime: string;
    endTime: string;
    timezone?: string;
    excludeOccurrenceId?: string;
  }
) {
  const preferences = await loadEnginePreferences(userId);
  const timeZone = params.timezone ?? preferences.timezone;

  const startAt = localDateTimeToUtc(params.date, params.startTime, timeZone);
  const endAt = localDateTimeToUtc(params.date, params.endTime, timeZone);

  const rows = await prisma.scheduleOccurrence.findMany({
    where: {
      userId,
      scheduleDate: {
        gte: parseDateOnly(addDaysToDateOnly(params.date, -1)),
        lte: parseDateOnly(addDaysToDateOnly(params.date, 1))
      }
    },
    include: { task: { select: { title: true } } }
  });

  const conflicts = detectConflicts(
    { startMs: startAt.getTime(), endMs: endAt.getTime() },
    rows.map(toEngineOccurrence),
    { excludeOccurrenceId: params.excludeOccurrenceId }
  );

  return {
    hasConflict: conflicts.length > 0,
    date: params.date,
    startTime: params.startTime,
    endTime: params.endTime,
    timezone: timeZone,
    conflicts
  };
}

export async function createOneTimeOccurrence(
  userId: string,
  params: {
    taskId: string;
    date: string;
    startTime: string;
    endTime: string;
    timezone?: string;
  }
) {
  const task = await prisma.task.findFirst({
    where: { id: params.taskId, userId },
    include: { category: { select: { id: true, name: true, color: true } } }
  });
  if (!task) {
    throw new AppError(404, "NOT_FOUND", "Aktivitas tidak ditemukan.");
  }

  const preferences = await loadEnginePreferences(userId);
  const timezone = params.timezone ?? preferences.timezone;
  const plannedStartAt = localDateTimeToUtc(params.date, params.startTime, timezone);
  const plannedEndAt = localDateTimeToUtc(params.date, params.endTime, timezone);
  const durationMinutes = Math.max(
    1,
    Math.round((plannedEndAt.getTime() - plannedStartAt.getTime()) / 60000)
  );

  const created = await prisma.$transaction(async (tx) => {
    const occ = await tx.scheduleOccurrence.create({
      data: {
        userId,
        taskId: task.id,
        scheduleDate: parseDateOnly(params.date),
        timezone,
        plannedStartAt,
        plannedEndAt,
        durationMinutes,
        priority: task.priority,
        flexibility: task.flexibility,
        status: "scheduled",
        originKey: `one-time:${crypto.randomUUID()}`
      },
      include: {
        task: {
          select: {
            title: true,
            notes: true,
            category: { select: { id: true, name: true, color: true } }
          }
        }
      }
    });
    await replaceRemindersForOccurrence(tx, userId, occ.id, plannedStartAt);
    return occ;
  });

  const { createConflictProposal } = await import("../rescheduler/rescheduler.service.js");
  await createConflictProposal(userId, created.id);

  const conflictCheck = await checkConflicts(userId, {
    date: params.date,
    startTime: params.startTime,
    endTime: params.endTime,
    timezone,
    excludeOccurrenceId: created.id
  });

  return serializeCalendarOccurrence(
    created,
    conflictCheck.conflicts.map((item) => item.occurrenceId),
    timezone
  );
}

export async function updateOccurrenceTime(
  userId: string,
  occurrenceId: string,
  params: {
    date: string;
    startTime: string;
    endTime: string;
    expectedVersion?: number;
  }
) {
  const existing = await prisma.scheduleOccurrence.findFirst({
    where: { id: occurrenceId, userId },
    include: {
      task: { select: { title: true } }
    }
  });
  if (!existing) {
    throw new AppError(404, "NOT_FOUND", "Jadwal tidak ditemukan.");
  }

  if (existing.status === "completed" || existing.status === "in_progress") {
    throw new AppError(
      409,
      "INVALID_STATE_TRANSITION",
      "Aktivitas yang sedang berlangsung atau sudah selesai tidak dapat dipindahkan."
    );
  }

  if (params.expectedVersion !== undefined && existing.version !== params.expectedVersion) {
    throw new AppError(
      409,
      "OCCURRENCE_VERSION_CONFLICT",
      "Jadwal sudah berubah sebelumnya. Muat ulang kalender."
    );
  }

  const preferences = await loadEnginePreferences(userId);
  const timezone = existing.timezone || preferences.timezone;
  const plannedStartAt = localDateTimeToUtc(params.date, params.startTime, timezone);
  const plannedEndAt = localDateTimeToUtc(params.date, params.endTime, timezone);
  const durationMinutes = Math.max(
    1,
    Math.round((plannedEndAt.getTime() - plannedStartAt.getTime()) / 60000)
  );

  const updated = await prisma.$transaction(async (tx) => {
    const occ = await tx.scheduleOccurrence.update({
      where: { id: existing.id },
      data: {
        scheduleDate: parseDateOnly(params.date),
        plannedStartAt,
        plannedEndAt,
        durationMinutes,
        version: { increment: 1 }
      },
      include: {
        task: {
          select: {
            title: true,
            notes: true,
            category: { select: { id: true, name: true, color: true } }
          }
        }
      }
    });

    await tx.scheduleHistory.create({
      data: {
        occurrenceId: occ.id,
        changedBy: userId,
        reason: "Perubahan waktu manual dari kalender",
        oldValues: {
          scheduleDate: formatDateOnly(existing.scheduleDate),
          plannedStartAt: existing.plannedStartAt.toISOString(),
          plannedEndAt: existing.plannedEndAt.toISOString()
        },
        newValues: {
          scheduleDate: params.date,
          plannedStartAt: plannedStartAt.toISOString(),
          plannedEndAt: plannedEndAt.toISOString()
        }
      }
    });

    await replaceRemindersForOccurrence(tx, userId, occ.id, plannedStartAt);

    return occ;
  });

  const conflictCheck = await checkConflicts(userId, {
    date: params.date,
    startTime: params.startTime,
    endTime: params.endTime,
    timezone,
    excludeOccurrenceId: updated.id
  });

  const { createConflictProposal } = await import("../rescheduler/rescheduler.service.js");
  await createConflictProposal(userId, updated.id);

  return serializeCalendarOccurrence(
    updated,
    conflictCheck.conflicts.map((item) => item.occurrenceId),
    preferences.timezone
  );
}

