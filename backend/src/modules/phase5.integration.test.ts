import crypto from "node:crypto";
import request from "supertest";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import {
  AIProvider,
  AIProviderError,
  AIProviderParseRequest
} from "../integrations/ai/ai-provider.interface.js";
import { prisma } from "../lib/prisma.js";
import { createAuthenticatedAgent } from "../test/auth-helper.js";
import { addDaysToDateOnly, getTodayInTimeZone } from "../shared/time.js";
import { setAIProvider } from "./ai-activity/ai-activity.service.js";

const runTag = crypto.randomBytes(6).toString("hex");
const createdInteractionIds: string[] = [];
const createdTaskIds: string[] = [];
let userId = "";
let agent: ReturnType<typeof request.agent>;

function makeFakeProvider(
  impl: (req: AIProviderParseRequest) => Promise<unknown>
): { provider: AIProvider; spy: ReturnType<typeof vi.fn> } {
  const spy = vi.fn(impl);
  return {
    spy,
    provider: {
      name: "fake-openrouter",
      model: "fake-model-1",
      parseActivity: async (req) => ({
        provider: "fake-openrouter",
        model: "fake-model-1",
        rawText: "",
        parsedJson: await spy(req)
      })
    }
  };
}

beforeAll(async () => {
  const auth = await createAuthenticatedAgent();
  agent = auth.agent;
  userId = auth.userId;
});

afterEach(() => {
  setAIProvider(null);
});

afterAll(async () => {
  setAIProvider(null);
  if (createdInteractionIds.length > 0) {
    await prisma.aIInteraction.deleteMany({ where: { id: { in: createdInteractionIds } } });
  }
  if (createdTaskIds.length > 0) {
    await prisma.task.deleteMany({ where: { id: { in: createdTaskIds } } });
  }
  await prisma.task.deleteMany({
    where: { userId, title: { contains: runTag } }
  });
  await prisma.$disconnect();
});

describe("Phase 5 integration: AI Activity Input", () => {
  it("uses server reference date & account timezone (ignores arbitrary client timezone) and AT-09 null start_time", async () => {
    const todayWib = getTodayInTimeZone("Asia/Jakarta");
    const tomorrowWib = addDaysToDateOnly(todayWib, 1);
    const title = `Belajar React ${runTag}`;

    const { provider, spy } = makeFakeProvider(async () => ({
      intent: "create_activities",
      activities: [
        {
          title,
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

    const res = await agent.post("/api/ai/parse-activity").send({
      text: "Besok belajar React selama 1 jam",
      timezone: "America/New_York"
    });

    expect(res.status).toBe(201);
    const draftId = res.body.data.id as string;
    createdInteractionIds.push(draftId);

    expect(spy).toHaveBeenCalledTimes(1);
    const callContext = (spy.mock.calls[0]?.[0] as AIProviderParseRequest).context;
    expect(callContext.timezone).toBe("Asia/Jakarta");
    expect(callContext.referenceDate).toBe(todayWib);

    expect(res.body.data.status).toBe("draft");
    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.items[0].startTime).toBeNull();
    expect(res.body.data.items[0].durationMinutes).toBe(60);

    // No task created before confirmation
    expect(await prisma.task.count({ where: { userId, title } })).toBe(0);

    // AT-07: Cancel creates zero active tasks/occurrences/templates/reminders
    const cancelRes = await agent.post(`/api/ai/interactions/${draftId}/cancel`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.status).toBe("cancelled");
    expect(await prisma.task.count({ where: { userId, title } })).toBe(0);
  });

  it("AT-08: rejects invalid AI output after 1 repair attempt without creating tasks", async () => {
    const { provider, spy } = makeFakeProvider(async () => ({
      intent: "invalid_intent",
      activities: "not-an-array"
    }));
    setAIProvider(provider);

    const res = await agent.post("/api/ai/parse-activity").send({
      text: `Tes output rusak ${runTag}`
    });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe("AI_OUTPUT_INVALID");
    expect(spy).toHaveBeenCalledTimes(2);
    expect(res.body.error.details.rawInput).toBe(`Tes output rusak ${runTag}`);
    if (res.body.error.details.interactionId) {
      createdInteractionIds.push(res.body.error.details.interactionId);
    }
  });

  it("handles provider timeout by returning 503 and keeping rawInput", async () => {
    const { provider } = makeFakeProvider(async () => {
      throw new AIProviderError("timeout", "Request timeout", true);
    });
    setAIProvider(provider);

    const res = await agent.post("/api/ai/parse-activity").send({
      text: `Besok meeting penting ${runTag}`
    });
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe("AI_PROVIDER_UNAVAILABLE");
    expect(res.body.error.details.rawInput).toBe(`Besok meeting penting ${runTag}`);
    if (res.body.error.details.interactionId) {
      createdInteractionIds.push(res.body.error.details.interactionId);
    }
  });

  it("does not ask clarification for optional fields with safe defaults", async () => {
    const { provider } = makeFakeProvider(async () => ({
      intent: "create_activities",
      activities: [{ title: `Olahraga ringan ${runTag}`, duration_minutes: 30 }],
      clarification_required: true,
      clarification_questions: [
        { field: "priority", question: "Apa prioritasnya?", options: ["Normal", "Important"] }
      ]
    }));
    setAIProvider(provider);

    const res = await agent.post("/api/ai/parse-activity").send({
      text: "Olahraga ringan 30 menit"
    });
    expect(res.status).toBe(201);
    createdInteractionIds.push(res.body.data.id);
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

    const parsed = await agent.post("/api/ai/parse-activity").send({
      text: "Besok kuliah pagi"
    });
    expect(parsed.status).toBe(201);
    const id = parsed.body.data.id as string;
    createdInteractionIds.push(id);

    for (let r = 1; r <= 3; r += 1) {
      const c = await agent.post(`/api/ai/interactions/${id}/clarify`).send({ answer: `jawab ${r}` });
      expect(c.status).toBe(200);
      expect(c.body.data.clarificationRounds).toBe(r);
    }

    const callsBeforeRound4 = spy.mock.calls.length;
    const round4 = await agent.post(`/api/ai/interactions/${id}/clarify`).send({ answer: "jawab 4" });
    expect(round4.status).toBe(422);
    expect(round4.body.error.code).toBe("AI_CLARIFICATION_LIMIT_REACHED");
    expect(spy).toHaveBeenCalledTimes(callsBeforeRound4);
  });

  it("AT-10 & AT-11: detects conflicts, rolls back entire batch on failure, and confirms idempotently", async () => {
    const targetDate = "2099-02-10";
    const fixedTitle = `Kuliah Tetap ${runTag}`;
    const safeTitle = `Tugas Aman ${runTag}`;
    const conflictTitle = `Tugas Bentrok ${runTag}`;

    const fixed = await agent.post("/api/tasks").send({
      title: fixedTitle,
      priority: "critical",
      flexibility: "fixed",
      estimatedDurationMinutes: 240,
      schedule: { mode: "scheduled", date: targetDate, startTime: "08:00", endTime: "12:00" }
    });
    expect(fixed.status).toBe(201);
    createdTaskIds.push(fixed.body.data.id);

    const { provider } = makeFakeProvider(async () => ({
      intent: "create_activities",
      activities: [
        {
          title: safeTitle,
          date: targetDate,
          start_time: "14:00",
          end_time: "15:00",
          duration_minutes: 60,
          priority: "normal",
          flexibility: "flexible"
        },
        {
          title: conflictTitle,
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

    const parseRes = await agent.post("/api/ai/parse-activity").send({
      text: "Buat tugas aman jam 14 dan tugas bentrok jam 10"
    });
    expect(parseRes.status).toBe(201);
    const draftId = parseRes.body.data.id as string;
    createdInteractionIds.push(draftId);
    expect(parseRes.body.data.hasConflicts).toBe(true);

    const conflictItem = parseRes.body.data.items.find(
      (i: { title: string }) => i.title === conflictTitle
    );
    expect(conflictItem.conflicts[0].title).toBe(fixedTitle);
    expect(conflictItem.conflicts[0].startTime).toBe("08:00");
    expect(conflictItem.conflicts[0].endTime).toBe("12:00");

    // Atomic rollback: confirming with conflict fails and creates ZERO tasks
    const failedConfirm = await agent.post(`/api/ai/interactions/${draftId}/confirm`);
    expect(failedConfirm.status).toBe(409);
    expect(failedConfirm.body.error.code).toBe("SCHEDULE_CONFLICT");
    expect(await prisma.task.count({ where: { userId, title: safeTitle } })).toBe(0);
    expect(await prisma.task.count({ where: { userId, title: conflictTitle } })).toBe(0);

    // Fix conflicting item via PATCH ("Simpan tanpa jadwal")
    const patchRes = await agent
      .patch(`/api/ai/interactions/${draftId}/items/${conflictItem.id}`)
      .send({ startTime: null, endTime: null, scheduleRequested: false });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.hasConflicts).toBe(false);

    // Confirm succeeds atomically
    const confirm1 = await agent.post(`/api/ai/interactions/${draftId}/confirm`);
    expect(confirm1.status).toBe(201);
    expect(confirm1.body.data.created.taskIds).toHaveLength(2);
    expect(confirm1.body.data.created.occurrenceIds).toHaveLength(1);
    createdTaskIds.push(...confirm1.body.data.created.taskIds);

    // Confirming again is idempotent
    const confirm2 = await agent.post(`/api/ai/interactions/${draftId}/confirm`);
    expect(confirm2.status).toBe(200);
    expect(confirm2.body.data.alreadyConfirmed).toBe(true);
    expect(await prisma.task.count({ where: { userId, title: safeTitle } })).toBe(1);
    expect(await prisma.task.count({ where: { userId, title: conflictTitle } })).toBe(1);
  });

  it("rejects confirmation of expired drafts (>24h, DEC-04C)", async () => {
    const expired = await prisma.aIInteraction.create({
      data: {
        userId,
        rawInput: `Draft lama ${runTag}`,
        requestDate: new Date("2026-12-28T00:00:00.000Z"),
        timezone: "Asia/Jakarta",
        status: "draft",
        expiresAt: new Date(Date.now() - 60_000),
        draftItems: {
          create: {
            title: `Aktivitas Kadaluwarsa ${runTag}`,
            priority: "normal",
            flexibility: "flexible"
          }
        }
      }
    });
    createdInteractionIds.push(expired.id);

    const confirmRes = await agent.post(`/api/ai/interactions/${expired.id}/confirm`);
    expect(confirmRes.status).toBe(410);
    expect(confirmRes.body.error.code).toBe("DRAFT_EXPIRED");
  });
});
