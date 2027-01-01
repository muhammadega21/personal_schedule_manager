import argon2 from "argon2";
import { Prisma } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../lib/prisma.js";
import { requireAdmin, requireAuth } from "../../middleware/auth.js";
import { AppError, asyncHandler } from "../../shared/errors.js";

const DEFAULT_CATEGORIES = [
  { name: "Akademik", color: "#3E776B" },
  { name: "Learning", color: "#68746F" },
  { name: "Personal", color: "#7C463A" }
] as const;

const passwordSchema = z
  .string()
  .min(12, "Password minimal 12 karakter")
  .max(128, "Password maksimal 128 karakter");

const createUserSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter").max(120),
  email: z.string().email("Email tidak valid").trim().toLowerCase().max(255),
  password: passwordSchema,
  role: z.enum(["admin", "user"]).default("user"),
  status: z.enum(["active", "inactive"]).default("active")
});

const updateUserSchema = z
  .object({
    name: z.string().trim().min(2, "Nama minimal 2 karakter").max(120).optional(),
    email: z.string().email("Email tidak valid").trim().toLowerCase().max(255).optional(),
    role: z.enum(["admin", "user"]).optional(),
    status: z.enum(["active", "inactive"]).optional()
  })
  .refine((value) => Object.keys(value).length > 0, "Minimal satu field harus diubah.");

const resetPasswordSchema = z.object({ password: passwordSchema });

export const adminUsersRouter = Router();

adminUsersRouter.use(requireAuth, requireAdmin);

adminUsersRouter.get(
  "/",
  asyncHandler(async (request, response) => {
    const search = typeof request.query.search === "string" ? request.query.search.trim() : "";
    const users = await prisma.user.findMany({
      where: search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" } },
              { email: { contains: search, mode: "insensitive" } }
            ]
          }
        : undefined,
      orderBy: [{ createdAt: "desc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        status: true,
        createdAt: true,
        updatedAt: true
      }
    });

    response.json({ data: users, meta: { total: users.length } });
  })
);

adminUsersRouter.post(
  "/",
  asyncHandler(async (request, response) => {
    const parsed = createUserSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(400, "VALIDATION_ERROR", "Data user tidak valid.", parsed.error.flatten());
    }

    const passwordHash = await argon2.hash(parsed.data.password, {
      type: argon2.argon2id,
      memoryCost: 19_456,
      timeCost: 2,
      parallelism: 1
    });

    try {
      const user = await prisma.user.create({
        data: {
          name: parsed.data.name,
          email: parsed.data.email,
          passwordHash,
          role: parsed.data.role,
          status: parsed.data.status,
          preferences: { create: {} },
          categories: { create: [...DEFAULT_CATEGORIES] }
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          status: true,
          createdAt: true,
          updatedAt: true
        }
      });
      response.status(201).json({ data: user, meta: null });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new AppError(409, "EMAIL_ALREADY_EXISTS", "Email sudah terdaftar.");
      }
      throw error;
    }
  })
);

adminUsersRouter.patch(
  "/:id",
  asyncHandler(async (request, response) => {
    const parsed = updateUserSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(400, "VALIDATION_ERROR", "Data user tidak valid.", parsed.error.flatten());
    }

    const target = await prisma.user.findUnique({
      where: { id: request.params.id },
      select: { id: true, role: true, status: true }
    });
    if (!target) {
      throw new AppError(404, "NOT_FOUND", "User tidak ditemukan.");
    }
    if (target.id === request.userId && parsed.data.role !== undefined && parsed.data.role !== target.role) {
      throw new AppError(400, "SELF_ROLE_CHANGE", "Tidak dapat mengubah role akun sendiri.");
    }
    if (target.id === request.userId && parsed.data.status === "inactive") {
      throw new AppError(400, "SELF_DEACTIVATION", "Tidak dapat menonaktifkan akun sendiri.");
    }

    const removesLastAdmin =
      target.role === "admin" &&
      target.status === "active" &&
      (parsed.data.role === "user" || parsed.data.status === "inactive");
    if (removesLastAdmin) {
      const adminCount = await prisma.user.count({
        where: { role: "admin", status: "active" }
      });
      if (adminCount <= 1) {
        throw new AppError(400, "LAST_ACTIVE_ADMIN", "Admin aktif terakhir tidak dapat diubah.");
      }
    }

    try {
      const user = await prisma.user.update({
        where: { id: target.id },
        data: parsed.data,
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          status: true,
          createdAt: true,
          updatedAt: true
        }
      });
      response.json({ data: user, meta: null });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new AppError(409, "EMAIL_ALREADY_EXISTS", "Email sudah terdaftar.");
      }
      throw error;
    }
  })
);

adminUsersRouter.post(
  "/:id/reset-password",
  asyncHandler(async (request, response) => {
    const parsed = resetPasswordSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(400, "VALIDATION_ERROR", "Password tidak valid.", parsed.error.flatten());
    }

    const target = await prisma.user.findUnique({
      where: { id: request.params.id },
      select: { id: true }
    });
    if (!target) {
      throw new AppError(404, "NOT_FOUND", "User tidak ditemukan.");
    }

    const passwordHash = await argon2.hash(parsed.data.password, {
      type: argon2.argon2id,
      memoryCost: 19_456,
      timeCost: 2,
      parallelism: 1
    });
    await prisma.user.update({
      where: { id: target.id },
      data: { passwordHash }
    });
    response.json({ data: { passwordReset: true }, meta: null });
  })
);

adminUsersRouter.delete(
  "/:id",
  asyncHandler(async (request, response) => {
    const target = await prisma.user.findUnique({
      where: { id: request.params.id },
      select: { id: true, role: true }
    });
    if (!target) {
      throw new AppError(404, "NOT_FOUND", "User tidak ditemukan.");
    }
    if (target.id === request.userId) {
      throw new AppError(400, "SELF_DELETION", "Tidak dapat menghapus akun sendiri.");
    }
    if (target.role === "admin") {
      const adminCount = await prisma.user.count({ where: { role: "admin" } });
      if (adminCount <= 1) {
        throw new AppError(400, "LAST_ADMIN", "Admin terakhir tidak dapat dihapus.");
      }
    }

    try {
      await prisma.user.delete({ where: { id: target.id } });
      response.json({ data: { deleted: true }, meta: null });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") {
        throw new AppError(409, "USER_HAS_DATA", "User memiliki data dan tidak dapat dihapus.");
      }
      throw error;
    }
  })
);
