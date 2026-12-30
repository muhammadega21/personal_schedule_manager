/*
  Warnings:

  - Added the required column `new_schedule_date` to the `reschedule_proposal_items` table without a default value. This is not possible if the table is not empty.
  - Added the required column `old_schedule_date` to the `reschedule_proposal_items` table without a default value. This is not possible if the table is not empty.

*/
-- AlterEnum
ALTER TYPE "ProposalStatus" ADD VALUE 'stale';

-- AlterTable
ALTER TABLE "reschedule_proposal_items" ADD COLUMN     "new_schedule_date" DATE NOT NULL,
ADD COLUMN     "old_schedule_date" DATE NOT NULL;

-- AlterTable
ALTER TABLE "reschedule_proposals" ADD COLUMN     "decided_at" TIMESTAMPTZ(6),
ADD COLUMN     "summary" TEXT,
ADD COLUMN     "trigger_occurrence_id" UUID;

-- AlterTable
ALTER TABLE "user_preferences" ALTER COLUMN "active_start" SET DEFAULT '07:00:00'::time,
ALTER COLUMN "active_end" SET DEFAULT '22:00:00'::time;

-- CreateIndex
CREATE INDEX "reschedule_proposals_status_expires_at_idx" ON "reschedule_proposals"("status", "expires_at");

-- AddForeignKey
ALTER TABLE "reschedule_proposals" ADD CONSTRAINT "reschedule_proposals_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Check constraints for Phase 6 integrity
ALTER TABLE "reschedule_proposal_items"
ADD CONSTRAINT "reschedule_proposal_items_interval_check"
CHECK ("new_end_at" > "new_start_at");

ALTER TABLE "reschedule_proposal_items"
ADD CONSTRAINT "reschedule_proposal_items_version_check"
CHECK ("expected_version" >= 1);
