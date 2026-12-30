import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.js";
import { prisma } from "../lib/prisma.js";

export const preferencesRouter = Router();

const timezoneValues = new Set(Intl.supportedValuesOf("timeZone"));

const preferencesSchema = z.object({
  timezone: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .refine((value) => timezoneValues.has(value), "Zona waktu IANA tidak valid")
    .default("Asia/Jakarta"),
  activeStart: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).default("07:00"),
  activeEnd: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).default("22:00"),
  activeDays: z.array(z.number().int().min(1).max(7)).min(1).default([1, 2, 3, 4, 5]),
  bufferMinutes: z.number().int().min(0).max(60).default(15),
  reminderSettings: z
    .object({
      before: z.boolean(),
      atStart: z.boolean(),
      after5: z.boolean(),
      inApp15: z.boolean()
    })
    .default({
      before: true,
      atStart: true,
      after5: true,
      inApp15: true
    })
});

preferencesRouter.get("/", requireAuth, async (request, response) => {
  const preferences = await prisma.userPreference.findUnique({
    where: { userId: request.session.userId }
  });
  response.json({ data: preferences, meta: null });
});

preferencesRouter.put("/", requireAuth, async (request, response) => {
  const parsed = preferencesSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Preferensi tidak valid.",
        details: parsed.error.flatten()
      }
    });
    return;
  }

  const { activeStart, activeEnd, ...preferences } = parsed.data;
  const updated = await prisma.userPreference.upsert({
    where: { userId: request.session.userId },
    create: {
      userId: request.session.userId!,
      timezone: preferences.timezone,
      activeStart: new Date(`1970-01-01T${activeStart}:00Z`),
      activeEnd: new Date(`1970-01-01T${activeEnd}:00Z`),
      activeDays: preferences.activeDays,
      bufferMinutes: preferences.bufferMinutes,
      reminderSettings: preferences.reminderSettings
    },
    update: {
      timezone: preferences.timezone,
      activeStart: new Date(`1970-01-01T${activeStart}:00Z`),
      activeEnd: new Date(`1970-01-01T${activeEnd}:00Z`),
      activeDays: preferences.activeDays,
      bufferMinutes: preferences.bufferMinutes,
      reminderSettings: preferences.reminderSettings
    }
  });

  response.json({ data: updated, meta: null });
});
