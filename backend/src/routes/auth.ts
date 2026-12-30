import argon2 from "argon2";
import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { env } from "../config/env.js";
import { prisma } from "../lib/prisma.js";

export const authRouter = Router();

export const REMEMBER_ME_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skip: () => env.NODE_ENV === "test"
});

const credentialsSchema = z.object({
  email: z.string().email("Format email belum valid.").transform((value) => value.trim().toLowerCase()),
  password: z.string().min(12, "Kata sandi minimal 12 karakter.").max(128),
  rememberMe: z.boolean().optional().default(false)
});

const registerSchema = credentialsSchema.extend({
  name: z.string().trim().min(1, "Nama lengkap wajib diisi.").max(120)
});

function applyRememberMeCookie(
  cookie: { maxAge?: number; expires?: Date | null },
  rememberMe: boolean
): void {
  if (rememberMe) {
    cookie.maxAge = REMEMBER_ME_MAX_AGE_MS;
  } else {
    cookie.expires = null;
    delete cookie.maxAge;
  }
}

authRouter.post("/register", authLimiter, async (request, response) => {
  const parsed = registerSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Data registrasi tidak valid.",
        details: parsed.error.flatten()
      }
    });
    return;
  }

  const { name, email, password, rememberMe } = parsed.data;
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    response.status(409).json({
      success: false,
      error: {
        code: "EMAIL_ALREADY_EXISTS",
        message: "Email sudah digunakan.",
        details: []
      }
    });
    return;
  }

  const passwordHash = await argon2.hash(password);
  const user = await prisma.user.create({
    data: {
      name,
      email,
      passwordHash,
      preferences: {
        create: {}
      },
      categories: {
        create: [
          { name: "Akademik", color: "#3E776B" },
          { name: "Learning", color: "#68746F" },
          { name: "Personal", color: "#7C463A" }
        ]
      }
    },
    select: { id: true, name: true, email: true }
  });

  request.session.userId = user.id;
  applyRememberMeCookie(request.session.cookie, rememberMe);
  request.session.save(() => {
    response.status(201).json({ data: user, meta: { rememberMe } });
  });
});

authRouter.post("/login", authLimiter, async (request, response) => {
  const parsed = credentialsSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Email atau kata sandi tidak valid.",
        details: parsed.error.flatten()
      }
    });
    return;
  }

  const { email, password, rememberMe } = parsed.data;
  const user = await prisma.user.findUnique({
    where: { email }
  });
  const valid = user ? await argon2.verify(user.passwordHash, password) : false;
  if (!user || !valid) {
    response.status(401).json({
      success: false,
      error: {
        code: "INVALID_CREDENTIALS",
        message: "Email atau kata sandi salah.",
        details: []
      }
    });
    return;
  }

  request.session.regenerate((error) => {
    if (error) {
      response.status(500).json({
        success: false,
        error: { code: "INTERNAL_ERROR", message: "Gagal membuat sesi.", details: [] }
      });
      return;
    }
    request.session.userId = user.id;
    applyRememberMeCookie(request.session.cookie, rememberMe);
    request.session.save(() => {
      response.json({
        data: { id: user.id, name: user.name, email: user.email },
        meta: { rememberMe }
      });
    });
  });
});

authRouter.post("/logout", (request, response) => {
  request.session.destroy(() => {
    response.clearCookie("psm.sid", {
      path: "/",
      httpOnly: true,
      secure: env.NODE_ENV === "production",
      sameSite: env.NODE_ENV === "production" ? "strict" : "lax"
    });
    response.json({ data: { logged_out: true }, meta: null });
  });
});
