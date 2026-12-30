-- CreateEnum
CREATE TYPE "ActivityEvent" AS ENUM ('started', 'completed', 'postponed', 'skipped', 'resumed');

-- CreateEnum
CREATE TYPE "AIInteractionStatus" AS ENUM ('processing', 'needs_clarification', 'draft', 'confirmed', 'cancelled', 'failed', 'expired');

-- CreateEnum
CREATE TYPE "ProposalStatus" AS ENUM ('pending', 'approved', 'rejected', 'expired');

-- CreateEnum
CREATE TYPE "ReminderType" AS ENUM ('before_start', 'at_start', 'after_start', 'in_app_confirmation');

-- CreateEnum
CREATE TYPE "ReminderStatus" AS ENUM ('pending', 'sent', 'failed', 'cancelled');

-- AlterTable
ALTER TABLE "user_preferences" ALTER COLUMN "active_start" SET DEFAULT '07:00:00'::time,
ALTER COLUMN "active_end" SET DEFAULT '22:00:00'::time;

-- CreateTable
CREATE TABLE "schedule_templates" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "task_id" UUID NOT NULL,
    "timezone" VARCHAR(64) NOT NULL DEFAULT 'Asia/Jakarta',
    "local_start_time" TIME(6) NOT NULL,
    "local_end_time" TIME(6) NOT NULL,
    "starts_on" DATE NOT NULL,
    "ends_on" DATE,
    "status" "TemplateStatus" NOT NULL DEFAULT 'active',
    "duration_minutes" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "schedule_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "template_days" (
    "id" UUID NOT NULL,
    "template_id" UUID NOT NULL,
    "iso_weekday" INTEGER NOT NULL,

    CONSTRAINT "template_days_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "schedule_occurrences" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "task_id" UUID NOT NULL,
    "template_id" UUID,
    "schedule_date" DATE NOT NULL,
    "planned_start_at" TIMESTAMPTZ(6) NOT NULL,
    "planned_end_at" TIMESTAMPTZ(6) NOT NULL,
    "status" "OccurrenceStatus" NOT NULL DEFAULT 'scheduled',
    "origin_key" VARCHAR(255) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "locked_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "schedule_occurrences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "activity_logs" (
    "id" UUID NOT NULL,
    "occurrence_id" UUID NOT NULL,
    "event" "ActivityEvent" NOT NULL,
    "actual_start_at" TIMESTAMPTZ(6),
    "actual_end_at" TIMESTAMPTZ(6),
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "activity_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_interactions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "raw_input" TEXT NOT NULL,
    "parsed_output" JSONB,
    "status" "AIInteractionStatus" NOT NULL DEFAULT 'processing',
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "ai_interactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_draft_items" (
    "id" UUID NOT NULL,
    "interaction_id" UUID NOT NULL,
    "payload" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_draft_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reschedule_proposals" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "trigger_reason" TEXT NOT NULL,
    "status" "ProposalStatus" NOT NULL DEFAULT 'pending',
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "reschedule_proposals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reschedule_proposal_items" (
    "id" UUID NOT NULL,
    "proposal_id" UUID NOT NULL,
    "occurrence_id" UUID NOT NULL,
    "old_start_at" TIMESTAMPTZ(6) NOT NULL,
    "old_end_at" TIMESTAMPTZ(6) NOT NULL,
    "new_start_at" TIMESTAMPTZ(6) NOT NULL,
    "new_end_at" TIMESTAMPTZ(6) NOT NULL,
    "expected_version" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,

    CONSTRAINT "reschedule_proposal_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "schedule_history" (
    "id" UUID NOT NULL,
    "occurrence_id" UUID NOT NULL,
    "changed_by" UUID NOT NULL,
    "reason" TEXT NOT NULL,
    "old_values" JSONB NOT NULL,
    "new_values" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "schedule_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reminders" (
    "id" UUID NOT NULL,
    "occurrence_id" UUID NOT NULL,
    "scheduled_at" TIMESTAMPTZ(6) NOT NULL,
    "reminder_type" "ReminderType" NOT NULL,
    "status" "ReminderStatus" NOT NULL DEFAULT 'pending',
    "dedupe_key" VARCHAR(255) NOT NULL,
    "sent_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "reminders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification_subscriptions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "notification_subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "schedule_templates_user_id_status_idx" ON "schedule_templates"("user_id", "status");

-- CreateIndex
CREATE INDEX "schedule_templates_task_id_idx" ON "schedule_templates"("task_id");

-- CreateIndex
CREATE UNIQUE INDEX "template_days_template_id_iso_weekday_key" ON "template_days"("template_id", "iso_weekday");

-- CreateIndex
CREATE INDEX "schedule_occurrences_user_id_schedule_date_status_idx" ON "schedule_occurrences"("user_id", "schedule_date", "status");

-- CreateIndex
CREATE INDEX "schedule_occurrences_task_id_idx" ON "schedule_occurrences"("task_id");

-- CreateIndex
CREATE UNIQUE INDEX "schedule_occurrences_user_id_origin_key_key" ON "schedule_occurrences"("user_id", "origin_key");

-- CreateIndex
CREATE INDEX "activity_logs_occurrence_id_created_at_idx" ON "activity_logs"("occurrence_id", "created_at");

-- CreateIndex
CREATE INDEX "ai_interactions_user_id_status_idx" ON "ai_interactions"("user_id", "status");

-- CreateIndex
CREATE INDEX "ai_draft_items_interaction_id_idx" ON "ai_draft_items"("interaction_id");

-- CreateIndex
CREATE INDEX "reschedule_proposals_user_id_status_idx" ON "reschedule_proposals"("user_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "reschedule_proposal_items_proposal_id_occurrence_id_key" ON "reschedule_proposal_items"("proposal_id", "occurrence_id");

-- CreateIndex
CREATE INDEX "schedule_history_occurrence_id_created_at_idx" ON "schedule_history"("occurrence_id", "created_at");

-- CreateIndex
CREATE INDEX "reminders_status_scheduled_at_idx" ON "reminders"("status", "scheduled_at");

-- CreateIndex
CREATE UNIQUE INDEX "reminders_occurrence_id_dedupe_key_key" ON "reminders"("occurrence_id", "dedupe_key");

-- CreateIndex
CREATE UNIQUE INDEX "notification_subscriptions_endpoint_key" ON "notification_subscriptions"("endpoint");

-- CreateIndex
CREATE INDEX "notification_subscriptions_user_id_idx" ON "notification_subscriptions"("user_id");

-- AddForeignKey
ALTER TABLE "schedule_templates" ADD CONSTRAINT "schedule_templates_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "template_days" ADD CONSTRAINT "template_days_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "schedule_templates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule_occurrences" ADD CONSTRAINT "schedule_occurrences_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule_occurrences" ADD CONSTRAINT "schedule_occurrences_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "schedule_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity_logs" ADD CONSTRAINT "activity_logs_occurrence_id_fkey" FOREIGN KEY ("occurrence_id") REFERENCES "schedule_occurrences"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_draft_items" ADD CONSTRAINT "ai_draft_items_interaction_id_fkey" FOREIGN KEY ("interaction_id") REFERENCES "ai_interactions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reschedule_proposal_items" ADD CONSTRAINT "reschedule_proposal_items_proposal_id_fkey" FOREIGN KEY ("proposal_id") REFERENCES "reschedule_proposals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reschedule_proposal_items" ADD CONSTRAINT "reschedule_proposal_items_occurrence_id_fkey" FOREIGN KEY ("occurrence_id") REFERENCES "schedule_occurrences"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reminders" ADD CONSTRAINT "reminders_occurrence_id_fkey" FOREIGN KEY ("occurrence_id") REFERENCES "schedule_occurrences"("id") ON DELETE CASCADE ON UPDATE CASCADE;
