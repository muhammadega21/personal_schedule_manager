import { Router } from "express";
import rateLimit from "express-rate-limit";
import { env } from "../../config/env.js";
import { requireAuth } from "../../middleware/auth.js";
import { AppError, asyncHandler } from "../../shared/errors.js";
import { uuidParamSchema } from "../categories/categories.schema.js";
import {
  clarifyRequestSchema,
  itemParamSchema,
  parseActivityRequestSchema,
  updateDraftItemSchema
} from "./ai-activity.schema.js";
import {
  cancelInteraction,
  clarifyInteraction,
  confirmInteraction,
  deleteDraftItem,
  getInteraction,
  parseActivity,
  updateDraftItem
} from "./ai-activity.service.js";

export const aiActivityRouter = Router();

aiActivityRouter.use(requireAuth);

const aiRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: env.AI_RATE_LIMIT_PER_HOUR,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  keyGenerator: (request) => request.session.userId ?? request.ip ?? "anonymous",
  skip: () => env.NODE_ENV === "test",
  message: {
    success: false,
    error: {
      code: "TOO_MANY_REQUESTS",
      message: "Batas permintaan AI per jam telah tercapai. Coba lagi nanti atau gunakan input manual.",
      details: []
    }
  }
});

aiActivityRouter.post(
  "/parse-activity",
  aiRateLimiter,
  asyncHandler(async (request, response) => {
    const userId = request.session.userId!;
    const parsed = parseActivityRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "Deskripsi aktivitas tidak valid.",
        parsed.error.flatten()
      );
    }

    const result = await parseActivity(userId, parsed.data);
    response.status(201).json({ data: result, meta: null });
  })
);

aiActivityRouter.get(
  "/interactions/:id",
  asyncHandler(async (request, response) => {
    const userId = request.session.userId!;
    const paramParsed = uuidParamSchema.safeParse(request.params);
    if (!paramParsed.success) {
      throw new AppError(400, "VALIDATION_ERROR", "ID interaksi tidak valid.");
    }

    const result = await getInteraction(userId, paramParsed.data.id);
    response.json({ data: result, meta: null });
  })
);

aiActivityRouter.post(
  "/interactions/:id/clarify",
  aiRateLimiter,
  asyncHandler(async (request, response) => {
    const userId = request.session.userId!;
    const paramParsed = uuidParamSchema.safeParse(request.params);
    if (!paramParsed.success) {
      throw new AppError(400, "VALIDATION_ERROR", "ID interaksi tidak valid.");
    }

    const parsed = clarifyRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "Jawaban klarifikasi tidak valid.",
        parsed.error.flatten()
      );
    }

    const result = await clarifyInteraction(userId, paramParsed.data.id, parsed.data.answer);
    response.json({ data: result, meta: null });
  })
);

aiActivityRouter.patch(
  "/interactions/:id/items/:itemId",
  asyncHandler(async (request, response) => {
    const userId = request.session.userId!;
    const paramParsed = itemParamSchema.safeParse(request.params);
    if (!paramParsed.success) {
      throw new AppError(400, "VALIDATION_ERROR", "Parameter ID tidak valid.");
    }

    const parsed = updateDraftItemSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "Data perubahan draft tidak valid.",
        parsed.error.flatten()
      );
    }

    const result = await updateDraftItem(
      userId,
      paramParsed.data.id,
      paramParsed.data.itemId,
      parsed.data
    );
    response.json({ data: result, meta: null });
  })
);

aiActivityRouter.delete(
  "/interactions/:id/items/:itemId",
  asyncHandler(async (request, response) => {
    const userId = request.session.userId!;
    const paramParsed = itemParamSchema.safeParse(request.params);
    if (!paramParsed.success) {
      throw new AppError(400, "VALIDATION_ERROR", "Parameter ID tidak valid.");
    }

    const result = await deleteDraftItem(userId, paramParsed.data.id, paramParsed.data.itemId);
    response.json({ data: result, meta: null });
  })
);

aiActivityRouter.post(
  "/interactions/:id/confirm",
  asyncHandler(async (request, response) => {
    const userId = request.session.userId!;
    const paramParsed = uuidParamSchema.safeParse(request.params);
    if (!paramParsed.success) {
      throw new AppError(400, "VALIDATION_ERROR", "ID interaksi tidak valid.");
    }

    const result = await confirmInteraction(userId, paramParsed.data.id);
    response.status(result.alreadyConfirmed ? 200 : 201).json({
      data: result,
      meta: { alreadyConfirmed: result.alreadyConfirmed }
    });
  })
);

aiActivityRouter.post(
  "/interactions/:id/cancel",
  asyncHandler(async (request, response) => {
    const userId = request.session.userId!;
    const paramParsed = uuidParamSchema.safeParse(request.params);
    if (!paramParsed.success) {
      throw new AppError(400, "VALIDATION_ERROR", "ID interaksi tidak valid.");
    }

    const result = await cancelInteraction(userId, paramParsed.data.id);
    response.json({ data: result, meta: null });
  })
);
