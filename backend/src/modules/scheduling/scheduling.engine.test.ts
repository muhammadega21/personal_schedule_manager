import { describe, expect, it } from "vitest";
import { localDateTimeToUtc } from "../../shared/time.js";
import {
  annotateScheduleConflicts,
  detectConflicts,
  findAvailableSlots,
  getActiveWindowForDate,
  intervalsOverlap,
  isImmovableOccurrence
} from "./scheduling.engine.js";
import type { EngineOccurrence, EnginePreferences } from "./scheduling.types.js";

const defaultPrefs: EnginePreferences = {
  timezone: "Asia/Jakarta",
  activeStart: "07:00",
  activeEnd: "22:00",
  activeDays: [1, 2, 3, 4, 5], // Mon–Fri
  bufferMinutes: 15
};

function makeOcc(overrides: Partial<EngineOccurrence> & { id: string; date: string; start: string; end: string }): EngineOccurrence {
  const tz = overrides.timezone ?? "Asia/Jakarta";
  const plannedStartAt = localDateTimeToUtc(overrides.date, overrides.start, tz);
  const plannedEndAt = localDateTimeToUtc(overrides.date, overrides.end, tz);
  return {
    id: overrides.id,
    taskId: overrides.taskId ?? `task-${overrides.id}`,
    title: overrides.title ?? `Activity ${overrides.id}`,
    scheduleDate: overrides.date,
    plannedStartAt,
    plannedEndAt,
    durationMinutes:
      overrides.durationMinutes ?? Math.round((plannedEndAt.getTime() - plannedStartAt.getTime()) / 60000),
    priority: overrides.priority ?? "normal",
    flexibility: overrides.flexibility ?? "flexible",
    status: overrides.status ?? "scheduled",
    timezone: tz
  };
}

describe("scheduling engine domain rules", () => {
  it("SCHED-01: touching boundaries do not overlap", () => {
    const a = {
      startMs: localDateTimeToUtc("2026-12-30", "08:00", "Asia/Jakarta").getTime(),
      endMs: localDateTimeToUtc("2026-12-30", "09:00", "Asia/Jakarta").getTime()
    };
    const b = {
      startMs: localDateTimeToUtc("2026-12-30", "09:00", "Asia/Jakarta").getTime(),
      endMs: localDateTimeToUtc("2026-12-30", "10:00", "Asia/Jakarta").getTime()
    };
    expect(intervalsOverlap(a, b)).toBe(false);
    expect(
      detectConflicts(b, [makeOcc({ id: "a", date: "2026-12-30", start: "08:00", end: "09:00" })])
    ).toHaveLength(0);
  });

  it("SCHED-02: overlapping intervals are detected with overlap minutes", () => {
    const existing = makeOcc({ id: "a", date: "2026-12-30", start: "08:00", end: "09:30" });
    const candidate = {
      startMs: localDateTimeToUtc("2026-12-30", "09:00", "Asia/Jakarta").getTime(),
      endMs: localDateTimeToUtc("2026-12-30", "10:00", "Asia/Jakarta").getTime()
    };
    const conflicts = detectConflicts(candidate, [existing]);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0]?.overlapMinutes).toBe(30);
  });

  it("SCHED-03 & SCHED-07: fixed, completed, and in_progress occurrences are immovable", () => {
    expect(isImmovableOccurrence({ flexibility: "fixed", status: "scheduled" })).toBe(true);
    expect(isImmovableOccurrence({ flexibility: "flexible", status: "completed" })).toBe(true);
    expect(isImmovableOccurrence({ flexibility: "flexible", status: "in_progress" })).toBe(true);
    expect(isImmovableOccurrence({ flexibility: "flexible", status: "scheduled" })).toBe(false);
  });

  it("SCHED-04: finds valid slot when requested flexible slot is occupied", () => {
    const existing = [
      makeOcc({
        id: "kuliah",
        title: "Kuliah Sistem Informasi",
        date: "2026-12-30", // Wednesday (active)
        start: "08:00",
        end: "12:00",
        flexibility: "fixed",
        priority: "critical"
      }),
      makeOcc({
        id: "rapat",
        title: "Rapat Proyek",
        date: "2026-12-30",
        start: "13:00",
        end: "14:00",
        flexibility: "flexible"
      })
    ];

    const result = findAvailableSlots({
      durationMinutes: 60,
      startDate: "2026-12-30",
      searchWindowDays: 0,
      requestedStartTime: "13:00",
      preferences: defaultPrefs,
      existingOccurrences: existing
    });

    expect(result.status).toBe("ok");
    if (result.status === "ok") {
      expect(result.candidates.length).toBeGreaterThan(0);
      for (const candidate of result.candidates) {
        const candInterval = {
          startMs: new Date(candidate.plannedStartAt).getTime(),
          endMs: new Date(candidate.plannedEndAt).getTime()
        };
        expect(detectConflicts(candInterval, existing)).toHaveLength(0);
      }
      // Best slot should respect 15-minute buffer around 13:00-14:00 -> e.g., 14:15-15:15
      expect(result.candidates[0]?.startTime).toBe("14:15");
    }
  });

  it("SCHED-05: returns no_valid_slot when remaining active window is shorter than duration", () => {
    const existing = [
      makeOcc({
        id: "long",
        date: "2026-12-30",
        start: "07:00",
        end: "21:00",
        flexibility: "fixed"
      })
    ];

    const result = findAvailableSlots({
      durationMinutes: 120,
      startDate: "2026-12-30",
      searchWindowDays: 0,
      preferences: defaultPrefs,
      existingOccurrences: existing
    });

    expect(result.status).toBe("no_valid_slot");
    if (result.status === "no_valid_slot") {
      expect(result.reasons).toContain("insufficient_duration");
    }
  });

  it("SCHED-06: rejects candidate when buffer time cannot be satisfied", () => {
    // Active window 07:00–10:00, occupied 07:00–08:00 and 09:00–10:00 -> 60 min raw gap, but 15 min buffer on each side leaves only 30 min
    const existing = [
      makeOcc({ id: "a", date: "2026-12-30", start: "07:00", end: "08:00", flexibility: "fixed" }),
      makeOcc({ id: "b", date: "2026-12-30", start: "09:00", end: "10:00", flexibility: "fixed" })
    ];

    const result = findAvailableSlots({
      durationMinutes: 60,
      startDate: "2026-12-30",
      searchWindowDays: 0,
      preferences: { ...defaultPrefs, activeStart: "07:00", activeEnd: "10:00", bufferMinutes: 15 },
      existingOccurrences: existing
    });

    expect(result.status).toBe("no_valid_slot");
    if (result.status === "no_valid_slot") {
      expect(result.reasons).toContain("buffer_unavailable");
    }
  });

  it("SCHED-08: handles Asia/Jakarta local date boundaries cleanly", () => {
    // 2026-12-30 23:00 WIB = 2026-12-30 16:00 UTC; 2026-12-31 01:00 WIB = 2026-12-30 18:00 UTC
    const wibStart = localDateTimeToUtc("2026-12-30", "23:00", "Asia/Jakarta");
    const wibNextDay = localDateTimeToUtc("2026-12-31", "01:00", "Asia/Jakarta");
    expect(wibNextDay.getTime() - wibStart.getTime()).toBe(2 * 60 * 60 * 1000);
    expect(wibStart.toISOString()).toBe("2026-12-30T16:00:00.000Z");
    expect(wibNextDay.toISOString()).toBe("2026-12-30T18:00:00.000Z");
  });

  it("SCHED-09: excludes slots beyond deadline", () => {
    const result = findAvailableSlots({
      durationMinutes: 60,
      startDate: "2026-12-30",
      deadlineDate: "2026-12-29", // already passed
      preferences: defaultPrefs,
      existingOccurrences: []
    });

    expect(result.status).toBe("no_valid_slot");
    if (result.status === "no_valid_slot") {
      expect(result.reasons).toContain("past_deadline");
    }
  });

  it("respects inactive days unless allowOutsideActiveHours is true", () => {
    // 2027-01-02 is Saturday (ISO 6), not in [1..5]
    expect(getActiveWindowForDate("2027-01-02", defaultPrefs)).toBeNull();

    const blocked = findAvailableSlots({
      durationMinutes: 60,
      startDate: "2027-01-02",
      searchWindowDays: 0,
      preferences: defaultPrefs,
      existingOccurrences: []
    });
    expect(blocked.status).toBe("no_valid_slot");

    const allowed = findAvailableSlots({
      durationMinutes: 60,
      startDate: "2027-01-02",
      searchWindowDays: 0,
      allowOutsideActiveHours: true,
      preferences: defaultPrefs,
      existingOccurrences: []
    });
    expect(allowed.status).toBe("ok");
  });

  it("ignores postponed and skipped occurrences when checking conflicts", () => {
    const skipped = makeOcc({
      id: "s",
      date: "2026-12-30",
      start: "09:00",
      end: "10:00",
      status: "skipped"
    });
    const postponed = makeOcc({
      id: "p",
      date: "2026-12-30",
      start: "09:00",
      end: "10:00",
      status: "postponed"
    });
    const candidate = {
      startMs: localDateTimeToUtc("2026-12-30", "09:00", "Asia/Jakarta").getTime(),
      endMs: localDateTimeToUtc("2026-12-30", "10:00", "Asia/Jakarta").getTime()
    };
    expect(detectConflicts(candidate, [skipped, postponed])).toHaveLength(0);
  });

  it("annotates mutual conflicts symmetrically", () => {
    const occA = makeOcc({ id: "a", date: "2026-12-30", start: "10:00", end: "11:30" });
    const occB = makeOcc({ id: "b", date: "2026-12-30", start: "11:00", end: "12:00" });
    const occC = makeOcc({ id: "c", date: "2026-12-30", start: "12:00", end: "13:00" });
    const map = annotateScheduleConflicts([occA, occB, occC]);
    expect(map.get("a")).toEqual(["b"]);
    expect(map.get("b")).toEqual(["a"]);
    expect(map.get("c")).toBeUndefined();
  });
});

