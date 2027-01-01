import crypto from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../lib/prisma.js";
import { createAuthenticatedAgent } from "../test/auth-helper.js";

const runTag = crypto.randomBytes(6).toString("hex");
const createdTaskIds: string[] = [];
const createdOccurrenceIds: string[] = [];
// Far-future Wednesday to isolate daily/weekly assertions from real personal data
const testDate = "2099-01-07"; // Wednesday
const testOtherDate = "2099-01-08";
const testWeekStart = "2099-01-05"; // Monday
let agent: ReturnType<typeof request.agent>;

beforeAll(async () => {
  agent = (await createAuthenticatedAgent()).agent;
});

afterAll(async () => {
  if (createdOccurrenceIds.length > 0) {
    await prisma.scheduleHistory.deleteMany({ where: { occurrenceId: { in: createdOccurrenceIds } } });
  }
  if (createdTaskIds.length > 0) {
    await prisma.task.deleteMany({ where: { id: { in: createdTaskIds } } });
  }
  await prisma.$disconnect();
});

describe("Phase 4 integration: calendar and scheduling engine APIs", () => {
  it("returns daily and weekly schedules with conflicts and separate unscheduled tasks", async () => {
    const fixedTask = await agent.post("/api/tasks").send({
      title: `Kuliah Pagi ${runTag}`,
      priority: "critical",
      flexibility: "fixed",
      estimatedDurationMinutes: 120,
      schedule: { mode: "scheduled", date: testDate, startTime: "08:00", endTime: "10:00" }
    });
    expect(fixedTask.status).toBe(201);
    createdTaskIds.push(fixedTask.body.data.id);

    const overlapTask = await agent.post("/api/tasks").send({
      title: `Rapat Mendadak ${runTag}`,
      priority: "important",
      flexibility: "flexible",
      estimatedDurationMinutes: 60,
      schedule: { mode: "scheduled", date: testDate, startTime: "09:30", endTime: "10:30" }
    });
    expect(overlapTask.status).toBe(201);
    createdTaskIds.push(overlapTask.body.data.id);

    const unschedTitle = `Review Catatan ${runTag}`;
    const unschedTask = await agent.post("/api/tasks").send({
      title: unschedTitle,
      priority: "normal",
      flexibility: "flexible",
      estimatedDurationMinutes: 30,
      schedule: { mode: "unscheduled" }
    });
    expect(unschedTask.status).toBe(201);
    createdTaskIds.push(unschedTask.body.data.id);

    // Daily schedule check
    const daily = await agent.get(`/api/schedules/daily?date=${testDate}`);
    expect(daily.status).toBe(200);
    expect(daily.body.data.occurrences).toHaveLength(2);
    expect(daily.body.data.conflictCount).toBe(2);
    expect(
      daily.body.data.unscheduledTasks.some((t: { title: string }) => t.title === unschedTitle)
    ).toBe(true);

    // Other date should NOT include testDate occurrences
    const otherDay = await agent.get(`/api/schedules/daily?date=${testOtherDate}`);
    expect(otherDay.status).toBe(200);
    expect(otherDay.body.data.occurrences).toHaveLength(0);

    // Weekly schedule check
    const weekly = await agent.get(`/api/schedules/weekly?weekStart=${testWeekStart}`);
    expect(weekly.status).toBe(200);
    expect(weekly.body.data.days).toHaveLength(7);
    expect(weekly.body.data.conflictCount).toBe(2);

    // Conflict check API
    const conflictRes = await agent.post("/api/scheduling/conflicts").send({
      date: testDate,
      startTime: "09:00",
      endTime: "09:45"
    });
    expect(conflictRes.status).toBe(200);
    expect(conflictRes.body.data.hasConflict).toBe(true);
    expect(conflictRes.body.data.conflicts.length).toBeGreaterThanOrEqual(1);

    // Touching boundary 10:30–11:30 has NO conflict
    const touchRes = await agent.post("/api/scheduling/conflicts").send({
      date: testDate,
      startTime: "10:30",
      endTime: "11:30"
    });
    expect(touchRes.status).toBe(200);
    expect(touchRes.body.data.hasConflict).toBe(false);

    // Availability search returns valid candidates honoring 15 min buffer
    const availRes = await agent.post("/api/scheduling/availability").send({
      durationMinutes: 60,
      startDate: testDate,
      searchWindowDays: 0,
      requestedStartTime: "09:00"
    });
    expect(availRes.status).toBe(200);
    expect(availRes.body.data.status).toBe("ok");
    expect(availRes.body.data.candidates.length).toBeGreaterThan(0);

    // Schedule the unscheduled task onto a free slot
    const unschedId = unschedTask.body.data.id as string;
    const occCreate = await agent.post("/api/schedules/occurrences").send({
      taskId: unschedId,
      date: testDate,
      startTime: "14:00",
      endTime: "14:30"
    });
    expect(occCreate.status).toBe(201);
    const occId = occCreate.body.data.id as string;
    createdOccurrenceIds.push(occId);

    // Update time with valid expectedVersion succeeds and writes schedule_history
    const moveRes = await agent.patch(`/api/schedules/occurrences/${occId}`).send({
      date: testDate,
      startTime: "15:00",
      endTime: "15:30",
      expectedVersion: 1
    });
    expect(moveRes.status).toBe(200);
    expect(moveRes.body.data.version).toBe(2);

    const historyCount = await prisma.scheduleHistory.count({ where: { occurrenceId: occId } });
    expect(historyCount).toBe(1);

    // Stale expectedVersion returns 409 OCCURRENCE_VERSION_CONFLICT
    const staleRes = await agent.patch(`/api/schedules/occurrences/${occId}`).send({
      date: testDate,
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
    const completedMove = await agent.patch(`/api/schedules/occurrences/${occId}`).send({
      date: testDate,
      startTime: "17:00",
      endTime: "17:30"
    });
    expect(completedMove.status).toBe(409);
  });
});
