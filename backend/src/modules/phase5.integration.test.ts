import crypto from "node:crypto";
import request from "supertest";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { app } from "../app.js";
import {
  AIProvider,
  AIProviderError,
  AIProviderParseRequest
} from "../integrations/ai/ai-provider.interface.js";
import { prisma } from "../lib/prisma.js";
import { addDaysToDateOnly, getTodayInTimeZone } from "../shared/time.js";
import { setAIProvider } from "./ai-activity/ai-activity.service.js";

const runTag = crypto.randomBytes(6).toString("hex");
const emailA = `phase5-a-${runTag}@example.com`;
const emailB = `phase5-b-${runTag}@example.com`;
const password = "TestPassword123!";

let agentA: ReturnType<typeof request.agent>;
let agentB: ReturnType<typeof request.agent>;
let userAId = "";
let userBId = "";

function makeFakeProvider(
  impl: (req: AIProviderParseRequest) => Promise<unknown>
): { provider: AIProvider; spy: ReturnType<typeof vi.fn> } {
  const spy = vi.fn(impl);
  return {
    spy,
    provider: {
      name: "fake-gemini",
      model: "fake-model-1",
      parseActivity: async (req) => ({
        provider: "fake-gemini",
        model: "fake-model-1",
        rawText: "",
        parsedJson: await spy(req)
      })
    }
  };
}

beforeAll(async () => {
  agentA = request.agent(app);
  agentB = request.agent(app);

  const regA = await agentA.post("/api/auth/register").send({
    name: "Phase5 User A",
    email: emailA,
    password
  });
  expect(regA.status).toBe(201);
  userAId = regA.body.data.id;

  const regB = await agentB.post("/api/auth/register").send({
    name: "Phase5 User B",
    email: emailB,
    password
  });
  expect(regB.status).toBe(201);
  userBId = regB.body.data.id;
});

afterEach(() => {
  setAIProvider(null);
});

afterAll(async () => {
  setAIProvider(null);
  const userIds = [userAId, userBId].filter(Boolean);
  if (userIds.length > 0) {
    await prisma.aIInteraction.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.task.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.category.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  }
  await prisma.$disconnect();
});

describe("Phase 5 integration: AI Activity Input", () => {
  it("uses server reference date & account timezone (ignores arbitrary client timezone) and AT-09 null start_time", async () => {
    const todayWib = getTodayInTimeZone("Asia/Jakarta");
    const tomorrowWib = addDaysToDateOnly(todayWib, 1);

    const { provider, spy } = makeFakeProvider(async () => ({
      intent: "create_activities",
      activities: [
        {
          title: "Belajar React",
          date: tomorrowWib,
          start_time: null,
          end_time: null,
          duration_minutes: 60,
          priority: "important",
          category_name: "Learning",
          flexibility: "flexible",
          recurrence: null,
          deadline: null,
          notes: null,
          schedule_requested: false
        }
      ],
      clarification_required: false,
      clarification_questions: []
    }));
    setAIProvider(provider);

    const res = await agentA.post("/api/ai/parse-activity").send({
      text: "Besok belajar React selama 1 jam",
      timezone: "America/New_York" // Must be ignored
    });

    expect(res.status).toBe(201);
    expect(spy).toHaveBeenCalledTimes(1);
    const callContext = (spy.mock.calls[0]?.[0] as AIProviderParseRequest).context;
    expect(callContext.timezone).toBe("Asia/Jakarta");
    expect(callContext.referenceDate).toBe(todayWib);

    expect(res.body.data.status).toBe("draft");
    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.items[0].startTime).toBeNull();
    expect(res.body.data.items[0].durationMinutes).toBe(60);

    // No task or occurrence created before confirmation!
    expect(await prisma.task.count({ where: { userId: userAId, title: "Belajar React" } })).toBe(0);

    // Cross-user isolation: User B cannot view, edit, confirm, or cancel User A's draft
    const draftId = res.body.data.id as string;
    const itemId = res.body.data.items[0].id as string;
    expect((await agentB.get(`/api/ai/interactions/${draftId}`)).status).toBe(404);
    expect(
      (await agentB.patch(`/api/ai/interactions/${draftId}/items/${itemId}`).send({ title: "X" }))
        .status
    ).toBe(404);
    expect((await agentB.post(`/api/ai/interactions/${draftId}/confirm`)).status).toBe(404);
    expect((await agentB.post(`/api/ai/interactions/${draftId}/cancel`)).status).toBe(404);

    // AT-07: Cancel creates zero active tasks/occurrences/templates/reminders
    const cancelRes = await agentA.post(`/api/ai/interactions/${draftId}/cancel`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.status).toBe("cancelled");
    expect(await prisma.task.count({ where: { userId: userAId, title: "Belajar React" } })).toBe(0);
  });

  it("AT-08: rejects invalid AI output after 1 repair attempt without creating tasks", async () => {
    const { provider, spy } = makeFakeProvider(async () => ({
      intent: "invalid_intent",
      activities: "not-an-array"
    }));
    setAIProvider(provider);

    const res = await agentA.post("/api/ai/parse-activity").send({
      text: "Tes output rusak"
    });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe("AI_OUTPUT_INVALID");
    expect(spy).toHaveBeenCalledTimes(2); // Initial + 1 repair attempt
    expect(res.body.error.details.rawInput).toBe("Tes output rusak");
  });

  it("handles provider timeout by returning 503 and keeping rawInput", async () => {
    const { provider } = makeFakeProvider(async () => {
      throw new AIProviderError("timeout", "Request timeout", true);
    });
    setAIProvider(provider);

    const res = await agentA.post("/api/ai/parse-activity").send({
      text: "Besok meeting penting"
    });
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe("AI_PROVIDER_UNAVAILABLE");
    expect(res.body.error.details.rawInput).toBe("Besok meeting penting");
  });

  it("does not ask clarification for optional fields with safe defaults", async () => {
    const { provider } = makeFakeProvider(async () => ({
      intent: "create_activities",
      activities: [{ title: "Olahraga ringan", duration_minutes: 30 }],
      clarification_required: true,
      clarification_questions: [
        { field: "priority", question: "Apa prioritasnya?", options: ["Normal", "Important"] }
      ]
    }));
    setAIProvider(provider);

    const res = await agentA.post("/api/ai/parse-activity").send({
      text: "Olahraga ringan 30 menit"
    });
    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe("draft");
    expect(res.body.data.clarificationQuestion).toBeNull();
  });

  it("enforces max 3 clarification rounds without calling provider on round 4 (DEC-04B)", async () => {
    const { provider, spy } = makeFakeProvider(async () => ({
      intent: "create_activities",
      activities: [],
      clarification_required: true,
      clarification_questions: [
        { field: "start_time", question: "Jam berapa dimulai?", options: ["08:00", "13:00"] }
      ]
    }));
    setAIProvider(provider);

    const parsed = await agentA.post("/api/ai/parse-activity").send({
      text: "Besok kuliah pagi"
    });
    expect(parsed.status).toBe(201);
    expect(parsed.body.data.status).toBe("needs_clarification");
    const id = parsed.body.data.id as string;

    // Rounds 1, 2, 3 succeed
    for (let r = 1; r <= 3; r += 1) {
      const c = await agentA.post(`/api/ai/interactions/${id}/clarify`).send({ answer: `jawab ${r}` });
      expect(c.status).toBe(200);
      expect(c.body.data.clarificationRounds).toBe(r);
    }

    const callsBeforeRound4 = spy.mock.calls.length;
    const round4 = await agentA.post(`/api/ai/interactions/${id}/clarify`).send({ answer: "jawab 4" });
    expect(round4.status).toBe(422);
    expect(round4.body.error.code).toBe("AI_CLARIFICATION_LIMIT_REACHED");
    expect(spy).toHaveBeenCalledTimes(callsBeforeRound4); // Provider NOT called!
  });

  it("AT-10 & AT-11: detects conflicts, rolls back entire batch on failure, and confirms idempotently", async () => {
    const targetDate = addDaysToDateOnly(getTodayInTimeZone("Asia/Jakarta"), 2);

    // Existing fixed activity 08:00–12:00
    const fixed = await agentA.post("/api/tasks").send({
      title: "Kuliah Tetap",
      priority: "critical",
      flexibility: "fixed",
      estimatedDurationMinutes: 240,
      schedule: { mode: "scheduled", date: targetDate, startTime: "08:00", endTime: "12:00" }
    });
    expect(fixed.status).toBe(201);

    const { provider } = makeFakeProvider(async () => ({
      intent: "create_activities",
      activities: [
        {
          title: "Tugas Aman",
          date: targetDate,
          start_time: "14:00",
          end_time: "15:00",
          duration_minutes: 60,
          priority: "normal",
          flexibility: "flexible"
        },
        {
          title: "Tugas Bentrok",
          date: targetDate,
          start_time: "10:00",
          end_time: "11:00",
          duration_minutes: 60,
          priority: "important",
          flexibility: "flexible"
        }
      ],
      clarification_required: false,
      clarification_questions: []
    }));
    setAIProvider(provider);

    const parseRes = await agentA.post("/api/ai/parse-activity").send({
      text: "Buat tugas aman jam 14 dan tugas bentrok jam 10"
    });
    expect(parseRes.status).toBe(201);
    expect(parseRes.body.data.hasConflicts).toBe(true);
    const draftId = parseRes.body.data.id as string;
    const conflictItem = parseRes.body.data.items.find(
      (i: { title: string }) => i.title === "Tugas Bentrok"
    );
    expect(conflictItem.conflicts[0].title).toBe("Kuliah Tetap");
    expect(conflictItem.conflicts[0].startTime).toBe("08:00");
    expect(conflictItem.conflicts[0].endTime).toBe("12:00");

    // Atomic rollback: confirming with conflict fails and creates ZERO tasks (not even "Tugas Aman"!)
    const failedConfirm = await agentA.post(`/api/ai/interactions/${draftId}/confirm`);
    expect(failedConfirm.status).toBe(409);
    expect(failedConfirm.body.error.code).toBe("SCHEDULE_CONFLICT");
    expect(await prisma.task.count({ where: { userId: userAId, title: "Tugas Aman" } })).toBe(0);
    expect(await prisma.task.count({ where: { userId: userAId, title: "Tugas Bentrok" } })).toBe(0);

    // Fix conflicting item via PATCH ("Simpan tanpa jadwal")
    const patchRes = await agentA
      .patch(`/api/ai/interactions/${draftId}/items/${conflictItem.id}`)
      .send({ startTime: null, endTime: null, scheduleRequested: false });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.hasConflicts).toBe(false);

    // Confirm succeeds atomically
    const confirm1 = await agentA.post(`/api/ai/interactions/${draftId}/confirm`);
    expect(confirm1.status).toBe(201);
    expect(confirm1.body.data.created.taskIds).toHaveLength(2);
    expect(confirm1.body.data.created.occurrenceIds).toHaveLength(1);

    // Confirming again is idempotent (no duplicates!)
    const confirm2 = await agentA.post(`/api/ai/interactions/${draftId}/confirm`);
    expect(confirm2.status).toBe(200);
    expect(confirm2.body.data.alreadyConfirmed).toBe(true);
    expect(await prisma.task.count({ where: { userId: userAId, title: "Tugas Aman" } })).toBe(1);
    expect(await prisma.task.count({ where: { userId: userAId, title: "Tugas Bentrok" } })).toBe(1);
  });

  it("rejects confirmation of expired drafts (>24h, DEC-04C)", async () => {
    const expired = await prisma.aIInteraction.create({
      data: {
        userId: userAId,
        rawInput: "Draft lama",
        requestDate: new Date("2026-12-28T00:00:00.000Z"),
        timezone: "Asia/Jakarta",
        status: "draft",
        expiresAt: new Date(Date.now() - 60_000),
        draftItems: {
          create: {
            title: "Aktivitas Kadaluwarsa",
            priority: "normal",
            flexibility: "flexible"
          }
        }
      }
    });

    const confirmRes = await agentA.post(`/api/ai/interactions/${expired.id}/confirm`);
    expect(confirmRes.status).toBe(410);
    expect(confirmRes.body.error.code).toBe("DRAFT_EXPIRED");
  });
});
