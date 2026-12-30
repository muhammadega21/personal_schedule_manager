/*
  Warnings:

  - You are about to drop the column `payload` on the `ai_draft_items` table. All the data in the column will be lost.
  - Added the required column `title` to the `ai_draft_items` table without a default value. This is not possible if the table is not empty.
  - Added the required column `updated_at` to the `ai_draft_items` table without a default value. This is not possible if the table is not empty.
  - Added the required column `request_date` to the `ai_interactions` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "DraftValidationState" AS ENUM ('valid', 'needs_clarification', 'invalid', 'conflict');

-- DropIndex
DROP INDEX "ai_interactions_user_id_status_idx";

-- AlterTable
ALTER TABLE "ai_draft_items" DROP COLUMN "payload",
ADD COLUMN     "activity_date" DATE,
ADD COLUMN     "category_name" VARCHAR(80),
ADD COLUMN     "created_occurrence_id" UUID,
ADD COLUMN     "created_task_id" UUID,
ADD COLUMN     "created_template_id" UUID,
ADD COLUMN     "deadline_at" TIMESTAMPTZ(6),
ADD COLUMN     "duration_minutes" INTEGER,
ADD COLUMN     "end_time" TIME(6),
ADD COLUMN     "flexibility" "ScheduleFlexibility" NOT NULL DEFAULT 'flexible',
ADD COLUMN     "notes" TEXT,
ADD COLUMN     "priority" "TaskPriority" NOT NULL DEFAULT 'normal',
ADD COLUMN     "recurrence_rule" JSONB,
ADD COLUMN     "schedule_requested" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "start_time" TIME(6),
ADD COLUMN     "title" VARCHAR(180) NOT NULL,
ADD COLUMN     "updated_at" TIMESTAMPTZ(6) NOT NULL,
ADD COLUMN     "validation_messages" JSONB,
ADD COLUMN     "validation_state" "DraftValidationState" NOT NULL DEFAULT 'valid';

-- AlterTable
ALTER TABLE "ai_interactions" ADD COLUMN     "clarification_history" JSONB,
ADD COLUMN     "clarification_questions" JSONB,
ADD COLUMN     "clarification_rounds" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "confirmed_at" TIMESTAMPTZ(6),
ADD COLUMN     "error_code" VARCHAR(80),
ADD COLUMN     "model" VARCHAR(120),
ADD COLUMN     "provider" VARCHAR(80),
ADD COLUMN     "request_date" DATE NOT NULL,
ADD COLUMN     "timezone" VARCHAR(64) NOT NULL DEFAULT 'Asia/Jakarta';

-- AlterTable
ALTER TABLE "user_preferences" ALTER COLUMN "active_start" SET DEFAULT '07:00:00'::time,
ALTER COLUMN "active_end" SET DEFAULT '22:00:00'::time;

-- CreateIndex
CREATE INDEX "ai_interactions_user_id_created_at_idx" ON "ai_interactions"("user_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "ai_interactions_status_expires_at_idx" ON "ai_interactions"("status", "expires_at");

-- AddForeignKey
ALTER TABLE "ai_interactions" ADD CONSTRAINT "ai_interactions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_draft_items" ADD CONSTRAINT "ai_draft_items_created_task_id_fkey" FOREIGN KEY ("created_task_id") REFERENCES "tasks"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_draft_items" ADD CONSTRAINT "ai_draft_items_created_occurrence_id_fkey" FOREIGN KEY ("created_occurrence_id") REFERENCES "schedule_occurrences"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_draft_items" ADD CONSTRAINT "ai_draft_items_created_template_id_fkey" FOREIGN KEY ("created_template_id") REFERENCES "schedule_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Check constraints for Phase 5 AI integrity
ALTER TABLE "ai_draft_items"
ADD CONSTRAINT "ai_draft_items_duration_check"
CHECK ("duration_minutes" IS NULL OR ("duration_minutes" > 0 AND "duration_minutes" <= 1440));

ALTER TABLE "ai_draft_items"
ADD CONSTRAINT "ai_draft_items_time_range_check"
CHECK ("start_time" IS NULL OR "end_time" IS NULL OR "end_time" > "start_time");

ALTER TABLE "ai_interactions"
ADD CONSTRAINT "ai_interactions_clarification_rounds_check"
CHECK ("clarification_rounds" >= 0);
