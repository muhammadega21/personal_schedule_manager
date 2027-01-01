import crypto from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../../lib/prisma.js";
import { createAuthenticatedAgent } from "../../test/auth-helper.js";
import { addDaysToDateOnly, getTodayInTimeZone } from "../../shared/time.js";

const runTag = crypto.randomBytes(6).toString("hex");
const createdTaskIds: string[] = [];
let agent: ReturnType<typeof request.agent>;

describe("Phase 7 tracking", () => {
  beforeAll(async () => {
    const auth = await createAuthenticatedAgent();
    agent = auth.agent;
  });

  afterAll(async () => {
    if (createdTaskIds.length > 0) {
      await prisma.task.deleteMany({ where: { id: { in: createdTaskIds } } });
    }
    await prisma.$disconnect();
  });

  it("validates scheduled -> in_progress -> completed and appends logs", async () => {
    const task = await agent.post("/api/tasks").send({
      title: `Tracking test ${runTag}`,
      flexibility: "flexible",
      estimatedDurationMinutes: 60
    });
    createdTaskIds.push(task.body.data.id);
    const date = addDaysToDateOnly(getTodayInTimeZone("Asia/Jakarta"), 1);
    const occurrence = await agent.post("/api/schedules/occurrences").send({
      taskId: task.body.data.id,
      date,
      startTime: "09:00",
      endTime: "10:00"
    });
    const id = occurrence.body.data.id;

    const started = await agent.post(`/api/tracking/occurrences/${id}/transitions`).send({
      action: "start"
    });
    expect(started.status).toBe(200);
    expect(started.body.data.status).toBe("in_progress");

    const completed = await agent.post(`/api/tracking/occurrences/${id}/transitions`).send({
      action: "complete"
    });
    expect(completed.status).toBe(200);
    expect(completed.body.data.status).toBe("completed");

    const logs = await prisma.activityLog.findMany({ where: { occurrenceId: id } });
    expect(logs.map((log) => log.event)).toEqual(["started", "completed"]);
  });

  it("postpone and skip preserve append-only history", async () => {
    const task = await agent.post("/api/tasks").send({
      title: `Postpone skip test ${runTag}`,
      flexibility: "flexible",
      estimatedDurationMinutes: 60
    });
    createdTaskIds.push(task.body.data.id);
    const date = addDaysToDateOnly(getTodayInTimeZone("Asia/Jakarta"), 1);
    const occurrence = await agent.post("/api/schedules/occurrences").send({
      taskId: task.body.data.id,
      date,
      startTime: "11:00",
      endTime: "12:00"
    });
    const id = occurrence.body.data.id;

    const postponed = await agent.post(`/api/tracking/occurrences/${id}/transitions`).send({
      action: "postpone",
      postponeMinutes: 10,
      notes: "Keperluan mendadak"
    });
    expect(postponed.status).toBe(200);

    const skipped = await agent.post(`/api/tracking/occurrences/${id}/transitions`).send({
      action: "skip",
      notes: "Tidak jadi"
    });
    expect(skipped.status).toBe(200);
    expect(skipped.body.data.status).toBe("skipped");

    const logs = await prisma.activityLog.count({ where: { occurrenceId: id } });
    expect(logs).toBe(2);
  });
});
