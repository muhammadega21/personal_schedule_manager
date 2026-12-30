import crypto from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { app } from "../app.js";
import { prisma } from "../lib/prisma.js";
import {
  addDaysToDateOnly,
  getTodayInTimeZone,
  localDateTimeToUtc,
  parseDateOnly
} from "../shared/time.js";

const runTag = crypto.randomBytes(6).toString("hex");
const userAEmail = `phase3-a-${runTag}@example.com`;
const userBEmail = `phase3-b-${runTag}@example.com`;
const password = "TestPassword123!";

let agentA: ReturnType<typeof request.agent>;
let agentB: ReturnType<typeof request.agent>;
let userAId = "";
let userBId = "";

beforeAll(async () => {
  agentA = request.agent(app);
  agentB = request.agent(app);

  const regA = await agentA.post("/api/auth/register").send({
    name: "User A",
    email: userAEmail,
    password
  });
  expect(regA.status).toBe(201);
  userAId = regA.body.data.id;

  const regB = await agentB.post("/api/auth/register").send({
    name: "User B",
    email: userBEmail,
    password
  });
  expect(regB.status).toBe(201);
  userBId = regB.body.data.id;
});

afterAll(async () => {
  const userIds = [userAId, userBId].filter(Boolean);
  if (userIds.length > 0) {
    // Delete tasks first due to ON DELETE RESTRICT from tasks -> categories
    await prisma.task.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.category.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  }
  await prisma.$disconnect();
});

describe("Phase 3 integration: categories, tasks, and schedule templates", () => {
  it("enforces auth, CRUD, ownership, and prevents deleting category in use", async () => {
    const unauth = await request(app).get("/api/categories");
    expect(unauth.status).toBe(401);

    const createdCat = await agentA
      .post("/api/categories")
      .send({ name: `Risiko-${runTag}`, color: "#3E776B" });
    expect(createdCat.status).toBe(201);
    const categoryId = createdCat.body.data.id as string;

    // Duplicate name rejected
    const dupCat = await agentA
      .post("/api/categories")
      .send({ name: `Risiko-${runTag}`, color: "#3E776B" });
    expect(dupCat.status).toBe(409);

    // Ownership: User B cannot update or delete User A's category
    const crossPatch = await agentB
      .patch(`/api/categories/${categoryId}`)
      .send({ name: "Hack" });
    expect(crossPatch.status).toBe(404);

    const crossDelete = await agentB.delete(`/api/categories/${categoryId}`);
    expect(crossDelete.status).toBe(404);

    // User B cannot create task using User A's category
    const crossTask = await agentB.post("/api/tasks").send({
      title: "Cross user task",
      categoryId
    });
    expect(crossTask.status).toBe(404);

    // User A creates task using category
    const taskRes = await agentA.post("/api/tasks").send({
      title: "Tugas Riset",
      categoryId,
      priority: "important",
      flexibility: "flexible",
      estimatedDurationMinutes: 90,
      schedule: { mode: "unscheduled" }
    });
    expect(taskRes.status).toBe(201);
    const taskId = taskRes.body.data.id as string;

    // Deleting category in use must be blocked (409)
    const blockedDelete = await agentA.delete(`/api/categories/${categoryId}`);
    expect(blockedDelete.status).toBe(409);
    expect(blockedDelete.body.error.code).toBe("CATEGORY_IN_USE");

    // Reassign task to null category, then delete succeeds
    const detachRes = await agentA
      .patch(`/api/tasks/${taskId}`)
      .send({ categoryId: null });
    expect(detachRes.status).toBe(200);

    const okDelete = await agentA.delete(`/api/categories/${categoryId}`);
    expect(okDelete.status).toBe(200);
  });

  it("supports task CRUD, filtering, archive/restore, and ownership isolation", async () => {
    const today = getTodayInTimeZone("Asia/Jakarta");

    const scheduledRes = await agentA.post("/api/tasks").send({
      title: "Kuliah Sistem Informasi",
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

    // Filter tests
    const filtered = await agentA.get(
      "/api/tasks?search=Sistem&priority=critical&flexibility=fixed&status=active"
    );
    expect(filtered.status).toBe(200);
    expect(filtered.body.data.some((t: { id: string }) => t.id === taskId)).toBe(true);

    const mismatch = await agentA.get("/api/tasks?flexibility=flexible&search=Sistem");
    expect(mismatch.status).toBe(200);
    expect(mismatch.body.data.some((t: { id: string }) => t.id === taskId)).toBe(false);

    // Ownership isolation
    expect((await agentB.get(`/api/tasks/${taskId}`)).status).toBe(404);
    expect((await agentB.patch(`/api/tasks/${taskId}`).send({ title: "X" })).status).toBe(404);
    expect((await agentB.post(`/api/tasks/${taskId}/archive`)).status).toBe(404);

    // Archive keeps occurrences intact
    const archived = await agentA.post(`/api/tasks/${taskId}/archive`);
    expect(archived.status).toBe(200);
    expect(archived.body.data.status).toBe("archived");
    expect(archived.body.data.archivedAt).not.toBeNull();
    expect(archived.body.data.occurrenceCount).toBe(1);

    const activeList = await agentA.get("/api/tasks?status=active");
    expect(activeList.body.data.some((t: { id: string }) => t.id === taskId)).toBe(false);

    const archivedList = await agentA.get("/api/tasks?status=archived");
    expect(archivedList.body.data.some((t: { id: string }) => t.id === taskId)).toBe(true);

    const restored = await agentA.post(`/api/tasks/${taskId}/restore`);
    expect(restored.status).toBe(200);
    expect(restored.body.data.status).toBe("active");
    expect(restored.body.data.archivedAt).toBeNull();
  });

  it("generates recurring occurrences idempotently and preserves history on pause/edit", async () => {
    const today = getTodayInTimeZone("Asia/Jakarta");
    const taskRes = await agentA.post("/api/tasks").send({
      title: "Belajar Programming",
      priority: "important",
      flexibility: "flexible",
      estimatedDurationMinutes: 60
    });
    expect(taskRes.status).toBe(201);
    const taskId = taskRes.body.data.id as string;

    // Create template for all 7 ISO days so window deterministically generates occurrences
    const createTpl = await agentA.post("/api/schedule-templates").send({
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

    // Ownership check on template
    expect((await agentB.get(`/api/schedule-templates/${templateId}`)).status).toBe(404);
    expect((await agentB.post(`/api/schedule-templates/${templateId}/pause`)).status).toBe(404);

    // Run generator twice: must create 0 duplicate occurrences
    const regen1 = await agentA
      .post(`/api/schedule-templates/${templateId}/generate`)
      .send({ horizonDays: 30 });
    expect(regen1.status).toBe(200);
    expect(regen1.body.data.createdCount).toBe(0);

    const regen2 = await agentA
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
        userId: userAId,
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

    // Edit template time and restrict days: past completed occurrence MUST remain untouched
    const editRes = await agentA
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
    const pauseRes = await agentA.post(`/api/schedule-templates/${templateId}/pause`);
    expect(pauseRes.status).toBe(200);
    expect(pauseRes.body.data.status).toBe("paused");

    const countAfterPause = await prisma.scheduleOccurrence.count({
      where: { templateId }
    });
    expect(countAfterPause).toBe(8); // 7 future + 1 past completed

    const genWhilePaused = await agentA
      .post(`/api/schedule-templates/${templateId}/generate`)
      .send({});
    expect(genWhilePaused.status).toBe(409);
  });
});
