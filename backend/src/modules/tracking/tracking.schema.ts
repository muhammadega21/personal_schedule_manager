import { z } from "zod";

export const transitionSchema = z.object({
  action: z.enum(["start", "complete", "postpone", "skip"]),
  actualStartAt: z.string().datetime().optional(),
  actualEndAt: z.string().datetime().optional(),
  postponeMinutes: z.number().int().min(1).max(1440).optional(),
  notes: z.string().max(1000).optional()
});
