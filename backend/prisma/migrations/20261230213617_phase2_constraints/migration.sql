ALTER TABLE "template_days"
ADD CONSTRAINT "template_days_iso_weekday_check"
CHECK ("iso_weekday" BETWEEN 1 AND 7);

ALTER TABLE "schedule_templates"
ADD CONSTRAINT "schedule_templates_time_check"
CHECK ("local_end_time" > "local_start_time");

ALTER TABLE "schedule_templates"
ADD CONSTRAINT "schedule_templates_date_check"
CHECK ("ends_on" IS NULL OR "ends_on" >= "starts_on");

ALTER TABLE "schedule_templates"
ADD CONSTRAINT "schedule_templates_duration_check"
CHECK ("duration_minutes" > 0);

ALTER TABLE "schedule_occurrences"
ADD CONSTRAINT "schedule_occurrences_interval_check"
CHECK ("planned_end_at" > "planned_start_at");

ALTER TABLE "schedule_occurrences"
ADD CONSTRAINT "schedule_occurrences_version_check"
CHECK ("version" >= 1);
