import { describe, expect, it } from "vitest";
import {
  addDaysDateStr,
  formatWeekRangeLabel,
  getMondayDateStr,
  timeStrToMinutes
} from "./date-utils";

describe("calendar date-utils", () => {
  it("adds days across month and year boundaries", () => {
    expect(addDaysDateStr("2026-12-30", 3)).toBe("2027-01-02");
    expect(addDaysDateStr("2027-01-02", -3)).toBe("2026-12-30");
  });

  it("computes Monday of the ISO week", () => {
    expect(getMondayDateStr("2026-12-30")).toBe("2026-12-28"); // Wed -> Mon
    expect(getMondayDateStr("2027-01-03")).toBe("2026-12-28"); // Sun -> Mon
  });

  it("converts HH:mm to minutes", () => {
    expect(timeStrToMinutes("07:30")).toBe(450);
    expect(timeStrToMinutes("22:00")).toBe(1320);
  });

  it("formats week range labels across years", () => {
    expect(formatWeekRangeLabel("2026-12-28", "2027-01-03")).toBe("28 Des 2026 – 03 Jan 2027");
  });
});

