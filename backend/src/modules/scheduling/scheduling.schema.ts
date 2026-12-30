import { z } from "zod";
import {
  TIME_ONLY_REGEX,
  isValidDateOnly,
  isValidTimeZone,
  timeToMinutes
} from "../../shared/time.js";

const dateOnlySchema = z
  .string()
  .trim()
  .refine(isValidDateOnly, "Tanggal tidak valid. Gunakan format YYYY-MM-DD.");

const timeOnlySchema = z
  .string()
  .trim()
  .regex(TIME_ONLY_REGEX, "Format waktu harus HH:mm (24 jam).");

export const dailyScheduleQuerySchema = z.object({
  date: dateOnlySchema.optional()
});

export const weeklyScheduleQuerySchema = z.object({
  weekStart: dateOnlySchema.optional(),
  week_start: dateOnlySchema.optional()
});

export const availabilityRequestSchema = z.object({
  durationMinutes: z
    .number()
    .int("Durasi harus berupa bilangan bulat.")
    .min(1, "Durasi minimal 1 menit.")
    .max(1440, "Durasi maksimal 1440 menit."),
  startDate: dateOnlySchema,
  searchWindowDays: z.number().int().min(0).max(30).optional(),
  requestedStartTime: timeOnlySchema.nullable().optional(),
  priority: z.enum(["critical", "important", "normal", "optional"]).optional(),
  flexibility: z.enum(["fixed", "flexible"]).optional(),
  deadlineDate: dateOnlySchema.nullable().optional(),
  allowOutsideActiveHours: z.boolean().optional(),
  excludeOccurrenceId: z.string().uuid("ID occurrence tidak valid.").optional(),
  stepMinutes: z.number().int().min(5).max(60).optional(),
  maxResults: z.number().int().min(1).max(15).optional()
});

export const conflictsRequestSchema = z
  .object({
    date: dateOnlySchema,
    startTime: timeOnlySchema,
    endTime: timeOnlySchema,
    timezone: z
      .string()
      .trim()
      .refine(isValidTimeZone, "Zona waktu IANA tidak valid.")
      .optional(),
    excludeOccurrenceId: z.string().uuid("ID occurrence tidak valid.").optional()
  })
  .refine((data) => timeToMinutes(data.endTime) > timeToMinutes(data.startTime), {
    message: "Waktu selesai harus setelah waktu mulai.",
    path: ["endTime"]
  });

export const createOccurrenceSchema = z
  .object({
    taskId: z.string().uuid("ID aktivitas tidak valid."),
    date: dateOnlySchema,
    startTime: timeOnlySchema,
    endTime: timeOnlySchema,
    timezone: z
      .string()
      .trim()
      .refine(isValidTimeZone, "Zona waktu IANA tidak valid.")
      .optional()
  })
  .refine((data) => timeToMinutes(data.endTime) > timeToMinutes(data.startTime), {
    message: "Waktu selesai harus setelah waktu mulai.",
    path: ["endTime"]
  });

export const updateOccurrenceTimeSchema = z
  .object({
    date: dateOnlySchema,
    startTime: timeOnlySchema,
    endTime: timeOnlySchema,
    expectedVersion: z.number().int().min(1).optional()
  })
  .refine((data) => timeToMinutes(data.endTime) > timeToMinutes(data.startTime), {
    message: "Waktu selesai harus setelah waktu mulai.",
    path: ["endTime"]
  });

