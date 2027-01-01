import argon2 from "argon2";
import { Router, type Request } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { env } from "../config/env.js";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/auth.js";
import { asyncHandler, AppError } from "../shared/errors.js";

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: "TOO_MANY_REQUESTS",
      message: "Terlalu banyak percobaan autentikasi.",
      details: []
    }
  }
});

const credentialsSchema = z.object({
  email: z.string().email("Email tidak valid").trim().toLowerCase().max(255),
  password: z.string().min(12, "Password minimal 12 karakter").max(128),
  rememberMe: z.boolean().optional().default(false)
});

const registerSchema = credentialsSchema.extend({
  name: z.string().trim().min(2, "Nama minimal 2 karakter").max(120)
});

const DEFAULT_CATEGORIES = [
  { name: "Akademik", color: "#3E776B" },
  { name: "Learning", color: "#68746F" },
  { name: "Personal", color: "#7C463A" }
] as const;

export const REMEMBER_ME_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

function applyRememberMeCookie(cookie: Request["session"]["cookie"], rememberMe: boolean): void {
  if (rememberMe) {
    cookie.maxAge = REMEMBER_ME_MAX_AGE_MS;
  } else {
    cookie.expires = null;
    delete cookie.maxAge;
  }
}

export const authRouter = Router();

authRouter.use(authLimiter);

authRouter.post(
  "/register",
  asyncHandler(async (request, response) => {
    const parsed = registerSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(400, "VALIDATION_ERROR", "Data registrasi tidak valid.", parsed.error.flatten());
    }

    const existing = await prisma.user.findUnique({
      where: { email: parsed.data.email },
      select: { id: true }
    });
    if (existing) {
      throw new AppError(409, "EMAIL_ALREADY_EXISTS", "Email sudah terdaftar.");
    }

    const passwordHash = await argon2.hash(parsed.data.password, {
      type: argon2.argon2id,
      memoryCost: 19_456,
      timeCost: 2,
      parallelism: 1
    });

    let user: { id: string; name: string; email: string };
    try {
      user = await prisma.user.create({
        data: {
          name: parsed.data.name,
          email: parsed.data.email,
          passwordHash,
          preferences: { create: {} },
          categories: { create: [...DEFAULT_CATEGORIES] }
        },
        select: { id: true, name: true, email: true }
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new AppError(409, "EMAIL_ALREADY_EXISTS", "Email sudah terdaftar.");
      }
      throw error;
    }

    await new Promise<void>((resolve, reject) => {
      request.session.regenerate((error) => (error ? reject(error) : resolve()));
    });
    request.session.userId = user.id;
    applyRememberMeCookie(request.session.cookie, parsed.data.rememberMe);

    response.status(201).json({ data: user, meta: { rememberMe: parsed.data.rememberMe } });
  })
);

authRouter.post(
  "/login",
  asyncHandler(async (request, response) => {
    const parsed = credentialsSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(400, "VALIDATION_ERROR", "Data login tidak valid.", parsed.error.flatten());
    }

    const user = await prisma.user.findUnique({
      where: { email: parsed.data.email },
      select: { id: true, name: true, email: true, passwordHash: true, status: true }
    });
    const valid = user ? await argon2.verify(user.passwordHash, parsed.data.password) : false;
    if (!user || !valid) {
      throw new AppError(401, "INVALID_CREDENTIALS", "Email atau password salah.");
    }
    if (user.status !== "active") {
      throw new AppError(403, "ACCOUNT_INACTIVE", "Akun tidak aktif.");
    }

    await new Promise<void>((resolve, reject) => {
      request.session.regenerate((error) => (error ? reject(error) : resolve()));
    });
    request.session.userId = user.id;
    applyRememberMeCookie(request.session.cookie, parsed.data.rememberMe);

    response.json({
      data: { id: user.id, name: user.name, email: user.email },
      meta: { rememberMe: parsed.data.rememberMe }
    });
  })
);

authRouter.post(
  "/logout",
  requireAuth,
  asyncHandler(async (request, response) => {
    await new Promise<void>((resolve, reject) => {
      request.session.destroy((error) => (error ? reject(error) : resolve()));
    });
    response.clearCookie("psm.sid", {
      path: "/",
      httpOnly: true,
      secure: env.NODE_ENV === "production",
      sameSite: "strict"
    });
    response.json({ data: { loggedOut: true }, meta: null });
  })
);
