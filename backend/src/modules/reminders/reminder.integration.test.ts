import crypto from "node:crypto";
import request from "supertest";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { prisma } from "../../lib/prisma.js";
import { createAuthenticatedAgent } from "../../test/auth-helper.js";
import { addDaysToDateOnly, getTodayInTimeZone } from "../../shared/time.js";
import {
  MAX_REMINDER_ATTEMPTS,
  STALE_LOCK_MS,
  buildReminderRows,
  getInAppReminders,
  processDueReminders,
  setPushSender
} from "./reminder.service.js";

const runTag = crypto.randomBytes(6).toString("hex");
const createdTaskIds: string[] = [];
const createdSubEndpoints: string[] = [];
let agent: ReturnType<typeof request.agent>;
let userId = "";

async function createScheduledOccurrence(title: string, date: string, start: string, end: string) {
  const task = await agent.post("/api/tasks").send({
    title: `${title} ${runTag}`,
    flexibility: "flexible",
    estimatedDurationMinutes: 60
  });
  expect(task.status).toBe(201);
  createdTaskIds.push(task.body.data.id);
  const occ = await agent.post("/api/schedules/occurrences").send({
    taskId: task.body.data.id,
    date,
    startTime: start,
    endTime: end
  });
  expect(occ.status).toBe(201);
  return occ.body.data as { id: string; plannedStartAt: string; plannedEndAt: string };
}

describe("Phase 7 reminders service & worker", () => {
  beforeAll(async () => {
    const auth = await createAuthenticatedAgent();
    agent = auth.agent;
    userId = auth.userId;
  });

  afterEach(() => {
    setPushSender(null);
  });

  afterAll(async () => {
    setPushSender(null);
    if (createdSubEndpoints.length > 0) {
      await prisma.notificationSubscription.deleteMany({
        where: { endpoint: { in: createdSubEndpoints } }
      });
    }
    if (createdTaskIds.length > 0) {
      await prisma.task.deleteMany({ where: { id: { in: createdTaskIds } } });
    }
    await prisma.$disconnect();
  });

  it("calculates reminder timing (-15m, 0m, +5m, +15m) and prevents duplicates via dedupeKey", async () => {
    const start = new Date("2027-01-10T02:00:00.000Z"); // 09:00 WIB
    const rows = buildReminderRows("occ-test-1", start, {
      before: true,
      atStart: true,
      after5: true,
      inApp15: true
    });
    expect(rows).toHaveLength(4);
    expect(rows.map((r) => r.reminderType)).toEqual([
      "before_start",
      "at_start",
      "after_start",
      "in_app_confirmation"
    ]);
    expect(rows[0]!.scheduledAt.getTime()).toBe(start.getTime() - 15 * 60_000);
    expect(rows[1]!.scheduledAt.getTime()).toBe(start.getTime());
    expect(rows[2]!.scheduledAt.getTime()).toBe(start.getTime() + 5 * 60_000);
    expect(rows[3]!.scheduledAt.getTime()).toBe(start.getTime() + 15 * 60_000);

    const date = addDaysToDateOnly(getTodayInTimeZone("Asia/Jakarta"), 2);
    const occ = await createScheduledOccurrence("Dedupe test", date, "09:00", "10:00");
    const dupRows = buildReminderRows(occ.id, new Date(occ.plannedStartAt));
    await prisma.reminder.createMany({ data: dupRows, skipDuplicates: true });
    await prisma.reminder.createMany({ data: dupRows, skipDuplicates: true });

    const count = await prisma.reminder.count({ where: { occurrenceId: occ.id } });
    expect(count).toBe(4);
  });

  it("sends at most 3 Web Push notifications per occurrence (in_app_confirmation never pushes)", async () => {
    const subEndpoint = `https://push.example.test/${runTag}/max3`;
    const subRes = await agent.post("/api/reminders/subscribe").send({
      endpoint: subEndpoint,
      p256dh: "test-p256dh",
      auth: "test-auth"
    });
    expect(subRes.status).toBe(201);

    const pushSpy = vi.fn().mockResolvedValue(undefined);
    setPushSender(pushSpy);

    const date = addDaysToDateOnly(getTodayInTimeZone("Asia/Jakarta"), 2);
    const occ = await createScheduledOccurrence("Max 3 push", date, "10:00", "11:00");
    const afterAllDue = new Date(new Date(occ.plannedStartAt).getTime() + 20 * 60_000);

    const processed = await processDueReminders({ now: afterAllDue, occurrenceId: occ.id });
    expect(processed).toBe(4);
    expect(pushSpy).toHaveBeenCalledTimes(3);

    const sentTypes = pushSpy.mock.calls.map((call) => JSON.parse(String(call[1])).reminderType);
    expect(sentTypes).toEqual(["before_start", "at_start", "after_start"]);
    expect(sentTypes).not.toContain("in_app_confirmation");

    await prisma.notificationSubscription.deleteMany({ where: { endpoint: subEndpoint } });
  });

  it("uses worker lock to prevent double processing and recovers stale locks", async () => {
    const date = addDaysToDateOnly(getTodayInTimeZone("Asia/Jakarta"), 3);
    const occ = await createScheduledOccurrence("Lock test", date, "13:00", "14:00");
    const firstReminder = await prisma.reminder.findFirstOrThrow({
      where: { occurrenceId: occ.id, reminderType: "before_start" }
    });

    // Simulate active lock held by another worker
    const now = new Date(firstReminder.scheduledAt.getTime() + 1000);
    await prisma.reminder.update({
      where: { id: firstReminder.id },
      data: { lockedAt: new Date(now.getTime() - 30_000), lockToken: "other-worker" }
    });

    const skippedDueToLock = await processDueReminders({ now, occurrenceId: occ.id });
    expect(skippedDueToLock).toBe(0);

    // Concurrent calls on unlocked reminder only process once
    await prisma.reminder.update({
      where: { id: firstReminder.id },
      data: { lockedAt: new Date(now.getTime() - STALE_LOCK_MS - 1000), lockToken: "crashed-worker" }
    });

    const [p1, p2] = await Promise.all([
      processDueReminders({ now, occurrenceId: occ.id }),
      processDueReminders({ now, occurrenceId: occ.id })
    ]);
    expect(p1 + p2).toBe(1);

    const refreshed = await prisma.reminder.findUniqueOrThrow({ where: { id: firstReminder.id } });
    expect(refreshed.status).toBe("sent");
    expect(refreshed.lockedAt).toBeNull();
  });

  it("cancels old pending reminders on schedule change and creates new ones", async () => {
    const date = addDaysToDateOnly(getTodayInTimeZone("Asia/Jakarta"), 3);
    const occ = await createScheduledOccurrence("Reschedule reminder", date, "15:00", "16:00");

    const moveRes = await agent.patch(`/api/schedules/occurrences/${occ.id}`).send({
      date,
      startTime: "16:30",
      endTime: "17:30"
    });
    expect(moveRes.status).toBe(200);

    const reminders = await prisma.reminder.findMany({ where: { occurrenceId: occ.id } });
    const cancelled = reminders.filter((r) => r.status === "cancelled");
    const pending = reminders.filter((r) => r.status === "pending");
    expect(cancelled).toHaveLength(4);
    expect(pending).toHaveLength(4);
  });

  it("keeps in-app reminders working when push is unavailable and removes 410 expired subscriptions", async () => {
    const expiredEndpoint = `https://push.example.test/${runTag}/expired`;
    await agent.post("/api/reminders/subscribe").send({
      endpoint: expiredEndpoint,
      p256dh: "old-key",
      auth: "old-auth"
    });

    setPushSender(async () => {
      const err = Object.assign(new Error("Gone"), { statusCode: 410 });
      throw err;
    });

    const date = addDaysToDateOnly(getTodayInTimeZone("Asia/Jakarta"), 4);
    const occ = await createScheduledOccurrence("Fallback in-app", date, "08:00", "09:00");
    // Adjust one reminder to recent time so getInAppReminders (last 24h) returns it
    const now = new Date();
    const atStart = await prisma.reminder.findFirstOrThrow({
      where: { occurrenceId: occ.id, reminderType: "at_start" }
    });
    await prisma.reminder.update({
      where: { id: atStart.id },
      data: { scheduledAt: new Date(now.getTime() - 60_000) }
    });

    const processed = await processDueReminders({ now, occurrenceId: occ.id });
    expect(processed).toBe(1);

    // Expired subscription was cleaned up
    const remainingSub = await prisma.notificationSubscription.findUnique({
      where: { endpoint: expiredEndpoint }
    });
    expect(remainingSub).toBeNull();

    // In-app fallback still lists the reminder
    const inApp = await getInAppReminders(userId);
    expect(inApp.some((r) => r.id === atStart.id)).toBe(true);
  });

  it("retries transient push failures up to MAX_REMINDER_ATTEMPTS and marks failed with safe error code", async () => {
    const endpoint = `https://push.example.test/${runTag}/transient`;
    await agent.post("/api/reminders/subscribe").send({
      endpoint,
      p256dh: "test-key",
      auth: "test-auth"
    });

    setPushSender(async () => {
      const err = Object.assign(new Error("Server error"), { statusCode: 500 });
      throw err;
    });

    const date = addDaysToDateOnly(getTodayInTimeZone("Asia/Jakarta"), 5);
    const occ = await createScheduledOccurrence("Retry test", date, "08:00", "09:00");
    const target = await prisma.reminder.findFirstOrThrow({
      where: { occurrenceId: occ.id, reminderType: "before_start" }
    });
    const dueNow = new Date(target.scheduledAt.getTime() + 1000);

    for (let i = 1; i <= MAX_REMINDER_ATTEMPTS; i += 1) {
      await processDueReminders({ now: dueNow, occurrenceId: occ.id });
    }

    const updated = await prisma.reminder.findUniqueOrThrow({ where: { id: target.id } });
    expect(updated.status).toBe("failed");
    expect(updated.attempts).toBe(MAX_REMINDER_ATTEMPTS);
    expect(updated.lastErrorCode).toBe("PUSH_HTTP_500");

    await prisma.notificationSubscription.deleteMany({ where: { endpoint } });
  });

  it("cancels reminders when occurrence is completed and skips irrelevant notifications", async () => {
    const date = addDaysToDateOnly(getTodayInTimeZone("Asia/Jakarta"), 6);
    const occ = await createScheduledOccurrence("Completed skip reminder", date, "09:00", "10:00");

    // Start then complete
    await agent.post(`/api/tracking/occurrences/${occ.id}/transitions`).send({ action: "start" });
    await agent.post(`/api/tracking/occurrences/${occ.id}/transitions`).send({ action: "complete" });

    const pendingAfterComplete = await prisma.reminder.count({
      where: { occurrenceId: occ.id, status: "pending" }
    });
    expect(pendingAfterComplete).toBe(0);

    // Even if a stale pending reminder exists, worker cancels it instead of sending
    const staleReminder = await prisma.reminder.create({
      data: {
        occurrenceId: occ.id,
        scheduledAt: new Date(Date.now() - 60_000),
        reminderType: "at_start",
        dedupeKey: `${occ.id}:stale-test:${Date.now()}`
      }
    });
    const processed = await processDueReminders({
      now: new Date(),
      occurrenceId: occ.id
    });
    expect(processed).toBe(0);

    const check = await prisma.reminder.findUniqueOrThrow({ where: { id: staleReminder.id } });
    expect(check.status).toBe("cancelled");
  });

  it("catches up overdue pending reminders after worker recovery", async () => {
    const date = addDaysToDateOnly(getTodayInTimeZone("Asia/Jakarta"), 7);
    const occ = await createScheduledOccurrence("Catch-up test", date, "09:00", "10:00");
    const overdueTime = new Date(Date.now() - 10 * 60_000);
    await prisma.reminder.updateMany({
      where: { occurrenceId: occ.id, reminderType: { in: ["before_start", "at_start"] } },
      data: { scheduledAt: overdueTime }
    });

    const processed = await processDueReminders({ now: new Date(), occurrenceId: occ.id });
    expect(processed).toBe(2);
  });

  it("validates push subscribe and unsubscribe payloads cleanly", async () => {
    const badSub = await agent.post("/api/reminders/subscribe").send({ endpoint: "not-a-url" });
    expect(badSub.status).toBe(400);
    expect(badSub.body.error.code).toBe("VALIDATION_ERROR");

    const badUnsub = await agent.post("/api/reminders/unsubscribe").send({});
    expect(badUnsub.status).toBe(400);
  });
});
