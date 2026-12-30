import { describe, expect, it } from "vitest";
import {
  addMinutesToTime,
  computeMinutesBetweenTimes,
  formatDuration,
  formatTimeDot,
  formatWeekdaysSummary,
  previewUpcomingDates
} from "./formatters";

describe("formatters", () => {
  it("formats durations in Indonesian cleanly", () => {
    expect(formatDuration(45)).toBe("45 menit");
    expect(formatDuration(60)).toBe("1 jam");
    expect(formatDuration(90)).toBe("1 jam 30 menit");
    expect(formatDuration(null)).toBe("—");
  });

  it("formats 24-hour time with dot separator", () => {
    expect(formatTimeDot("08:00")).toBe("08.00");
    expect(formatTimeDot("19:30")).toBe("19.30");
  });

  it("summarizes ISO weekday arrays", () => {
    expect(formatWeekdaysSummary([1, 2, 3, 4, 5])).toBe("Senin–Jumat");
    expect(formatWeekdaysSummary([1, 2, 3, 4, 5, 6, 7])).toBe("Setiap hari");
    expect(formatWeekdaysSummary([1, 3, 5])).toBe("Senin/Rabu/Jumat");
  });

  it("adds minutes and computes intervals safely", () => {
    expect(addMinutesToTime("08:00", 90)).toBe("09:30");
    expect(computeMinutesBetweenTimes("08:00", "12:00")).toBe(240);
  });

  it("previews upcoming matching dates respecting end date", () => {
    const dates = previewUpcomingDates("2099-01-05", "2099-01-11", [1, 3, 5], "Asia/Jakarta", 5);
    expect(dates).toEqual(["2099-01-05", "2099-01-07", "2099-01-09"]);
  });
});

