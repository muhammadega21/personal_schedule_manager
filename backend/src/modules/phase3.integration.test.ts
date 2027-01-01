import crypto from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../lib/prisma.js";
import { createAuthenticatedAgent } from "../test/auth-helper.js";
import {
  addDaysToDateOnly,
  getTodayInTimeZone,
  localDateTimeToUtc,
  parseDateOnly
} from "../shared/time.js";

const runTag = crypto.randomBytes(6).toString("hex");
const createdTaskIds: string[] = [];
const createdCategoryIds: string[] = [];
let userId = "";
let agent: ReturnType<typeof request.agent>;

beforeAll(async () => {
  const auth = await createAuthenticatedAgent();
  agent = auth.agent;
  userId = auth.userId;
});

afterAll(async () => {
  if (createdTaskIds.length > 0) {
    await prisma.task.deleteMany({ where: { id: { in: createdTaskIds } } });
  }
  if (createdCategoryIds.length > 0) {
    await prisma.category.deleteMany({ where: { id: { in: createdCategoryIds } } });
  }
  await prisma.$disconnect();
});

describe("Phase 3 integration: categories, tasks, and schedule templates", () => {
  it("supports category CRUD and prevents deleting category in use", async () => {
    const createdCat = await agent
      .post("/api/categories")
      .send({ name: `Risiko-${runTag}`, color: "#3E776B" });
    expect(createdCat.status).toBe(201);
    const categoryId = createdCat.body.data.id as string;
    createdCategoryIds.push(categoryId);

    // Duplicate name rejected
    const dupCat = await agent
      .post("/api/categories")
      .send({ name: `Risiko-${runTag}`, color: "#3E776B" });
    expect(dupCat.status).toBe(409);

    // Create task using category
    const taskRes = await agent.post("/api/tasks").send({
      title: `Tugas Riset ${runTag}`,
      categoryId,
      priority: "important",
      flexibility: "flexible",
      estimatedDurationMinutes: 90,
      schedule: { mode: "unscheduled" }
    });
    expect(taskRes.status).toBe(201);
    const taskId = taskRes.body.data.id as string;
    createdTaskIds.push(taskId);

    // Deleting category in use must be blocked (409)
    const blockedDelete = await agent.delete(`/api/categories/${categoryId}`);
    expect(blockedDelete.status).toBe(409);
    expect(blockedDelete.body.error.code).toBe("CATEGORY_IN_USE");

    // Reassign task to null category, then delete succeeds
    const detachRes = await agent
      .patch(`/api/tasks/${taskId}`)
      .send({ categoryId: null });
    expect(detachRes.status).toBe(200);

    const okDelete = await agent.delete(`/api/categories/${categoryId}`);
    expect(okDelete.status).toBe(200);
  });

  it("supports task CRUD, filtering, and archive/restore", async () => {
    const today = getTodayInTimeZone("Asia/Jakarta");

    const scheduledRes = await agent.post("/api/tasks").send({
      title: `Kuliah Sistem Informasi ${runTag}`,
      priority: "critical",
      flexibility: "fixed",
      estimatedDurationMinutes: 240,
      schedule: {
        mode: "scheduled",
        date: today,
        startTime: "08:00",
        endTime: "12:00",
        timezone: "Asia/Jakarta"
      }
    });
    expect(scheduledRes.status).toBe(201);
    expect(scheduledRes.body.data.usageType).toBe("one_time");
    const taskId = scheduledRes.body.data.id as string;
    createdTaskIds.push(taskId);

    // Filter tests
    const filtered = await agent.get(
      `/api/tasks?search=${runTag}&priority=critical&flexibility=fixed&status=active`
    );
    expect(filtered.status).toBe(200);
    expect(filtered.body.data.some((t: { id: string }) => t.id === taskId)).toBe(true);

    const mismatch = await agent.get(`/api/tasks?flexibility=flexible&search=${runTag}`);
    expect(mismatch.status).toBe(200);
    expect(mismatch.body.data.some((t: { id: string }) => t.id === taskId)).toBe(false);

    // Archive keeps occurrences intact
    const archived = await agent.post(`/api/tasks/${taskId}/archive`);
    expect(archived.status).toBe(200);
    expect(archived.body.data.status).toBe("archived");
    expect(archived.body.data.archivedAt).not.toBeNull();
    expect(archived.body.data.occurrenceCount).toBe(1);

    const activeList = await agent.get("/api/tasks?status=active");
    expect(activeList.body.data.some((t: { id: string }) => t.id === taskId)).toBe(false);

    const archivedList = await agent.get("/api/tasks?status=archived");
    expect(archivedList.body.data.some((t: { id: string }) => t.id === taskId)).toBe(true);

    const restored = await agent.post(`/api/tasks/${taskId}/restore`);
    expect(restored.status).toBe(200);
    expect(restored.body.data.status).toBe("active");
    expect(restored.body.data.archivedAt).toBeNull();
  });

  it("generates recurring occurrences idempotently and preserves history on pause/edit", async () => {
    const today = getTodayInTimeZone("Asia/Jakarta");
    const taskRes = await agent.post("/api/tasks").send({
      title: `Belajar Programming ${runTag}`,
      priority: "important",
      flexibility: "flexible",
      estimatedDurationMinutes: 60
    });
    expect(taskRes.status).toBe(201);
    const taskId = taskRes.body.data.id as string;
    createdTaskIds.push(taskId);

    // Create template for all 7 ISO days so window deterministically generates occurrences
    const createTpl = await agent.post("/api/schedule-templates").send({
      taskId,
      timezone: "Asia/Jakarta",
      localStartTime: "19:00",
      localEndTime: "20:00",
      startsOn: today,
      endsOn: addDaysToDateOnly(today, 6),
      isoWeekdays: [1, 2, 3, 4, 5, 6, 7],
      status: "active"
    });
    expect(createTpl.status).toBe(201);
    expect(createTpl.body.meta.generatedCount).toBe(7);
    const templateId = createTpl.body.data.id as string;

    // Run generator twice: must create 0 duplicate occurrences
    const regen1 = await agent
      .post(`/api/schedule-templates/${templateId}/generate`)
      .send({ horizonDays: 30 });
    expect(regen1.status).toBe(200);
    expect(regen1.body.data.createdCount).toBe(0);

    const regen2 = await agent
      .post(`/api/schedule-templates/${templateId}/generate`)
      .send({ horizonDays: 30 });
    expect(regen2.status).toBe(200);
    expect(regen2.body.data.createdCount).toBe(0);

    const countBefore = await prisma.scheduleOccurrence.count({
      where: { templateId }
    });
    expect(countBefore).toBe(7);

    // Insert a past completed occurrence linked to the template
    const yesterday = addDaysToDateOnly(today, -1);
    const pastOcc = await prisma.scheduleOccurrence.create({
      data: {
        userId,
        taskId,
        templateId,
        scheduleDate: parseDateOnly(yesterday),
        timezone: "Asia/Jakarta",
        plannedStartAt: localDateTimeToUtc(yesterday, "19:00", "Asia/Jakarta"),
        plannedEndAt: localDateTimeToUtc(yesterday, "20:00", "Asia/Jakarta"),
        durationMinutes: 60,
        priority: "important",
        flexibility: "flexible",
        status: "completed",
        originKey: `template:${templateId}:${yesterday}`
      }
    });

    // Edit template time: past completed occurrence MUST remain untouched
    const editRes = await agent
      .patch(`/api/schedule-templates/${templateId}`)
      .send({
        localStartTime: "20:00",
        localEndTime: "21:30"
      });
    expect(editRes.status).toBe(200);
    expect(editRes.body.data.durationMinutes).toBe(90);

    const pastAfter = await prisma.scheduleOccurrence.findUnique({
      where: { id: pastOcc.id }
    });
    expect(pastAfter).not.toBeNull();
    expect(pastAfter?.status).toBe("completed");
    expect(pastAfter?.durationMinutes).toBe(60);

    const futureOcc = await prisma.scheduleOccurrence.findFirst({
      where: { templateId, scheduleDate: parseDateOnly(today) }
    });
    expect(futureOcc?.durationMinutes).toBe(90);
    expect(futureOcc?.version).toBe(2);

    // Pause template: preserves all existing occurrences and blocks new generation
    const pauseRes = await agent.post(`/api/schedule-templates/${templateId}/pause`);
    expect(pauseRes.status).toBe(200);
    expect(pauseRes.body.data.status).toBe("paused");

    const countAfterPause = await prisma.scheduleOccurrence.count({
      where: { templateId }
    });
    expect(countAfterPause).toBe(8); // 7 future + 1 past completed

    const genWhilePaused = await agent
      .post(`/api/schedule-templates/${templateId}/generate`)
      .send({});
    expect(genWhilePaused.status).toBe(409);
  });
});
