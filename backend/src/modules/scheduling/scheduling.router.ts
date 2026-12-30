import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { AppError, asyncHandler } from "../../shared/errors.js";
import { uuidParamSchema } from "../categories/categories.schema.js";
import {
  availabilityRequestSchema,
  conflictsRequestSchema,
  createOccurrenceSchema,
  dailyScheduleQuerySchema,
  updateOccurrenceTimeSchema,
  weeklyScheduleQuerySchema
} from "./scheduling.schema.js";
import {
  checkAvailability,
  checkConflicts,
  createOneTimeOccurrence,
  getDailySchedule,
  getWeeklySchedule,
  updateOccurrenceTime
} from "./scheduling.service.js";

export const schedulesRouter = Router();
export const schedulingRouter = Router();

schedulesRouter.use(requireAuth);
schedulingRouter.use(requireAuth);

schedulesRouter.get(
  "/daily",
  asyncHandler(async (request, response) => {
    const userId = request.session.userId!;
    const parsed = dailyScheduleQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      throw new AppError(400, "VALIDATION_ERROR", "Parameter tanggal tidak valid.", parsed.error.flatten());
    }

    const result = await getDailySchedule(userId, parsed.data.date);
    response.json({ data: result, meta: null });
  })
);

schedulesRouter.get(
  "/weekly",
  asyncHandler(async (request, response) => {
    const userId = request.session.userId!;
    const parsed = weeklyScheduleQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      throw new AppError(400, "VALIDATION_ERROR", "Parameter minggu tidak valid.", parsed.error.flatten());
    }

    const weekStart = parsed.data.weekStart ?? parsed.data.week_start;
    const result = await getWeeklySchedule(userId, weekStart);
    response.json({ data: result, meta: null });
  })
);

schedulesRouter.post(
  "/occurrences",
  asyncHandler(async (request, response) => {
    const userId = request.session.userId!;
    const parsed = createOccurrenceSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(400, "VALIDATION_ERROR", "Data jadwal tidak valid.", parsed.error.flatten());
    }

    const created = await createOneTimeOccurrence(userId, parsed.data);
    response.status(201).json({ data: created, meta: null });
  })
);

schedulesRouter.patch(
  "/occurrences/:id",
  asyncHandler(async (request, response) => {
    const userId = request.session.userId!;
    const paramParsed = uuidParamSchema.safeParse(request.params);
    if (!paramParsed.success) {
      throw new AppError(400, "VALIDATION_ERROR", "ID jadwal tidak valid.");
    }

    const parsed = updateOccurrenceTimeSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(400, "VALIDATION_ERROR", "Data waktu tidak valid.", parsed.error.flatten());
    }

    const updated = await updateOccurrenceTime(userId, paramParsed.data.id, parsed.data);
    response.json({ data: updated, meta: null });
  })
);

schedulingRouter.post(
  "/availability",
  asyncHandler(async (request, response) => {
    const userId = request.session.userId!;
    const parsed = availabilityRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "Parameter pencarian slot tidak valid.",
        parsed.error.flatten()
      );
    }

    const result = await checkAvailability(userId, parsed.data);
    response.json({ data: result, meta: null });
  })
);

schedulingRouter.post(
  "/conflicts",
  asyncHandler(async (request, response) => {
    const userId = request.session.userId!;
    const parsed = conflictsRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "Parameter pemeriksaan konflik tidak valid.",
        parsed.error.flatten()
      );
    }

    const result = await checkConflicts(userId, parsed.data);
    response.json({ data: result, meta: null });
  })
);

