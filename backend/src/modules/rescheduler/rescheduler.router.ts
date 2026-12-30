import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { AppError, asyncHandler } from "../../shared/errors.js";
import { analyzeSchema, idSchema, triggerSchema } from "./rescheduler.schema.js";
import {
  analyzeReschedule,
  approveProposal,
  editProposal,
  getProposal,
  listProposals,
  rejectProposal,
  triggerReschedule
} from "./rescheduler.service.js";

export const reschedulerRouter = Router();
reschedulerRouter.use(requireAuth);
reschedulerRouter.get("/proposals", asyncHandler(async (req, res) => {
  res.json({ data: await listProposals(req.session.userId!), meta: null });
}));
reschedulerRouter.post("/analyze", asyncHandler(async (req, res) => {
  const parsed = analyzeSchema.safeParse(req.body);
  if (!parsed.success) throw new AppError(400, "VALIDATION_ERROR", "Data rescheduling tidak valid.", parsed.error.flatten());
  res.status(201).json({ data: await analyzeReschedule(req.session.userId!, parsed.data), meta: null });
}));
reschedulerRouter.post("/triggers/:id", asyncHandler(async (req, res) => {
  const parsedParams = idSchema.safeParse(req.params);
  const parsedBody = triggerSchema.safeParse(req.body);
  if (!parsedParams.success || !parsedBody.success) {
    throw new AppError(400, "VALIDATION_ERROR", "Pemicu rescheduling tidak valid.");
  }
  res.status(201).json({
    data: await triggerReschedule(req.session.userId!, parsedParams.data.id, parsedBody.data.reason),
    meta: null
  });
}));
reschedulerRouter.get("/proposals/:id", asyncHandler(async (req, res) => {
  const parsed = idSchema.safeParse(req.params);
  if (!parsed.success) throw new AppError(400, "VALIDATION_ERROR", "ID proposal tidak valid.");
  res.json({ data: await getProposal(req.session.userId!, parsed.data.id), meta: null });
}));
reschedulerRouter.post("/proposals/:id/edit", asyncHandler(async (req, res) => {
  const parsed = idSchema.safeParse(req.params);
  if (!parsed.success) throw new AppError(400, "VALIDATION_ERROR", "ID proposal tidak valid.");
  res.status(201).json({ data: await editProposal(req.session.userId!, parsed.data.id), meta: null });
}));
reschedulerRouter.post("/proposals/:id/approve", asyncHandler(async (req, res) => {
  const parsed = idSchema.safeParse(req.params);
  if (!parsed.success) throw new AppError(400, "VALIDATION_ERROR", "ID proposal tidak valid.");
  res.json({ data: await approveProposal(req.session.userId!, parsed.data.id), meta: null });
}));
reschedulerRouter.post("/proposals/:id/reject", asyncHandler(async (req, res) => {
  const parsed = idSchema.safeParse(req.params);
  if (!parsed.success) throw new AppError(400, "VALIDATION_ERROR", "ID proposal tidak valid.");
  res.json({ data: await rejectProposal(req.session.userId!, parsed.data.id), meta: null });
}));
