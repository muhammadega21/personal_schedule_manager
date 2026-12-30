import { z } from "zod";
import {
  TIME_ONLY_REGEX,
  isValidDateOnly,
  isValidTimeZone,
  timeToMinutes
} from "../../shared/time.js";

export const taskPrioritySchema = z.enum(["critical", "important", "normal", "optional"]);
export const scheduleFlexibilitySchema = z.enum(["fixed", "flexible"]);
export const taskStatusSchema = z.enum(["active", "archived"]);

const dateOnlySchema = z
  .string()
  .trim()
  .refine(isValidDateOnly, "Tanggal tidak valid. Gunakan format YYYY-MM-DD.");

const timeOnlySchema = z
  .string()
  .trim()
  .regex(TIME_ONLY_REGEX, "Format waktu harus HH:mm (24 jam).");

export const scheduleInputSchema = z
  .discriminatedUnion("mode", [
    z.object({
      mode: z.literal("unscheduled")
    }),
    z.object({
      mode: z.literal("scheduled"),
      date: dateOnlySchema,
      startTime: timeOnlySchema,
      endTime: timeOnlySchema,
      timezone: z
        .string()
        .trim()
        .refine(isValidTimeZone, "Zona waktu IANA tidak valid.")
        .optional()
    })
  ])
  .superRefine((value, ctx) => {
    if (
      value.mode === "scheduled" &&
      timeToMinutes(value.endTime) <= timeToMinutes(value.startTime)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Waktu selesai harus setelah waktu mulai.",
        path: ["endTime"]
      });
    }
  });

export const createTaskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Nama aktivitas wajib diisi.")
    .max(180, "Nama aktivitas maksimal 180 karakter."),
  categoryId: z.string().uuid("ID kategori tidak valid.").nullable().optional(),
  priority: taskPrioritySchema.default("normal"),
  flexibility: scheduleFlexibilitySchema.default("flexible"),
  estimatedDurationMinutes: z
    .number()
    .int("Durasi harus berupa bilangan bulat.")
    .min(1, "Durasi minimal 1 menit.")
    .max(1440, "Durasi maksimal 1440 menit (24 jam).")
    .nullable()
    .optional(),
  deadline: dateOnlySchema.nullable().optional(),
  notes: z.string().trim().max(2000, "Catatan maksimal 2000 karakter.").nullable().optional(),
  schedule: scheduleInputSchema.optional()
});

export const updateTaskSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Nama aktivitas wajib diisi.")
      .max(180, "Nama aktivitas maksimal 180 karakter.")
      .optional(),
    categoryId: z.string().uuid("ID kategori tidak valid.").nullable().optional(),
    priority: taskPrioritySchema.optional(),
    flexibility: scheduleFlexibilitySchema.optional(),
    estimatedDurationMinutes: z
      .number()
      .int("Durasi harus berupa bilangan bulat.")
      .min(1, "Durasi minimal 1 menit.")
      .max(1440, "Durasi maksimal 1440 menit (24 jam).")
      .nullable()
      .optional(),
    deadline: dateOnlySchema.nullable().optional(),
    notes: z.string().trim().max(2000, "Catatan maksimal 2000 karakter.").nullable().optional()
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Minimal satu field harus diubah."
  });

export const listTasksQuerySchema = z.object({
  search: z.string().trim().max(180).optional(),
  categoryId: z.string().uuid("ID kategori tidak valid.").optional(),
  priority: taskPrioritySchema.optional(),
  flexibility: scheduleFlexibilitySchema.optional(),
  status: z.enum(["active", "archived", "all"]).default("active")
});

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type ListTasksQuery = z.infer<typeof listTasksQuerySchema>;
