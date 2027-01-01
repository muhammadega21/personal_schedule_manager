ALTER TABLE "schedule_occurrences"
ADD COLUMN "actual_start_at" TIMESTAMPTZ(6),
ADD COLUMN "actual_end_at" TIMESTAMPTZ(6);

ALTER TABLE "reminders"
ADD COLUMN "attempts" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "locked_at" TIMESTAMPTZ(6),
ADD COLUMN "lock_token" VARCHAR(64),
ADD COLUMN "last_error_code" VARCHAR(80);

CREATE INDEX IF NOT EXISTS "reminders_status_scheduled_at_idx"
ON "reminders"("status", "scheduled_at");
