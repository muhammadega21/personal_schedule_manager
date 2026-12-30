import { Router } from "express";
import { Prisma } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";
import { requireAuth } from "../../middleware/auth.js";
import { AppError, asyncHandler } from "../../shared/errors.js";
import {
  createCategorySchema,
  updateCategorySchema,
  uuidParamSchema
} from "./categories.schema.js";

export const categoriesRouter = Router();

categoriesRouter.use(requireAuth);

categoriesRouter.get(
  "/",
  asyncHandler(async (request, response) => {
    const userId = request.session.userId!;
    const categories = await prisma.category.findMany({
      where: { userId },
      orderBy: { name: "asc" },
      include: {
        _count: {
          select: { tasks: true }
        }
      }
    });

    response.json({
      data: categories.map((category) => ({
        id: category.id,
        name: category.name,
        color: category.color,
        taskCount: category._count.tasks,
        createdAt: category.createdAt,
        updatedAt: category.updatedAt
      })),
      meta: null
    });
  })
);

categoriesRouter.post(
  "/",
  asyncHandler(async (request, response) => {
    const userId = request.session.userId!;
    const parsed = createCategorySchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(400, "VALIDATION_ERROR", "Data kategori tidak valid.", parsed.error.flatten());
    }

    try {
      const category = await prisma.category.create({
        data: {
          userId,
          name: parsed.data.name,
          color: parsed.data.color.toUpperCase()
        }
      });

      response.status(201).json({
        data: {
          id: category.id,
          name: category.name,
          color: category.color,
          taskCount: 0,
          createdAt: category.createdAt,
          updatedAt: category.updatedAt
        },
        meta: null
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new AppError(409, "CATEGORY_ALREADY_EXISTS", "Nama kategori sudah digunakan.");
      }
      throw error;
    }
  })
);

categoriesRouter.patch(
  "/:id",
  asyncHandler(async (request, response) => {
    const userId = request.session.userId!;
    const paramParsed = uuidParamSchema.safeParse(request.params);
    if (!paramParsed.success) {
      throw new AppError(400, "VALIDATION_ERROR", "ID kategori tidak valid.");
    }

    const parsed = updateCategorySchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(400, "VALIDATION_ERROR", "Data kategori tidak valid.", parsed.error.flatten());
    }

    const existing = await prisma.category.findFirst({
      where: { id: paramParsed.data.id, userId }
    });
    if (!existing) {
      throw new AppError(404, "NOT_FOUND", "Kategori tidak ditemukan.");
    }

    try {
      const updated = await prisma.category.update({
        where: { id: existing.id },
        data: {
          ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
          ...(parsed.data.color !== undefined ? { color: parsed.data.color.toUpperCase() } : {})
        },
        include: {
          _count: {
            select: { tasks: true }
          }
        }
      });

      response.json({
        data: {
          id: updated.id,
          name: updated.name,
          color: updated.color,
          taskCount: updated._count.tasks,
          createdAt: updated.createdAt,
          updatedAt: updated.updatedAt
        },
        meta: null
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new AppError(409, "CATEGORY_ALREADY_EXISTS", "Nama kategori sudah digunakan.");
      }
      throw error;
    }
  })
);

categoriesRouter.delete(
  "/:id",
  asyncHandler(async (request, response) => {
    const userId = request.session.userId!;
    const paramParsed = uuidParamSchema.safeParse(request.params);
    if (!paramParsed.success) {
      throw new AppError(400, "VALIDATION_ERROR", "ID kategori tidak valid.");
    }

    const existing = await prisma.category.findFirst({
      where: { id: paramParsed.data.id, userId },
      include: {
        _count: {
          select: { tasks: true }
        }
      }
    });
    if (!existing) {
      throw new AppError(404, "NOT_FOUND", "Kategori tidak ditemukan.");
    }

    if (existing._count.tasks > 0) {
      throw new AppError(
        409,
        "CATEGORY_IN_USE",
        "Kategori masih digunakan oleh aktivitas lain. Pindahkan atau kosongkan kategori terlebih dahulu.",
        { taskCount: existing._count.tasks }
      );
    }

    await prisma.category.delete({ where: { id: existing.id } });

    response.json({
      data: { deleted: true, id: existing.id },
      meta: null
    });
  })
);

