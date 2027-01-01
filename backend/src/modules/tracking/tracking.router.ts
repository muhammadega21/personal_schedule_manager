import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { AppError, asyncHandler } from "../../shared/errors.js";
import { transitionSchema } from "./tracking.schema.js";
import { transitionOccurrence } from "./tracking.service.js";
import { uuidParamSchema } from "../categories/categories.schema.js";

export const trackingRouter = Router();
trackingRouter.use(requireAuth);

trackingRouter.post(
  "/occurrences/:id/transitions",
  asyncHandler(async (request, response) => {
    const params = uuidParamSchema.safeParse(request.params);
    const parsed = transitionSchema.safeParse(request.body);
    if (!params.success || !parsed.success) {
      throw new AppError(400, "VALIDATION_ERROR", "Transisi aktivitas tidak valid.");
    }
    response.json({
      data: await transitionOccurrence(request.userId!, params.data.id, parsed.data),
      meta: null
    });
  })
);
