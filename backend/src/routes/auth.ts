import argon2 from "argon2";
import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";

export const authRouter = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false
});

const credentialsSchema = z.object({
  email: z.string().email().transform((value) => value.trim().toLowerCase()),
  password: z.string().min(12).max(128)
});

const registerSchema = credentialsSchema.extend({
  name: z.string().trim().min(1).max(120)
});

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

  const { name, email, password } = parsed.data;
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
  request.session.save(() => {
    response.status(201).json({ data: user, meta: null });
  });
});

authRouter.post("/login", authLimiter, async (request, response) => {
  const parsed = credentialsSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Email atau password tidak valid.",
        details: []
      }
    });
    return;
  }

  const user = await prisma.user.findUnique({
    where: { email: parsed.data.email }
  });
  const valid = user ? await argon2.verify(user.passwordHash, parsed.data.password) : false;
  if (!user || !valid) {
    response.status(401).json({
      success: false,
      error: {
        code: "INVALID_CREDENTIALS",
        message: "Email atau password salah.",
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
    request.session.save(() => {
      response.json({
        data: { id: user.id, name: user.name, email: user.email },
        meta: null
      });
    });
  });
});

authRouter.post("/logout", (request, response) => {
  request.session.destroy(() => {
    response.clearCookie("psm.sid");
    response.json({ data: { logged_out: true }, meta: null });
  });
});
