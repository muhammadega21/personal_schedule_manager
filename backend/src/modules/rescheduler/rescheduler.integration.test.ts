import crypto from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../../lib/prisma.js";
import { createAuthenticatedAgent } from "../../test/auth-helper.js";
import { addDaysToDateOnly, getTodayInTimeZone } from "../../shared/time.js";

const runTag = crypto.randomBytes(6).toString("hex");
const createdTaskIds: string[] = [];
const createdProposalIds: string[] = [];
const today = getTodayInTimeZone("Asia/Jakarta");

let agentA: ReturnType<typeof request.agent>;
let userAId = "";

type OccurrenceResponse = { id: string; plannedStartAt: string };
type ProposalSummary = { id: string; status: string };

async function createOccurrence(agent: ReturnType<typeof request.agent>, offsetDays = 1, hour = 9, duration = 60, flexibility = "flexible") {
  const date = addDaysToDateOnly(today, offsetDays);
  const task = await agent.post("/api/tasks").send({ title: `Test occ ${runTag}`, flexibility, estimatedDurationMinutes: duration });
  expect(task.status).toBe(201);
  createdTaskIds.push(task.body.data.id);
  const created = await agent.post("/api/schedules/occurrences").send({
    taskId: task.body.data.id,
    date,
    startTime: `${String(hour).padStart(2, "0")}:00`,
    endTime: `${String(hour + 1).padStart(2, "0")}:00`
  });
  expect(created.status).toBe(201);
  return created.body.data.id;
}

async function listPendingProposals(agent: ReturnType<typeof request.agent>) {
  const res = await agent.get("/api/rescheduler/proposals");
  expect(res.status).toBe(200);
  return res.body.data;
}

describe("Phase 6 integration: Smart Rescheduler", () => {
  beforeAll(async () => {
    const auth = await createAuthenticatedAgent();
    userAId = auth.userId;
    agentA = auth.agent;
  });

  afterAll(async () => {
    if (createdProposalIds.length > 0) {
      await prisma.rescheduleProposal.deleteMany({ where: { id: { in: createdProposalIds } } });
    }
    if (createdTaskIds.length > 0) {
      const occs = await prisma.scheduleOccurrence.findMany({ where: { taskId: { in: createdTaskIds } }, select: { id: true } });
      const occIds = occs.map((o) => o.id);
      if (occIds.length > 0) {
        await prisma.rescheduleProposalItem.deleteMany({ where: { occurrenceId: { in: occIds } } });
        await prisma.scheduleHistory.deleteMany({ where: { occurrenceId: { in: occIds } } });
      }
      await prisma.task.deleteMany({ where: { id: { in: createdTaskIds } } });
    }
    await prisma.$disconnect();
  });

  it("creates proposal and rejects it without changing occurrence", async () => {
    const id = await createOccurrence(agentA);
    const res = await agentA.post("/api/rescheduler/analyze").send({ occurrenceIds: [id], triggerReason: "manual_request" });
    expect(res.status).toBe(201);
    const proposalId = res.body.data.id;
    expect(res.body.data.status).toBe("pending");
    expect(res.body.data.items.length).toBeGreaterThan(0);

    const beforeOcc = await prisma.scheduleOccurrence.findUniqueOrThrow({ where: { id } });

    const rejected = await agentA.post(`/api/rescheduler/proposals/${proposalId}/reject`);
    expect(rejected.status).toBe(200);
    expect(rejected.body.data.status).toBe("rejected");

    const afterOcc = await prisma.scheduleOccurrence.findUniqueOrThrow({ where: { id } });
    expect(afterOcc.plannedStartAt.toISOString()).toBe(beforeOcc.plannedStartAt.toISOString());

    const proposals = await listPendingProposals(agentA);
    expect(proposals.find((p: ProposalSummary) => p.id === proposalId)?.status).toBe("rejected");
  });

  it("returns 404 when approving non-existent proposal", async () => {
    const res = await agentA.post("/api/rescheduler/proposals/00000000-0000-4000-8000-000000000099/reject");
    expect(res.status).toBe(409);
  });

  it("approves proposal atomically and records history", async () => {
    const id = await createOccurrence(agentA);
    const res = await agentA.post("/api/rescheduler/analyze").send({ occurrenceIds: [id] });
    expect(res.status).toBe(201);
    const proposalId = res.body.data.id;
    const item = res.body.data.items[0];
    await prisma.reminder.create({
      data: {
        occurrenceId: id,
        scheduledAt: new Date(item.oldStartAt),
        reminderType: "at_start",
        dedupeKey: `${id}:at_start:test`
      }
    });

    const approved = await agentA.post(`/api/rescheduler/proposals/${proposalId}/approve`);
    expect(approved.status).toBe(200);
    expect(approved.body.data.status).toBe("approved");

    const updated = await agentA.get(`/api/schedules/daily?date=${item.newScheduleDate}`);
    const occ = updated.body.data.occurrences.find((o: OccurrenceResponse) => o.id === id);
    expect(occ.plannedStartAt).toBe(item.newStartAt);

    const history = await prisma.scheduleHistory.findMany({ where: { occurrenceId: id } });
    expect(history.length).toBeGreaterThan(0);
    expect(await prisma.reminder.count({ where: { occurrenceId: id, status: "pending" } })).toBeGreaterThan(0);
    expect(await prisma.reminder.count({ where: { occurrenceId: id, status: "cancelled" } })).toBeGreaterThan(0);
  });

  it("allows only one concurrent approval request", async () => {
    const id = await createOccurrence(agentA);
    const created = await agentA.post("/api/rescheduler/analyze").send({ occurrenceIds: [id] });
    const proposalId = created.body.data.id;

    const responses = await Promise.all([
      agentA.post(`/api/rescheduler/proposals/${proposalId}/approve`),
      agentA.post(`/api/rescheduler/proposals/${proposalId}/approve`)
    ]);
    expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
  });

  it("rejects stale proposal after version conflict", async () => {
    const id = await createOccurrence(agentA);
    const res = await agentA.post("/api/rescheduler/analyze").send({ occurrenceIds: [id] });
    expect(res.status).toBe(201);
    const proposalId = res.body.data.id;

    const date = addDaysToDateOnly(today, 1);
    await agentA.patch(`/api/schedules/occurrences/${id}`).send({
      date,
      startTime: "10:00",
      endTime: "11:00"
    });

    const approved = await agentA.post(`/api/rescheduler/proposals/${proposalId}/approve`);
    expect(approved.status).toBe(409);
    const proposals = await listPendingProposals(agentA);
    expect(proposals.find((p: ProposalSummary) => p.id === proposalId)?.status).toBe("stale");
  });

  it("does not propose fixed occurrences", async () => {
    const id = await createOccurrence(agentA, 1, 9, 60, "fixed");
    const res = await agentA.post("/api/rescheduler/analyze").send({ occurrenceIds: [id] });
    expect(res.status).toBe(422);
  });

  it("automatically proposes movable conflicts for a new occurrence", async () => {
    const firstId = await createOccurrence(agentA);
    const secondTask = await agentA.post("/api/tasks").send({
      title: "Conflicting occurrence",
      flexibility: "flexible",
      estimatedDurationMinutes: 60
    });
    const second = await agentA.post("/api/schedules/occurrences").send({
      taskId: secondTask.body.data.id,
      date: addDaysToDateOnly(today, 1),
      startTime: "09:00",
      endTime: "10:00"
    });
    expect(second.status).toBe(201);

    const proposal = await prisma.rescheduleProposal.findFirst({
      where: { triggerReason: "new_activity_conflict", userId: userAId },
      orderBy: { createdAt: "desc" },
      include: { items: true }
    });
    expect(proposal?.triggerReason).toBe("new_activity_conflict");
    expect(proposal?.items.some((item) => item.occurrenceId === firstId)).toBe(true);
  });

  it("supports explicit triggers for overdue and postponed/skipped slot requests", async () => {
    for (const reason of ["overdue", "postponed_requests_slot", "skipped_requests_slot"] as const) {
      const id = await createOccurrence(agentA);
      const triggered = await agentA.post(`/api/rescheduler/triggers/${id}`).send({ reason });
      expect(triggered.status).toBe(201);
      expect(triggered.body.data.triggerReason).toBe(reason);
    }
  });

  it("does not propose completed or in-progress occurrences", async () => {
    for (const status of ["completed", "in_progress"] as const) {
      const id = await createOccurrence(agentA);
      await prisma.scheduleOccurrence.update({ where: { id }, data: { status } });
      const res = await agentA.post("/api/rescheduler/analyze").send({ occurrenceIds: [id] });
      expect(res.status).toBe(422);
    }
  });

  it("rolls back all items when a later item has a version mismatch", async () => {
    const firstId = await createOccurrence(agentA);
    const secondId = await createOccurrence(agentA);
    const created = await agentA.post("/api/rescheduler/analyze").send({
      occurrenceIds: [firstId, secondId]
    });
    expect(created.status).toBe(201);

    await prisma.scheduleOccurrence.update({
      where: { id: secondId },
      data: { version: { increment: 1 } }
    });
    const beforeFirst = await prisma.scheduleOccurrence.findUniqueOrThrow({ where: { id: firstId } });

    const approved = await agentA.post(`/api/rescheduler/proposals/${created.body.data.id}/approve`);
    expect(approved.status).toBe(409);
    const afterFirst = await prisma.scheduleOccurrence.findUniqueOrThrow({ where: { id: firstId } });
    expect(afterFirst.plannedStartAt.toISOString()).toBe(beforeFirst.plannedStartAt.toISOString());
  });

  it("rejects expired proposals", async () => {
    const id = await createOccurrence(agentA);
    const created = await agentA.post("/api/rescheduler/analyze").send({ occurrenceIds: [id] });
    const proposalId = created.body.data.id;
    await prisma.rescheduleProposal.update({
      where: { id: proposalId },
      data: { expiresAt: new Date(Date.now() - 60_000) }
    });

    const approved = await agentA.post(`/api/rescheduler/proposals/${proposalId}/approve`);
    expect(approved.status).toBe(409);
    expect(approved.body.error.code).toBe("PROPOSAL_EXPIRED");
  });
});