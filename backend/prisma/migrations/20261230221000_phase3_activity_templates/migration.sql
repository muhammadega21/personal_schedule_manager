-- DropForeignKey
ALTER TABLE "tasks" DROP CONSTRAINT "tasks_category_id_fkey";

-- AlterTable
ALTER TABLE "schedule_occurrences" ADD COLUMN     "duration_minutes" INTEGER NOT NULL DEFAULT 60,
ADD COLUMN     "flexibility" "ScheduleFlexibility" NOT NULL DEFAULT 'flexible',
ADD COLUMN     "priority" "TaskPriority" NOT NULL DEFAULT 'normal',
ADD COLUMN     "timezone" VARCHAR(64) NOT NULL DEFAULT 'Asia/Jakarta';

-- AlterTable
ALTER TABLE "schedule_templates" ADD COLUMN     "generated_until" DATE;

-- AlterTable
ALTER TABLE "tasks" ADD COLUMN     "archived_at" TIMESTAMPTZ(6);

-- AlterTable
ALTER TABLE "user_preferences" ALTER COLUMN "active_start" SET DEFAULT '07:00:00'::time,
ALTER COLUMN "active_end" SET DEFAULT '22:00:00'::time;

-- AddForeignKey
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Check constraints for Phase 3 data integrity
ALTER TABLE "tasks"
ADD CONSTRAINT "tasks_duration_check"
CHECK ("estimated_duration_minutes" IS NULL OR "estimated_duration_minutes" > 0);

ALTER TABLE "schedule_occurrences"
ADD CONSTRAINT "schedule_occurrences_duration_check"
CHECK ("duration_minutes" > 0);
