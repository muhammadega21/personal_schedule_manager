import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().url(),
  BACKEND_PORT: z.coerce.number().int().positive().default(3001),
  FRONTEND_ORIGIN: z.string().url(),
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  SESSION_SECRET: z.string().min(32, "SESSION_SECRET minimal 32 karakter"),
  RECURRENCE_HORIZON_DAYS: z.coerce.number().int().min(1).max(365).default(30),
  OPENROUTER_API_KEY: z.string().optional().default(""),
  OPENROUTER_MODEL: z.string().optional().default(""),
  OPENROUTER_BASE_URL: z
    .string()
    .url()
    .optional()
    .default("https://openrouter.ai/api/v1"),
  AI_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60000).default(20000),
  AI_DRAFT_EXPIRY_HOURS: z.coerce.number().int().min(1).max(168).default(24),
  AI_MAX_CLARIFICATION_ROUNDS: z.coerce.number().int().min(1).max(5).default(3),
  AI_RATE_LIMIT_PER_HOUR: z.coerce.number().int().min(1).max(1000).default(20),
  RESCHEDULE_PROPOSAL_EXPIRY_HOURS: z.coerce.number().int().min(1).max(168).default(24),
  VAPID_PUBLIC_KEY: z.string().optional().default(""),
  VAPID_PRIVATE_KEY: z.string().optional().default(""),
  VAPID_SUBJECT: z.string().optional().default("mailto:admin@example.com")
});

export const env = envSchema.parse(process.env);
