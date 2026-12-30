import { describe, expect, it } from "vitest";
import { createTaskSchema, updateTaskSchema } from "./tasks.schema.js";
import {
  addDaysToDateOnly,
  computeDurationMinutes,
  getIsoWeekday,
  isValidDateOnly,
  localDateTimeToUtc
} from "../../shared/time.js";
import { computeMatchingDates } from "../schedule-templates/schedule-templates.service.js";
import { createTemplateSchema } from "../schedule-templates/schedule-templates.schema.js";

describe("task validation schemas", () => {
  it("trims valid title and applies defaults", () => {
    const parsed = createTaskSchema.safeParse({
      title: "  Belajar React.js  "
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.title).toBe("Belajar React.js");
      expect(parsed.data.priority).toBe("normal");
      expect(parsed.data.flexibility).toBe("flexible");
    }
  });

  it("rejects empty or whitespace-only title", () => {
    expect(createTaskSchema.safeParse({ title: "" }).success).toBe(false);
    expect(createTaskSchema.safeParse({ title: "   " }).success).toBe(false);
  });

  it("rejects non-positive and non-integer durations", () => {
    expect(
      createTaskSchema.safeParse({ title: "Olahraga", estimatedDurationMinutes: 0 }).success
    ).toBe(false);
    expect(
      createTaskSchema.safeParse({ title: "Olahraga", estimatedDurationMinutes: -15 }).success
    ).toBe(false);
    expect(
      createTaskSchema.safeParse({ title: "Olahraga", estimatedDurationMinutes: 45.5 }).success
    ).toBe(false);
  });

  it("keeps priority and flexibility strictly validated and separate", () => {
    expect(
      createTaskSchema.safeParse({ title: "Kuliah", priority: "urgent" }).success
    ).toBe(false);
    expect(
      createTaskSchema.safeParse({ title: "Kuliah", flexibility: "critical" }).success
    ).toBe(false);
    const valid = createTaskSchema.safeParse({
      title: "Kuliah",
      priority: "critical",
      flexibility: "fixed"
    });
    expect(valid.success).toBe(true);
  });

  it("validates scheduled mode date and time range", () => {
    expect(
      createTaskSchema.safeParse({
        title: "Rapat",
        schedule: {
          mode: "scheduled",
          date: "2026-02-30",
          startTime: "09:00",
          endTime: "10:00"
        }
      }).success
    ).toBe(false);

    expect(
      createTaskSchema.safeParse({
        title: "Rapat",
        schedule: {
          mode: "scheduled",
          date: "2026-12-31",
          startTime: "10:00",
          endTime: "09:00"
        }
      }).success
    ).toBe(false);

    expect(
      createTaskSchema.safeParse({
        title: "Rapat",
        schedule: {
          mode: "scheduled",
          date: "2026-12-31",
          startTime: "13:00",
          endTime: "14:30"
        }
      }).success
    ).toBe(true);
  });

  it("rejects empty update payload", () => {
    expect(updateTaskSchema.safeParse({}).success).toBe(false);
  });
});

describe("time and recurrence utilities", () => {
  it("validates calendar dates properly", () => {
    expect(isValidDateOnly("2026-12-31")).toBe(true);
    expect(isValidDateOnly("2026-02-29")).toBe(false);
    expect(isValidDateOnly("2024-02-29")).toBe(true);
    expect(isValidDateOnly("2026-13-01")).toBe(false);
  });

  it("converts Asia/Jakarta local date-time to UTC accurately", () => {
    const utc = localDateTimeToUtc("2026-12-31", "08:00", "Asia/Jakarta");
    expect(utc.toISOString()).toBe("2026-12-31T01:00:00.000Z");
  });

  it("computes ISO weekday 1 (Monday) through 7 (Sunday)", () => {
    // 2026-12-28 is Monday
    expect(getIsoWeekday("2026-12-28")).toBe(1);
    expect(getIsoWeekday("2026-12-29")).toBe(2);
    expect(getIsoWeekday("2026-12-30")).toBe(3);
    expect(getIsoWeekday("2026-12-31")).toBe(4);
    expect(getIsoWeekday("2027-01-01")).toBe(5);
    expect(getIsoWeekday("2027-01-02")).toBe(6);
    expect(getIsoWeekday("2027-01-03")).toBe(7);
  });

  it("computes matching dates across all selected ISO weekdays and clamps range", () => {
    const monToSun = computeMatchingDates({
      startsOn: "2026-12-28",
      endsOn: "2027-01-03",
      isoWeekdays: [1, 2, 3, 4, 5, 6, 7],
      fromDate: "2026-12-28",
      toDate: "2027-01-10"
    });
    expect(monToSun).toEqual([
      "2026-12-28",
      "2026-12-29",
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
      "2027-01-03"
    ]);

    const weekdaysOnly = computeMatchingDates({
      startsOn: "2026-12-28",
      endsOn: null,
      isoWeekdays: [1, 2, 3, 4, 5],
      fromDate: "2026-12-28",
      toDate: addDaysToDateOnly("2026-12-28", 6)
    });
    expect(weekdaysOnly).toEqual([
      "2026-12-28",
      "2026-12-29",
      "2026-12-30",
      "2026-12-31",
      "2027-01-01"
    ]);
  });

  it("computes duration minutes between times", () => {
    expect(computeDurationMinutes("08:00", "12:00")).toBe(240);
    expect(computeDurationMinutes("13:15", "14:00")).toBe(45);
  });

  it("validates template requires at least one repeat day and valid date/time range", () => {
    const base = {
      taskId: "11111111-1111-4111-8111-111111111111",
      localStartTime: "08:00",
      localEndTime: "09:00",
      startsOn: "2026-12-30",
      isoWeekdays: [1, 3, 5]
    };

    expect(createTemplateSchema.safeParse(base).success).toBe(true);
    expect(createTemplateSchema.safeParse({ ...base, isoWeekdays: [] }).success).toBe(false);
    expect(createTemplateSchema.safeParse({ ...base, isoWeekdays: [8] }).success).toBe(false);
    expect(createTemplateSchema.safeParse({ ...base, endsOn: "2026-12-29" }).success).toBe(false);
    expect(
      createTemplateSchema.safeParse({ ...base, localStartTime: "10:00", localEndTime: "09:00" })
        .success
    ).toBe(false);
  });
});

