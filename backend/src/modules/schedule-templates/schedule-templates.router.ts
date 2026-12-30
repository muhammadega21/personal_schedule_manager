import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { AppError, asyncHandler } from "../../shared/errors.js";
import { uuidParamSchema } from "../categories/categories.schema.js";
import {
  createTemplateSchema,
  generateOccurrencesSchema,
  listTemplatesQuerySchema,
  updateTemplateSchema
} from "./schedule-templates.schema.js";
import {
  archiveTemplate,
  createTemplate,
  getTemplateDetail,
  listTemplates,
  pauseTemplate,
  resumeTemplate,
  triggerTemplateGeneration,
  updateTemplate
} from "./schedule-templates.service.js";

export const scheduleTemplatesRouter = Router();

scheduleTemplatesRouter.use(requireAuth);

scheduleTemplatesRouter.get(
  "/",
  asyncHandler(async (request, response) => {
    const userId = request.session.userId!;
    const parsed = listTemplatesQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      throw new AppError(400, "VALIDATION_ERROR", "Parameter filter tidak valid.", parsed.error.flatten());
    }

    const templates = await listTemplates(userId, parsed.data);
    response.json({ data: templates, meta: { total: templates.length } });
  })
);

scheduleTemplatesRouter.post(
  "/",
  asyncHandler(async (request, response) => {
    const userId = request.session.userId!;
    const parsed = createTemplateSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(400, "VALIDATION_ERROR", "Data template jadwal tidak valid.", parsed.error.flatten());
    }

    const result = await createTemplate(userId, parsed.data);
    response.status(201).json({
      data: result.template,
      meta: { generatedCount: result.generatedCount }
    });
  })
);

scheduleTemplatesRouter.get(
  "/:id",
  asyncHandler(async (request, response) => {
    const userId = request.session.userId!;
    const paramParsed = uuidParamSchema.safeParse(request.params);
    if (!paramParsed.success) {
      throw new AppError(400, "VALIDATION_ERROR", "ID template tidak valid.");
    }

    const detail = await getTemplateDetail(userId, paramParsed.data.id);
    response.json({ data: detail, meta: null });
  })
);

scheduleTemplatesRouter.patch(
  "/:id",
  asyncHandler(async (request, response) => {
    const userId = request.session.userId!;
    const paramParsed = uuidParamSchema.safeParse(request.params);
    if (!paramParsed.success) {
      throw new AppError(400, "VALIDATION_ERROR", "ID template tidak valid.");
    }

    const parsed = updateTemplateSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(400, "VALIDATION_ERROR", "Data template jadwal tidak valid.", parsed.error.flatten());
    }

    const result = await updateTemplate(userId, paramParsed.data.id, parsed.data);
    response.json({
      data: result.template,
      meta: result.sync
    });
  })
);

scheduleTemplatesRouter.post(
  "/:id/pause",
  asyncHandler(async (request, response) => {
    const userId = request.session.userId!;
    const paramParsed = uuidParamSchema.safeParse(request.params);
    if (!paramParsed.success) {
      throw new AppError(400, "VALIDATION_ERROR", "ID template tidak valid.");
    }

    const detail = await pauseTemplate(userId, paramParsed.data.id);
    response.json({ data: detail, meta: null });
  })
);

scheduleTemplatesRouter.post(
  "/:id/resume",
  asyncHandler(async (request, response) => {
    const userId = request.session.userId!;
    const paramParsed = uuidParamSchema.safeParse(request.params);
    if (!paramParsed.success) {
      throw new AppError(400, "VALIDATION_ERROR", "ID template tidak valid.");
    }

    const result = await resumeTemplate(userId, paramParsed.data.id);
    response.json({
      data: result.template,
      meta: { generatedCount: result.generatedCount }
    });
  })
);

scheduleTemplatesRouter.post(
  "/:id/archive",
  asyncHandler(async (request, response) => {
    const userId = request.session.userId!;
    const paramParsed = uuidParamSchema.safeParse(request.params);
    if (!paramParsed.success) {
      throw new AppError(400, "VALIDATION_ERROR", "ID template tidak valid.");
    }

    const detail = await archiveTemplate(userId, paramParsed.data.id);
    response.json({ data: detail, meta: null });
  })
);

scheduleTemplatesRouter.post(
  "/:id/generate",
  asyncHandler(async (request, response) => {
    const userId = request.session.userId!;
    const paramParsed = uuidParamSchema.safeParse(request.params);
    if (!paramParsed.success) {
      throw new AppError(400, "VALIDATION_ERROR", "ID template tidak valid.");
    }

    const parsed = generateOccurrencesSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      throw new AppError(400, "VALIDATION_ERROR", "Parameter generate tidak valid.", parsed.error.flatten());
    }

    const result = await triggerTemplateGeneration(userId, paramParsed.data.id, parsed.data);
    response.json({ data: result, meta: null });
  })
);

