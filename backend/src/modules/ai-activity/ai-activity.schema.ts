import { z } from "zod";
import {
  TIME_ONLY_REGEX,
  compareDateOnly,
  isValidDateOnly,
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

export const recurrenceRuleSchema = z
  .object({
    frequency: z.literal("weekly"),
    iso_weekdays: z
      .array(z.number().int().min(1).max(7))
      .min(1, "Pilih minimal satu hari berulang.")
      .transform((days) => Array.from(new Set(days)).sort((a, b) => a - b)),
    starts_on: dateOnlySchema,
    ends_on: dateOnlySchema.nullable().optional().transform((v) => v ?? null)
  })
  .refine((data) => !data.ends_on || compareDateOnly(data.ends_on, data.starts_on) >= 0, {
    message: "Tanggal akhir pengulangan tidak boleh lebih awal dari tanggal mulai.",
    path: ["ends_on"]
  });

export const aiPrioritySchema = z.enum(["critical", "important", "normal", "optional"]);
export const aiFlexibilitySchema = z.enum(["fixed", "flexible"]);

export const aiClarificationQuestionSchema = z.object({
  field: z.string().trim().min(1).max(80),
  question: z.string().trim().min(1).max(300),
  options: z.array(z.string().trim().min(1).max(60)).max(6).optional().default([])
});

export const aiModelActivitySchema = z
  .object({
    title: z.string().trim().min(1, "Judul aktivitas wajib diisi.").max(180),
    date: dateOnlySchema.nullable().optional().transform((v) => v ?? null),
    start_time: timeOnlySchema.nullable().optional().transform((v) => v ?? null),
    end_time: timeOnlySchema.nullable().optional().transform((v) => v ?? null),
    duration_minutes: z
      .number()
      .int()
      .min(1)
      .max(1440)
      .nullable()
      .optional()
      .transform((v) => v ?? null),
    priority: aiPrioritySchema.optional().default("normal"),
    category_name: z
      .string()
      .trim()
      .max(80)
      .nullable()
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
    flexibility: aiFlexibilitySchema.optional().default("flexible"),
    recurrence: recurrenceRuleSchema.nullable().optional().transform((v) => v ?? null),
    deadline: dateOnlySchema.nullable().optional().transform((v) => v ?? null),
    notes: z
      .string()
      .trim()
      .max(2000)
      .nullable()
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
    missing_fields: z.array(z.string().trim()).optional().default([]),
    schedule_requested: z.boolean().optional().default(false)
  })
  .superRefine((activity, ctx) => {
    if (
      activity.start_time &&
      activity.end_time &&
      timeToMinutes(activity.end_time) <= timeToMinutes(activity.start_time)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Waktu selesai harus setelah waktu mulai.",
        path: ["end_time"]
      });
    }
  });

export const aiModelOutputSchema = z
  .object({
    intent: z.literal("create_activities"),
    activities: z.array(aiModelActivitySchema).max(10),
    clarification_required: z.boolean().default(false),
    clarification_questions: z.array(aiClarificationQuestionSchema).default([])
  })
  .superRefine((data, ctx) => {
    if (data.clarification_required && data.clarification_questions.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Pertanyaan klarifikasi wajib tersedia saat clarification_required bernilai true.",
        path: ["clarification_questions"]
      });
    }
    if (!data.clarification_required && data.activities.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Minimal satu aktivitas diperlukan bila tidak meminta klarifikasi.",
        path: ["activities"]
      });
    }
  });

export const parseActivityRequestSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, "Tuliskan aktivitas terlebih dahulu.")
    .max(1500, "Deskripsi aktivitas maksimal 1500 karakter."),
  contextDate: dateOnlySchema.nullable().optional()
});

export const clarifyRequestSchema = z.object({
  answer: z
    .string()
    .trim()
    .min(1, "Jawaban klarifikasi wajib diisi.")
    .max(500, "Jawaban maksimal 500 karakter.")
});

export const updateDraftItemSchema = z
  .object({
    title: z.string().trim().min(1, "Nama aktivitas wajib diisi.").max(180).optional(),
    activityDate: dateOnlySchema.nullable().optional(),
    startTime: timeOnlySchema.nullable().optional(),
    endTime: timeOnlySchema.nullable().optional(),
    durationMinutes: z
      .number()
      .int("Durasi harus berupa bilangan bulat.")
      .min(1, "Durasi minimal 1 menit.")
      .max(1440, "Durasi maksimal 1440 menit.")
      .nullable()
      .optional(),
    categoryName: z.string().trim().max(80).nullable().optional(),
    priority: aiPrioritySchema.optional(),
    flexibility: aiFlexibilitySchema.optional(),
    recurrenceRule: recurrenceRuleSchema.nullable().optional(),
    deadlineDate: dateOnlySchema.nullable().optional(),
    notes: z.string().trim().max(2000).nullable().optional(),
    scheduleRequested: z.boolean().optional()
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Minimal satu field harus diubah."
  });

export const itemParamSchema = z.object({
  id: z.string().uuid("ID interaksi tidak valid."),
  itemId: z.string().uuid("ID item draft tidak valid.")
});

export type AIModelOutput = z.infer<typeof aiModelOutputSchema>;
export type AIModelActivity = z.infer<typeof aiModelActivitySchema>;
export type AIClarificationQuestion = z.infer<typeof aiClarificationQuestionSchema>;
export type RecurrenceRule = z.infer<typeof recurrenceRuleSchema>;
export type UpdateDraftItemInput = z.infer<typeof updateDraftItemSchema>;
