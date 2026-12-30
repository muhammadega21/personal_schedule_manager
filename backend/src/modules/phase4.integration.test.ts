import crypto from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { app } from "../app.js";
import { prisma } from "../lib/prisma.js";

const runTag = crypto.randomBytes(6).toString("hex");
const emailA = `phase4-a-${runTag}@example.com`;
const emailB = `phase4-b-${runTag}@example.com`;
const password = "TestPassword123!";

let agentA: ReturnType<typeof request.agent>;
let agentB: ReturnType<typeof request.agent>;
let userAId = "";
let userBId = "";

beforeAll(async () => {
  agentA = request.agent(app);
  agentB = request.agent(app);

  const regA = await agentA.post("/api/auth/register").send({ name: "Phase4 A", email: emailA, password });
  expect(regA.status).toBe(201);
  userAId = regA.body.data.id;

  const regB = await agentB.post("/api/auth/register").send({ name: "Phase4 B", email: emailB, password });
  expect(regB.status).toBe(201);
  userBId = regB.body.data.id;
});

afterAll(async () => {
  const userIds = [userAId, userBId].filter(Boolean);
  if (userIds.length > 0) {
    await prisma.scheduleHistory.deleteMany({ where: { changedBy: { in: userIds } } });
    await prisma.task.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.category.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  }
  await prisma.$disconnect();
});

describe("Phase 4 integration: calendar and scheduling engine APIs", () => {
  it("returns daily and weekly schedules with conflicts and separate unscheduled tasks", async () => {
    // 2026-12-30 is Wednesday
    const fixedTask = await agentA.post("/api/tasks").send({
      title: "Kuliah Pagi",
      priority: "critical",
      flexibility: "fixed",
      estimatedDurationMinutes: 120,
      schedule: { mode: "scheduled", date: "2026-12-30", startTime: "08:00", endTime: "10:00" }
    });
    expect(fixedTask.status).toBe(201);

    // Overlapping task
    const overlapTask = await agentA.post("/api/tasks").send({
      title: "Rapat Mendadak",
      priority: "important",
      flexibility: "flexible",
      estimatedDurationMinutes: 60,
      schedule: { mode: "scheduled", date: "2026-12-30", startTime: "09:30", endTime: "10:30" }
    });
    expect(overlapTask.status).toBe(201);

    // Unscheduled task (must NOT appear inside time grid occurrences)
    const unschedTask = await agentA.post("/api/tasks").send({
      title: "Review Catatan",
      priority: "normal",
      flexibility: "flexible",
      estimatedDurationMinutes: 30,
      schedule: { mode: "unscheduled" }
    });
    expect(unschedTask.status).toBe(201);

    // Daily schedule check
    const daily = await agentA.get("/api/schedules/daily?date=2026-12-30");
    expect(daily.status).toBe(200);
    expect(daily.body.data.occurrences).toHaveLength(2);
    expect(daily.body.data.conflictCount).toBe(2);
    expect(daily.body.data.unscheduledTasks.some((t: { title: string }) => t.title === "Review Catatan")).toBe(true);

    // Other date should NOT include 2026-12-30 occurrences
    const otherDay = await agentA.get("/api/schedules/daily?date=2026-12-31");
    expect(otherDay.status).toBe(200);
    expect(otherDay.body.data.occurrences).toHaveLength(0);

    // Weekly schedule check (week starting Monday 2026-12-28)
    const weekly = await agentA.get("/api/schedules/weekly?weekStart=2026-12-28");
    expect(weekly.status).toBe(200);
    expect(weekly.body.data.days).toHaveLength(7);
    expect(weekly.body.data.conflictCount).toBe(2);

    // Conflict check API
    const conflictRes = await agentA.post("/api/scheduling/conflicts").send({
      date: "2026-12-30",
      startTime: "09:00",
      endTime: "09:45"
    });
    expect(conflictRes.status).toBe(200);
    expect(conflictRes.body.data.hasConflict).toBe(true);
    expect(conflictRes.body.data.conflicts.length).toBeGreaterThanOrEqual(1);

    // Touching boundary 10:30–11:30 has NO conflict
    const touchRes = await agentA.post("/api/scheduling/conflicts").send({
      date: "2026-12-30",
      startTime: "10:30",
      endTime: "11:30"
    });
    expect(touchRes.status).toBe(200);
    expect(touchRes.body.data.hasConflict).toBe(false);

    // Availability search returns valid candidates honoring 15 min buffer
    const availRes = await agentA.post("/api/scheduling/availability").send({
      durationMinutes: 60,
      startDate: "2026-12-30",
      searchWindowDays: 0,
      requestedStartTime: "09:00"
    });
    expect(availRes.status).toBe(200);
    expect(availRes.body.data.status).toBe("ok");
    expect(availRes.body.data.candidates.length).toBeGreaterThan(0);

    // Schedule the unscheduled task onto a free slot
    const unschedId = unschedTask.body.data.id as string;
    const occCreate = await agentA.post("/api/schedules/occurrences").send({
      taskId: unschedId,
      date: "2026-12-30",
      startTime: "14:00",
      endTime: "14:30"
    });
    expect(occCreate.status).toBe(201);
    const occId = occCreate.body.data.id as string;

    // Ownership isolation: User B cannot update User A's occurrence
    const crossUpdate = await agentB.patch(`/api/schedules/occurrences/${occId}`).send({
      date: "2026-12-30",
      startTime: "15:00",
      endTime: "15:30"
    });
    expect(crossUpdate.status).toBe(404);

    // Update time with valid expectedVersion succeeds and writes schedule_history
    const moveRes = await agentA.patch(`/api/schedules/occurrences/${occId}`).send({
      date: "2026-12-30",
      startTime: "15:00",
      endTime: "15:30",
      expectedVersion: 1
    });
    expect(moveRes.status).toBe(200);
    expect(moveRes.body.data.version).toBe(2);

    const historyCount = await prisma.scheduleHistory.count({ where: { occurrenceId: occId } });
    expect(historyCount).toBe(1);

    // Stale expectedVersion returns 409 OCCURRENCE_VERSION_CONFLICT
    const staleRes = await agentA.patch(`/api/schedules/occurrences/${occId}`).send({
      date: "2026-12-30",
      startTime: "16:00",
      endTime: "16:30",
      expectedVersion: 1
    });
    expect(staleRes.status).toBe(409);
    expect(staleRes.body.error.code).toBe("OCCURRENCE_VERSION_CONFLICT");

    // Completed occurrence cannot be moved
    await prisma.scheduleOccurrence.update({
      where: { id: occId },
      data: { status: "completed" }
    });
    const completedMove = await agentA.patch(`/api/schedules/occurrences/${occId}`).send({
      date: "2026-12-30",
      startTime: "17:00",
      endTime: "17:30"
    });
    expect(completedMove.status).toBe(409);
  });
});

