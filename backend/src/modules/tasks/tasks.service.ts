import crypto from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../shared/errors.js";
import {
  computeDurationMinutes,
  formatDateOnly,
  getTodayInTimeZone,
  localDateTimeToUtc,
  parseDateOnly
} from "../../shared/time.js";
import { CreateTaskInput, ListTasksQuery, UpdateTaskInput } from "./tasks.schema.js";

export type TaskUsageType = "recurring" | "one_time" | "unscheduled";

function determineUsageType(
  templateCount: number,
  occurrenceCount: number
): TaskUsageType {
  if (templateCount > 0) return "recurring";
  if (occurrenceCount > 0) return "one_time";
  return "unscheduled";
}

function serializeTaskSummary(
  task: {
    id: string;
    userId: string;
    categoryId: string | null;
    title: string;
    notes: string | null;
    priority: string;
    flexibility: string;
    estimatedDurationMinutes: number | null;
    deadline: Date | null;
    status: string;
    archivedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
    category: { id: string; name: string; color: string } | null;
    _count: { templates: number; occurrences: number };
    occurrences: Array<{
      id: string;
      scheduleDate: Date;
      plannedStartAt: Date;
      plannedEndAt: Date;
      durationMinutes: number;
      status: string;
      timezone: string;
      templateId: string | null;
    }>;
  }
) {
  const nextOccurrence = task.occurrences[0] ?? null;
  return {
    id: task.id,
    categoryId: task.categoryId,
    category: task.category,
    title: task.title,
    notes: task.notes,
    priority: task.priority,
    flexibility: task.flexibility,
    estimatedDurationMinutes: task.estimatedDurationMinutes,
    deadline: task.deadline ? formatDateOnly(task.deadline) : null,
    status: task.status,
    archivedAt: task.archivedAt,
    usageType: determineUsageType(task._count.templates, task._count.occurrences),
    templateCount: task._count.templates,
    occurrenceCount: task._count.occurrences,
    nextOccurrence: nextOccurrence
      ? {
          id: nextOccurrence.id,
          scheduleDate: formatDateOnly(nextOccurrence.scheduleDate),
          plannedStartAt: nextOccurrence.plannedStartAt,
          plannedEndAt: nextOccurrence.plannedEndAt,
          durationMinutes: nextOccurrence.durationMinutes,
          status: nextOccurrence.status,
          timezone: nextOccurrence.timezone,
          templateId: nextOccurrence.templateId
        }
      : null,
    createdAt: task.createdAt,
    updatedAt: task.updatedAt
  };
}

async function ensureCategoryOwnership(
  userId: string,
  categoryId: string | null | undefined
): Promise<void> {
  if (!categoryId) return;
  const category = await prisma.category.findFirst({
    where: { id: categoryId, userId },
    select: { id: true }
  });
  if (!category) {
    throw new AppError(404, "NOT_FOUND", "Kategori tidak ditemukan.");
  }
}

async function getUserTimezone(userId: string): Promise<string> {
  const preferences = await prisma.userPreference.findUnique({
    where: { userId },
    select: { timezone: true }
  });
  return preferences?.timezone ?? "Asia/Jakarta";
}

export async function listTasks(userId: string, query: ListTasksQuery) {
  const where: Prisma.TaskWhereInput = {
    userId,
    ...(query.status !== "all" ? { status: query.status } : {}),
    ...(query.categoryId ? { categoryId: query.categoryId } : {}),
    ...(query.priority ? { priority: query.priority } : {}),
    ...(query.flexibility ? { flexibility: query.flexibility } : {}),
    ...(query.search
      ? {
          OR: [
            { title: { contains: query.search, mode: "insensitive" } },
            { notes: { contains: query.search, mode: "insensitive" } }
          ]
        }
      : {})
  };

  const now = new Date();
  const tasks = await prisma.task.findMany({
    where,
    orderBy: [{ updatedAt: "desc" }, { title: "asc" }],
    include: {
      category: {
        select: { id: true, name: true, color: true }
      },
      _count: {
        select: { templates: true, occurrences: true }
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
          durationMinutes: true,
          status: true,
          timezone: true,
          templateId: true
        }
      }
    }
  });

  return tasks.map(serializeTaskSummary);
}

export async function getTaskDetail(userId: string, taskId: string) {
  const task = await prisma.task.findFirst({
    where: { id: taskId, userId },
    include: {
      category: {
        select: { id: true, name: true, color: true }
      },
      templates: {
        orderBy: { createdAt: "desc" },
        include: {
          days: {
            orderBy: { isoWeekday: "asc" }
          }
        }
      },
      _count: {
        select: { templates: true, occurrences: true }
      }
    }
  });

  if (!task) {
    throw new AppError(404, "NOT_FOUND", "Aktivitas tidak ditemukan.");
  }

  const userTimezone = await getUserTimezone(userId);
  const todayStr = getTodayInTimeZone(userTimezone);
  const todayDate = parseDateOnly(todayStr);

  const [upcomingOccurrences, pastOccurrences, logs] = await Promise.all([
    prisma.scheduleOccurrence.findMany({
      where: {
        userId,
        taskId: task.id,
        scheduleDate: { gte: todayDate },
        status: { in: ["scheduled", "in_progress", "postponed"] }
      },
      orderBy: { plannedStartAt: "asc" },
      take: 15
    }),
    prisma.scheduleOccurrence.findMany({
      where: {
        userId,
        taskId: task.id,
        OR: [
          { status: { in: ["completed", "skipped"] } },
          { scheduleDate: { lt: todayDate } }
        ]
      },
      orderBy: { plannedStartAt: "desc" },
      take: 15
    }),
    prisma.activityLog.findMany({
      where: {
        occurrence: {
          userId,
          taskId: task.id
        }
      },
      orderBy: { createdAt: "desc" },
      take: 20,
      include: {
        occurrence: {
          select: {
            id: true,
            scheduleDate: true,
            plannedStartAt: true,
            plannedEndAt: true,
            timezone: true
          }
        }
      }
    })
  ]);

  return {
    id: task.id,
    categoryId: task.categoryId,
    category: task.category,
    title: task.title,
    notes: task.notes,
    priority: task.priority,
    flexibility: task.flexibility,
    estimatedDurationMinutes: task.estimatedDurationMinutes,
    deadline: task.deadline ? formatDateOnly(task.deadline) : null,
    status: task.status,
    archivedAt: task.archivedAt,
    usageType: determineUsageType(task._count.templates, task._count.occurrences),
    templateCount: task._count.templates,
    occurrenceCount: task._count.occurrences,
    templates: task.templates.map((template) => ({
      id: template.id,
      status: template.status,
      timezone: template.timezone,
      startsOn: formatDateOnly(template.startsOn),
      endsOn: template.endsOn ? formatDateOnly(template.endsOn) : null,
      durationMinutes: template.durationMinutes,
      isoWeekdays: template.days.map((day) => day.isoWeekday)
    })),
    upcomingOccurrences: upcomingOccurrences.map((occ) => ({
      id: occ.id,
      scheduleDate: formatDateOnly(occ.scheduleDate),
      plannedStartAt: occ.plannedStartAt,
      plannedEndAt: occ.plannedEndAt,
      durationMinutes: occ.durationMinutes,
      priority: occ.priority,
      flexibility: occ.flexibility,
      status: occ.status,
      timezone: occ.timezone,
      templateId: occ.templateId,
      version: occ.version
    })),
    pastOccurrences: pastOccurrences.map((occ) => ({
      id: occ.id,
      scheduleDate: formatDateOnly(occ.scheduleDate),
      plannedStartAt: occ.plannedStartAt,
      plannedEndAt: occ.plannedEndAt,
      durationMinutes: occ.durationMinutes,
      priority: occ.priority,
      flexibility: occ.flexibility,
      status: occ.status,
      timezone: occ.timezone,
      templateId: occ.templateId,
      version: occ.version
    })),
    activityLogs: logs.map((log) => ({
      id: log.id,
      occurrenceId: log.occurrenceId,
      event: log.event,
      actualStartAt: log.actualStartAt,
      actualEndAt: log.actualEndAt,
      notes: log.notes,
      createdAt: log.createdAt,
      occurrenceScheduleDate: formatDateOnly(log.occurrence.scheduleDate)
    })),
    createdAt: task.createdAt,
    updatedAt: task.updatedAt
  };
}

export async function createTask(userId: string, input: CreateTaskInput) {
  await ensureCategoryOwnership(userId, input.categoryId);

  const schedule = input.schedule;
  const timezone =
    schedule && schedule.mode === "scheduled" && schedule.timezone
      ? schedule.timezone
      : await getUserTimezone(userId);

  const created = await prisma.$transaction(async (tx) => {
    const durationMinutes =
      input.estimatedDurationMinutes ??
      (schedule && schedule.mode === "scheduled"
        ? computeDurationMinutes(schedule.startTime, schedule.endTime)
        : null);

    const task = await tx.task.create({
      data: {
        userId,
        categoryId: input.categoryId ?? null,
        title: input.title,
        notes: input.notes ?? null,
        priority: input.priority,
        flexibility: input.flexibility,
        estimatedDurationMinutes: durationMinutes,
        deadline: input.deadline ? parseDateOnly(input.deadline) : null,
        status: "active"
      },
      include: {
        category: { select: { id: true, name: true, color: true } }
      }
    });

    let createdOccurrence = null;
    if (schedule && schedule.mode === "scheduled") {
      const plannedStartAt = localDateTimeToUtc(schedule.date, schedule.startTime, timezone);
      const plannedEndAt = localDateTimeToUtc(schedule.date, schedule.endTime, timezone);
      const occDuration = Math.max(
        1,
        Math.round((plannedEndAt.getTime() - plannedStartAt.getTime()) / 60000)
      );

      createdOccurrence = await tx.scheduleOccurrence.create({
        data: {
          userId,
          taskId: task.id,
          scheduleDate: parseDateOnly(schedule.date),
          timezone,
          plannedStartAt,
          plannedEndAt,
          durationMinutes: occDuration,
          priority: task.priority,
          flexibility: task.flexibility,
          status: "scheduled",
          originKey: `one-time:${crypto.randomUUID()}`
        }
      });
    }

    return { task, createdOccurrence };
  });

  return {
    id: created.task.id,
    categoryId: created.task.categoryId,
    category: created.task.category,
    title: created.task.title,
    notes: created.task.notes,
    priority: created.task.priority,
    flexibility: created.task.flexibility,
    estimatedDurationMinutes: created.task.estimatedDurationMinutes,
    deadline: created.task.deadline ? formatDateOnly(created.task.deadline) : null,
    status: created.task.status,
    archivedAt: created.task.archivedAt,
    usageType: created.createdOccurrence ? "one_time" : "unscheduled",
    templateCount: 0,
    occurrenceCount: created.createdOccurrence ? 1 : 0,
    nextOccurrence: created.createdOccurrence
      ? {
          id: created.createdOccurrence.id,
          scheduleDate: formatDateOnly(created.createdOccurrence.scheduleDate),
          plannedStartAt: created.createdOccurrence.plannedStartAt,
          plannedEndAt: created.createdOccurrence.plannedEndAt,
          durationMinutes: created.createdOccurrence.durationMinutes,
          status: created.createdOccurrence.status,
          timezone: created.createdOccurrence.timezone,
          templateId: null
        }
      : null,
    createdAt: created.task.createdAt,
    updatedAt: created.task.updatedAt
  };
}

export async function updateTask(userId: string, taskId: string, input: UpdateTaskInput) {
  const existing = await prisma.task.findFirst({
    where: { id: taskId, userId },
    select: { id: true }
  });
  if (!existing) {
    throw new AppError(404, "NOT_FOUND", "Aktivitas tidak ditemukan.");
  }

  if (input.categoryId !== undefined) {
    await ensureCategoryOwnership(userId, input.categoryId);
  }

  await prisma.task.update({
    where: { id: existing.id },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
      ...(input.priority !== undefined ? { priority: input.priority } : {}),
      ...(input.flexibility !== undefined ? { flexibility: input.flexibility } : {}),
      ...(input.estimatedDurationMinutes !== undefined
        ? { estimatedDurationMinutes: input.estimatedDurationMinutes }
        : {}),
      ...(input.deadline !== undefined
        ? { deadline: input.deadline ? parseDateOnly(input.deadline) : null }
        : {}),
      ...(input.notes !== undefined ? { notes: input.notes } : {})
    }
  });

  return getTaskDetail(userId, existing.id);
}

export async function archiveTask(userId: string, taskId: string) {
  const existing = await prisma.task.findFirst({
    where: { id: taskId, userId },
    select: { id: true, status: true }
  });
  if (!existing) {
    throw new AppError(404, "NOT_FOUND", "Aktivitas tidak ditemukan.");
  }

  if (existing.status !== "archived") {
    await prisma.task.update({
      where: { id: existing.id },
      data: { status: "archived", archivedAt: new Date() }
    });
  }

  return getTaskDetail(userId, existing.id);
}

export async function restoreTask(userId: string, taskId: string) {
  const existing = await prisma.task.findFirst({
    where: { id: taskId, userId },
    select: { id: true, status: true }
  });
  if (!existing) {
    throw new AppError(404, "NOT_FOUND", "Aktivitas tidak ditemukan.");
  }

  if (existing.status !== "active") {
    await prisma.task.update({
      where: { id: existing.id },
      data: { status: "active", archivedAt: null }
    });
  }

  return getTaskDetail(userId, existing.id);
}

