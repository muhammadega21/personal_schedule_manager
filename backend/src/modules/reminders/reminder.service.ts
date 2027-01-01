import crypto from "node:crypto";
import type { Prisma, ReminderType } from "@prisma/client";
import * as webpush from "web-push";
import { env } from "../../config/env.js";
import { prisma } from "../../lib/prisma.js";

export const MAX_REMINDER_ATTEMPTS = 3;
export const STALE_LOCK_MS = 5 * 60_000;

export type ReminderSettings = {
  before?: boolean;
  atStart?: boolean;
  after5?: boolean;
  inApp15?: boolean;
};

export type PushSubscriptionTarget = {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
};

export type PushSendFn = (
  subscription: PushSubscriptionTarget,
  payload: string
) => Promise<void>;

let customPushSender: PushSendFn | null = null;

if (env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY) {
  webpush.setVapidDetails(
    env.VAPID_SUBJECT,
    env.VAPID_PUBLIC_KEY,
    env.VAPID_PRIVATE_KEY
  );
}

export function setPushSender(sender: PushSendFn | null): void {
  customPushSender = sender;
}

function isPushConfigured(): boolean {
  return Boolean(customPushSender || (env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY));
}

async function defaultSendPush(
  subscription: PushSubscriptionTarget,
  payload: string
): Promise<void> {
  await webpush.sendNotification(
    {
      endpoint: subscription.endpoint,
      keys: { p256dh: subscription.p256dh, auth: subscription.auth }
    },
    payload
  );
}

/**
 * Computes reminder rows for a scheduled occurrence.
 * Policy (DEC-09):
 * - Automatic push reminders (max 3): before_start (-15m), at_start (0m), after_start (+5m).
 * - In-app confirmation (+15m): NEVER sends Web Push (in-app only).
 */
export function buildReminderRows(
  occurrenceId: string,
  plannedStartAt: Date,
  settings: ReminderSettings = {}
): Array<{
  occurrenceId: string;
  scheduledAt: Date;
  reminderType: ReminderType;
  dedupeKey: string;
}> {
  const startIso = plannedStartAt.toISOString();
  const rows: Array<{
    occurrenceId: string;
    scheduledAt: Date;
    reminderType: ReminderType;
    dedupeKey: string;
  }> = [];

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
      scheduledAt: new Date(plannedStartAt.getTime()),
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

export async function replaceRemindersForOccurrence(
  tx: Prisma.TransactionClient,
  userId: string,
  occurrenceId: string,
  plannedStartAt: Date
): Promise<void> {
  await tx.reminder.updateMany({
    where: { occurrenceId, status: "pending" },
    data: { status: "cancelled", lockedAt: null, lockToken: null }
  });

  const preference = await tx.userPreference.findUnique({ where: { userId } });
  const settings =
    preference?.reminderSettings && typeof preference.reminderSettings === "object"
      ? (preference.reminderSettings as ReminderSettings)
      : {};

  const rows = buildReminderRows(occurrenceId, plannedStartAt, settings);
  if (rows.length > 0) {
    await tx.reminder.createMany({ data: rows, skipDuplicates: true });
  }
}

export async function cancelPendingReminders(
  tx: Prisma.TransactionClient,
  occurrenceId: string
): Promise<void> {
  await tx.reminder.updateMany({
    where: { occurrenceId, status: "pending" },
    data: { status: "cancelled", lockedAt: null, lockToken: null }
  });
}

function isExpiredSubscriptionError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const statusCode = (error as { statusCode?: number }).statusCode;
  return statusCode === 404 || statusCode === 410;
}

function extractSafeErrorCode(error: unknown): string {
  if (error && typeof error === "object") {
    const statusCode = (error as { statusCode?: number }).statusCode;
    if (typeof statusCode === "number") {
      return `PUSH_HTTP_${statusCode}`;
    }
    const name = (error as { name?: string }).name;
    if (typeof name === "string" && name.length > 0) {
      return name.slice(0, 80);
    }
  }
  return "REMINDER_SEND_FAILED";
}

export type ProcessRemindersOptions = {
  now?: Date;
  occurrenceId?: string;
};

export async function processDueReminders(
  options: ProcessRemindersOptions = {}
): Promise<number> {
  const now = options.now ?? new Date();
  const staleLockCutoff = new Date(now.getTime() - STALE_LOCK_MS);
  const lockToken = crypto.randomUUID();

  // Atomically claim due pending reminders not actively locked by another worker.
  const claimed = await prisma.reminder.updateMany({
    where: {
      status: "pending",
      scheduledAt: { lte: now },
      attempts: { lt: MAX_REMINDER_ATTEMPTS },
      ...(options.occurrenceId ? { occurrenceId: options.occurrenceId } : {}),
      OR: [{ lockedAt: null }, { lockedAt: { lt: staleLockCutoff } }]
    },
    data: { lockedAt: now, lockToken }
  });
  if (!claimed.count) return 0;

  const reminders = await prisma.reminder.findMany({
    where: { lockToken, lockedAt: now },
    include: {
      occurrence: {
        include: {
          task: { select: { title: true, userId: true } }
        }
      }
    },
    orderBy: { scheduledAt: "asc" }
  });

  const sendPush = customPushSender ?? defaultSendPush;
  const pushEnabled = isPushConfigured();
  let processed = 0;

  for (const reminder of reminders) {
    const occStatus = reminder.occurrence.status;
    // Cancel reminders that are no longer relevant instead of notifying the user.
    const isTerminalOccurrence = occStatus === "completed" || occStatus === "skipped";
    const isStartedPush =
      occStatus === "in_progress" && reminder.reminderType !== "in_app_confirmation";

    if (isTerminalOccurrence || isStartedPush) {
      await prisma.reminder.update({
        where: { id: reminder.id },
        data: {
          status: "cancelled",
          lockedAt: null,
          lockToken: null
        }
      });
      continue;
    }

    try {
      // Policy (DEC-09): in_app_confirmation (+15m) is strictly in-app, never triggers Web Push.
      const shouldSendPush =
        pushEnabled && reminder.reminderType !== "in_app_confirmation";

      if (shouldSendPush) {
        const subscriptions = await prisma.notificationSubscription.findMany({
          where: { userId: reminder.occurrence.task.userId }
        });
        const payload = JSON.stringify({
          title: reminder.occurrence.task.title,
          body:
            reminder.reminderType === "before_start"
              ? "Aktivitas akan dimulai dalam 15 menit."
              : reminder.reminderType === "at_start"
                ? "Waktunya memulai aktivitas."
                : "Aktivitas belum dimulai. Mulai sekarang atau jadwalkan ulang?",
          occurrenceId: reminder.occurrenceId,
          reminderType: reminder.reminderType
        });

        let deliveredAtLeastOne = false;
        let lastSubError: unknown = null;

        for (const subscription of subscriptions) {
          try {
            await sendPush(subscription, payload);
            deliveredAtLeastOne = true;
          } catch (subError) {
            if (isExpiredSubscriptionError(subError)) {
              // Remove expired/unsubscribed push endpoint cleanly.
              await prisma.notificationSubscription.deleteMany({
                where: { id: subscription.id }
              });
            } else {
              lastSubError = subError;
            }
          }
        }

        // If all valid subscriptions failed with a transient error, trigger retry policy.
        if (subscriptions.length > 0 && !deliveredAtLeastOne && lastSubError) {
          throw lastSubError;
        }
      }

      await prisma.reminder.update({
        where: { id: reminder.id },
        data: {
          status: "sent",
          sentAt: now,
          attempts: { increment: 1 },
          lockedAt: null,
          lockToken: null,
          lastErrorCode: null
        }
      });
      processed += 1;
    } catch (error) {
      const errorCode = extractSafeErrorCode(error);
      await prisma.reminder.update({
        where: { id: reminder.id },
        data: {
          status:
            reminder.attempts + 1 >= MAX_REMINDER_ATTEMPTS ? "failed" : "pending",
          attempts: { increment: 1 },
          lockedAt: null,
          lockToken: null,
          lastErrorCode: errorCode
        }
      });
    }
  }

  return processed;
}

export async function getInAppReminders(userId: string) {
  return prisma.reminder.findMany({
    where: {
      status: "sent",
      occurrence: {
        userId,
        status: { in: ["scheduled", "postponed", "in_progress"] }
      },
      scheduledAt: { gte: new Date(Date.now() - 24 * 60 * 60_000) }
    },
    include: {
      occurrence: {
        include: { task: { select: { title: true } } }
      }
    },
    orderBy: { scheduledAt: "desc" }
  });
}
