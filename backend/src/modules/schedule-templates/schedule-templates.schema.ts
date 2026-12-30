import { z } from "zod";
import {
  TIME_ONLY_REGEX,
  compareDateOnly,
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

const isoWeekdaysSchema = z
  .array(z.number().int().min(1, "Hari ISO minimal 1 (Senin).").max(7, "Hari ISO maksimal 7 (Minggu)."))
  .min(1, "Pilih minimal satu hari berulang.")
  .transform((days) => Array.from(new Set(days)).sort((a, b) => a - b));

export const templateStatusSchema = z.enum(["active", "paused", "archived"]);

export const createTemplateSchema = z
  .object({
    taskId: z.string().uuid("ID aktivitas tidak valid."),
    timezone: z
      .string()
      .trim()
      .refine(isValidTimeZone, "Zona waktu IANA tidak valid.")
      .optional(),
    localStartTime: timeOnlySchema,
    localEndTime: timeOnlySchema,
    startsOn: dateOnlySchema,
    endsOn: dateOnlySchema.nullable().optional(),
    isoWeekdays: isoWeekdaysSchema,
    status: z.enum(["active", "paused"]).default("active")
  })
  .refine((data) => timeToMinutes(data.localEndTime) > timeToMinutes(data.localStartTime), {
    message: "Waktu selesai harus setelah waktu mulai.",
    path: ["localEndTime"]
  })
  .refine((data) => !data.endsOn || compareDateOnly(data.endsOn, data.startsOn) >= 0, {
    message: "Tanggal akhir tidak boleh lebih awal dari tanggal mulai.",
    path: ["endsOn"]
  });

export const updateTemplateSchema = z
  .object({
    timezone: z
      .string()
      .trim()
      .refine(isValidTimeZone, "Zona waktu IANA tidak valid.")
      .optional(),
    localStartTime: timeOnlySchema.optional(),
    localEndTime: timeOnlySchema.optional(),
    startsOn: dateOnlySchema.optional(),
    endsOn: dateOnlySchema.nullable().optional(),
    isoWeekdays: isoWeekdaysSchema.optional(),
    status: z.enum(["active", "paused"]).optional()
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Minimal satu field harus diubah."
  });

export const generateOccurrencesSchema = z.object({
  horizonDays: z.number().int().min(1).max(365).optional(),
  fromDate: dateOnlySchema.optional(),
  toDate: dateOnlySchema.optional()
});

export const listTemplatesQuerySchema = z.object({
  status: z.enum(["active", "paused", "archived", "all"]).default("all"),
  taskId: z.string().uuid("ID aktivitas tidak valid.").optional()
});

export type CreateTemplateInput = z.infer<typeof createTemplateSchema>;
export type UpdateTemplateInput = z.infer<typeof updateTemplateSchema>;
export type GenerateOccurrencesInput = z.infer<typeof generateOccurrencesSchema>;
export type ListTemplatesQuery = z.infer<typeof listTemplatesQuerySchema>;

