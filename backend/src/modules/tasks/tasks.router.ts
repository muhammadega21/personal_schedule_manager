import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { AppError, asyncHandler } from "../../shared/errors.js";
import { uuidParamSchema } from "../categories/categories.schema.js";
import {
  createTaskSchema,
  listTasksQuerySchema,
  updateTaskSchema
} from "./tasks.schema.js";
import {
  archiveTask,
  createTask,
  getTaskDetail,
  listTasks,
  restoreTask,
  updateTask
} from "./tasks.service.js";

export const tasksRouter = Router();

tasksRouter.use(requireAuth);

tasksRouter.get(
  "/",
  asyncHandler(async (request, response) => {
    const userId = request.session.userId!;
    const parsed = listTasksQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      throw new AppError(400, "VALIDATION_ERROR", "Parameter filter tidak valid.", parsed.error.flatten());
    }

    const tasks = await listTasks(userId, parsed.data);
    response.json({ data: tasks, meta: { total: tasks.length } });
  })
);

tasksRouter.post(
  "/",
  asyncHandler(async (request, response) => {
    const userId = request.session.userId!;
    const parsed = createTaskSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(400, "VALIDATION_ERROR", "Data aktivitas tidak valid.", parsed.error.flatten());
    }

    const created = await createTask(userId, parsed.data);
    response.status(201).json({ data: created, meta: null });
  })
);

tasksRouter.get(
  "/:id",
  asyncHandler(async (request, response) => {
    const userId = request.session.userId!;
    const paramParsed = uuidParamSchema.safeParse(request.params);
    if (!paramParsed.success) {
      throw new AppError(400, "VALIDATION_ERROR", "ID aktivitas tidak valid.");
    }

    const detail = await getTaskDetail(userId, paramParsed.data.id);
    response.json({ data: detail, meta: null });
  })
);

tasksRouter.patch(
  "/:id",
  asyncHandler(async (request, response) => {
    const userId = request.session.userId!;
    const paramParsed = uuidParamSchema.safeParse(request.params);
    if (!paramParsed.success) {
      throw new AppError(400, "VALIDATION_ERROR", "ID aktivitas tidak valid.");
    }

    const parsed = updateTaskSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(400, "VALIDATION_ERROR", "Data aktivitas tidak valid.", parsed.error.flatten());
    }

    const updated = await updateTask(userId, paramParsed.data.id, parsed.data);
    response.json({ data: updated, meta: null });
  })
);

tasksRouter.post(
  "/:id/archive",
  asyncHandler(async (request, response) => {
    const userId = request.session.userId!;
    const paramParsed = uuidParamSchema.safeParse(request.params);
    if (!paramParsed.success) {
      throw new AppError(400, "VALIDATION_ERROR", "ID aktivitas tidak valid.");
    }

    const archived = await archiveTask(userId, paramParsed.data.id);
    response.json({ data: archived, meta: null });
  })
);

tasksRouter.post(
  "/:id/restore",
  asyncHandler(async (request, response) => {
    const userId = request.session.userId!;
    const paramParsed = uuidParamSchema.safeParse(request.params);
    if (!paramParsed.success) {
      throw new AppError(400, "VALIDATION_ERROR", "ID aktivitas tidak valid.");
    }

    const restored = await restoreTask(userId, paramParsed.data.id);
    response.json({ data: restored, meta: null });
  })
);

