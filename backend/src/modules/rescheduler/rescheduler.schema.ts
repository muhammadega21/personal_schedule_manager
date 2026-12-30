import { z } from "zod";
export const analyzeSchema = z.object({ occurrenceIds: z.array(z.string().uuid()).min(1), triggerReason: z.string().max(80).optional(), expiresInHours: z.number().int().min(1).max(168).optional() });
export const idSchema = z.object({ id: z.string().uuid() });
export const triggerSchema = z.object({
  reason: z.enum([
    "new_activity_conflict",
    "overdue",
    "postponed_requests_slot",
    "skipped_requests_slot",
    "actual_change"
  ])
});
