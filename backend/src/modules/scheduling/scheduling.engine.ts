import {
  addDaysToDateOnly,
  compareDateOnly,
  getIsoWeekday,
  isValidDateOnly,
  isValidTimeZone,
  localDateTimeToUtc,
  timeToMinutes
} from "../../shared/time.js";
import type {
  ConflictDetail,
  EngineOccurrence,
  EnginePreferences,
  FindSlotsInput,
  FindSlotsResult,
  SlotCandidate,
  SlotRejectionReason,
  TimeInterval
} from "./scheduling.types.js";

const MS_PER_MINUTE = 60_000;

/**
 * Centralized rule-based scoring weights.
 * Hard constraints are always enforced BEFORE scoring is evaluated.
 */
export const SCORING_WEIGHTS = {
  sameDayBonus: 40,
  dayDistancePenaltyPerDay: 8,
  requestedTimeMatchBonus: 45,
  requestedTimePenaltyPerHour: 12,
  preferredWindowBonus: 12,
  bufferComfortBonus: 2,
  criticalUrgencyBonus: 8
} as const;

export const DEFAULT_SEARCH_WINDOW_DAYS = 7;

/**
 * Half-open interval overlap check: [startA, endA) ∩ [startB, endB) ≠ ∅.
 * Touching boundaries (A ends at 09:00, B starts at 09:00) do NOT overlap.
 */
export function intervalsOverlap(a: TimeInterval, b: TimeInterval): boolean {
  return a.startMs < b.endMs && b.startMs < a.endMs;
}

export function getOverlapMinutes(a: TimeInterval, b: TimeInterval): number {
  if (!intervalsOverlap(a, b)) return 0;
  return Math.round((Math.min(a.endMs, b.endMs) - Math.max(a.startMs, b.startMs)) / MS_PER_MINUTE);
}

/**
 * Fixed, Completed, and In Progress occurrences must NEVER be moved automatically by the engine.
 */
export function isImmovableOccurrence(
  occurrence: Pick<EngineOccurrence, "flexibility" | "status">
): boolean {
  return (
    occurrence.flexibility === "fixed" ||
    occurrence.status === "completed" ||
    occurrence.status === "in_progress"
  );
}

/**
 * Scheduled, In Progress, and Completed occurrences occupy exclusive time slots.
 * Postponed and Skipped occurrences do not block new placements.
 */
export function isOccupyingOccurrence(occurrence: Pick<EngineOccurrence, "status">): boolean {
  return (
    occurrence.status === "scheduled" ||
    occurrence.status === "in_progress" ||
    occurrence.status === "completed"
  );
}

export function mergeIntervals(intervals: TimeInterval[]): TimeInterval[] {
  if (intervals.length <= 1) return intervals.slice();
  const sorted = intervals
    .filter((interval) => interval.endMs > interval.startMs)
    .sort((a, b) => a.startMs - b.startMs || a.endMs - b.endMs);

  const merged: TimeInterval[] = [];
  for (const current of sorted) {
    const last = merged[merged.length - 1];
    if (!last || current.startMs > last.endMs) {
      merged.push({ ...current });
    } else {
      last.endMs = Math.max(last.endMs, current.endMs);
    }
  }
  return merged;
}

export function subtractIntervals(window: TimeInterval, blocked: TimeInterval[]): TimeInterval[] {
  const merged = mergeIntervals(blocked);
  const free: TimeInterval[] = [];
  let cursor = window.startMs;

  for (const block of merged) {
    if (block.endMs <= cursor) continue;
    if (block.startMs >= window.endMs) break;
    if (block.startMs > cursor) {
      free.push({ startMs: cursor, endMs: block.startMs });
    }
    cursor = Math.max(cursor, block.endMs);
  }

  if (cursor < window.endMs) {
    free.push({ startMs: cursor, endMs: window.endMs });
  }
  return free;
}

export function getActiveWindowForDate(
  dateStr: string,
  preferences: EnginePreferences
): TimeInterval | null {
  if (!isValidDateOnly(dateStr) || !isValidTimeZone(preferences.timezone)) {
    return null;
  }
  const isoDay = getIsoWeekday(dateStr);
  if (!preferences.activeDays.includes(isoDay)) {
    return null;
  }
  if (timeToMinutes(preferences.activeEnd) <= timeToMinutes(preferences.activeStart)) {
    return null;
  }
  const start = localDateTimeToUtc(dateStr, preferences.activeStart, preferences.timezone);
  const end = localDateTimeToUtc(dateStr, preferences.activeEnd, preferences.timezone);
  return { startMs: start.getTime(), endMs: end.getTime() };
}

export function formatTimeInTimeZone(utcMs: number, timeZone: string): string {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  });
  return formatter.format(new Date(utcMs));
}

export function detectConflicts(
  candidate: TimeInterval,
  existingOccurrences: EngineOccurrence[],
  options?: { excludeOccurrenceId?: string }
): ConflictDetail[] {
  const conflicts: ConflictDetail[] = [];

  for (const occ of existingOccurrences) {
    if (options?.excludeOccurrenceId && occ.id === options.excludeOccurrenceId) {
      continue;
    }
    if (!isOccupyingOccurrence(occ)) {
      continue;
    }
    const occInterval: TimeInterval = {
      startMs: occ.plannedStartAt.getTime(),
      endMs: occ.plannedEndAt.getTime()
    };
    const overlapMinutes = getOverlapMinutes(candidate, occInterval);
    if (overlapMinutes > 0) {
      conflicts.push({
        occurrenceId: occ.id,
        taskId: occ.taskId,
        title: occ.title,
        scheduleDate: occ.scheduleDate,
        plannedStartAt: occ.plannedStartAt.toISOString(),
        plannedEndAt: occ.plannedEndAt.toISOString(),
        flexibility: occ.flexibility,
        status: occ.status,
        isImmovable: isImmovableOccurrence(occ),
        overlapMinutes
      });
    }
  }

  return conflicts.sort(
    (a, b) => new Date(a.plannedStartAt).getTime() - new Date(b.plannedStartAt).getTime()
  );
}

/**
 * Annotates a list of occurrences with mutual conflict flags for Calendar display.
 */
export function annotateScheduleConflicts(
  occurrences: EngineOccurrence[]
): Map<string, string[]> {
  const conflictMap = new Map<string, string[]>();
  const active = occurrences.filter(isOccupyingOccurrence);

  for (let i = 0; i < active.length; i += 1) {
    const a = active[i]!;
    const intA: TimeInterval = {
      startMs: a.plannedStartAt.getTime(),
      endMs: a.plannedEndAt.getTime()
    };
    for (let j = i + 1; j < active.length; j += 1) {
      const b = active[j]!;
      const intB: TimeInterval = {
        startMs: b.plannedStartAt.getTime(),
        endMs: b.plannedEndAt.getTime()
      };
      if (intervalsOverlap(intA, intB)) {
        const listA = conflictMap.get(a.id) ?? [];
        listA.push(b.id);
        conflictMap.set(a.id, listA);

        const listB = conflictMap.get(b.id) ?? [];
        listB.push(a.id);
        conflictMap.set(b.id, listB);
      }
    }
  }

  return conflictMap;
}

function getDeadlineEndMs(deadlineDate: string | null | undefined, timeZone: string): number | null {
  if (!deadlineDate) return null;
  // Inclusive end of deadline calendar date: start of next local day
  const nextDay = addDaysToDateOnly(deadlineDate, 1);
  return localDateTimeToUtc(nextDay, "00:00", timeZone).getTime();
}

function scoreCandidateSlot(params: {
  candidate: TimeInterval;
  dayOffset: number;
  requestedStartMs: number | null;
  activeWindow: TimeInterval;
  rawOccupied: TimeInterval[];
  bufferMinutes: number;
  priority: FindSlotsInput["priority"];
}): { score: number; reasons: string[] } {
  let score = 100;
  const reasons: string[] = [];

  if (params.dayOffset === 0) {
    score += SCORING_WEIGHTS.sameDayBonus;
    reasons.push("Tersedia pada hari yang diminta.");
  } else {
    score -= params.dayOffset * SCORING_WEIGHTS.dayDistancePenaltyPerDay;
    reasons.push(`Tersedia ${params.dayOffset} hari setelah tanggal awal.`);
  }

  if (params.requestedStartMs !== null) {
    const diffHours = Math.abs(params.candidate.startMs - params.requestedStartMs) / (60 * MS_PER_MINUTE);
    if (diffHours < 0.01) {
      score += SCORING_WEIGHTS.requestedTimeMatchBonus;
      reasons.push("Sesuai dengan jam mulai yang diminta.");
    } else {
      score -= Math.round(diffHours * SCORING_WEIGHTS.requestedTimePenaltyPerHour);
      reasons.push("Slot terdekat dari waktu yang diminta.");
    }
  }

  // Prefer earlier half of active window modestly (avoid pushing tasks too late unnecessarily)
  const windowDuration = Math.max(1, params.activeWindow.endMs - params.activeWindow.startMs);
  const relPos = (params.candidate.startMs - params.activeWindow.startMs) / windowDuration;
  if (relPos <= 0.6) {
    score += SCORING_WEIGHTS.preferredWindowBonus;
    reasons.push("Berada dalam jam aktif utama.");
  }

  // Extra breathing room bonus beyond minimum buffer
  if (params.bufferMinutes > 0) {
    const extraBufferMs = params.bufferMinutes * 2 * MS_PER_MINUTE;
    const expanded: TimeInterval = {
      startMs: params.candidate.startMs - extraBufferMs,
      endMs: params.candidate.endMs + extraBufferMs
    };
    const comfortable = !params.rawOccupied.some((occ) => intervalsOverlap(expanded, occ));
    if (comfortable) {
      score += SCORING_WEIGHTS.bufferComfortBonus;
      reasons.push("Memiliki jeda ekstra di sekitar aktivitas.");
    }
  }

  if (params.priority === "critical" && params.dayOffset === 0) {
    score += SCORING_WEIGHTS.criticalUrgencyBonus;
  }

  return { score: Math.round(score), reasons };
}

function buildNoSlotMessage(reasons: SlotRejectionReason[]): string {
  if (reasons.includes("invalid_timezone")) {
    return "Zona waktu IANA tidak valid.";
  }
  if (reasons.includes("invalid_duration")) {
    return "Durasi aktivitas harus berupa angka positif.";
  }
  if (reasons.includes("past_deadline")) {
    return "Tidak ada slot valid sebelum tenggat waktu.";
  }
  if (reasons.includes("buffer_unavailable")) {
    return "Tidak ada slot yang cukup setelah memperhitungkan buffer waktu antaraktivitas.";
  }
  if (reasons.includes("insufficient_duration")) {
    return "Durasi ruang kosong pada jam aktif tidak mencukupi untuk aktivitas ini.";
  }
  if (reasons.includes("inactive_day")) {
    return "Rentang pencarian berada di luar hari aktif Anda.";
  }
  return "Tidak ada slot waktu yang memenuhi seluruh batasan jadwal.";
}

/**
 * Deterministic rule-based slot search.
 * Hard constraints are filtered BEFORE soft scoring.
 */
export function findAvailableSlots(input: FindSlotsInput): FindSlotsResult {
  const { preferences } = input;
  const searchWindowDays = input.searchWindowDays ?? DEFAULT_SEARCH_WINDOW_DAYS;
  const stepMinutes = Math.max(5, input.stepMinutes ?? 15);
  const maxResults = Math.max(1, input.maxResults ?? 5);
  const searchedFrom = input.startDate;
  let searchedTo = addDaysToDateOnly(input.startDate, Math.max(0, searchWindowDays));

  if (input.deadlineDate && compareDateOnly(input.deadlineDate, searchedTo) < 0) {
    searchedTo = input.deadlineDate;
  }

  if (!isValidTimeZone(preferences.timezone)) {
    return {
      status: "no_valid_slot",
      candidates: [],
      searchedFrom,
      searchedTo,
      reasons: ["invalid_timezone"],
      message: buildNoSlotMessage(["invalid_timezone"])
    };
  }

  if (!Number.isInteger(input.durationMinutes) || input.durationMinutes <= 0) {
    return {
      status: "no_valid_slot",
      candidates: [],
      searchedFrom,
      searchedTo,
      reasons: ["invalid_duration"],
      message: buildNoSlotMessage(["invalid_duration"])
    };
  }

  if (compareDateOnly(searchedFrom, searchedTo) > 0) {
    return {
      status: "no_valid_slot",
      candidates: [],
      searchedFrom,
      searchedTo,
      reasons: ["past_deadline"],
      message: buildNoSlotMessage(["past_deadline"])
    };
  }

  const durationMs = input.durationMinutes * MS_PER_MINUTE;
  const bufferMs = Math.max(0, preferences.bufferMinutes) * MS_PER_MINUTE;
  const stepMs = stepMinutes * MS_PER_MINUTE;
  const deadlineEndMs = getDeadlineEndMs(input.deadlineDate, preferences.timezone);

  const occupying = input.existingOccurrences.filter(
    (occ) =>
      isOccupyingOccurrence(occ) &&
      (!input.excludeOccurrenceId || occ.id !== input.excludeOccurrenceId)
  );
  const rawOccupiedIntervals: TimeInterval[] = occupying.map((occ) => ({
    startMs: occ.plannedStartAt.getTime(),
    endMs: occ.plannedEndAt.getTime()
  }));
  const bufferedOccupiedIntervals: TimeInterval[] = rawOccupiedIntervals.map((interval) => ({
    startMs: interval.startMs - bufferMs,
    endMs: interval.endMs + bufferMs
  }));

  const rejectionReasons = new Set<SlotRejectionReason>();
  const candidates: SlotCandidate[] = [];

  for (let dayOffset = 0; dayOffset <= searchWindowDays; dayOffset += 1) {
    const dateStr = addDaysToDateOnly(input.startDate, dayOffset);
    if (compareDateOnly(dateStr, searchedTo) > 0) {
      break;
    }

    let activeWindow = getActiveWindowForDate(dateStr, preferences);
    if (!activeWindow) {
      if (input.allowOutsideActiveHours) {
        activeWindow = {
          startMs: localDateTimeToUtc(dateStr, "00:00", preferences.timezone).getTime(),
          endMs: localDateTimeToUtc(
            addDaysToDateOnly(dateStr, 1),
            "00:00",
            preferences.timezone
          ).getTime()
        };
      } else {
        rejectionReasons.add("inactive_day");
        continue;
      }
    }

    const effectiveWindowEndMs =
      deadlineEndMs !== null ? Math.min(activeWindow.endMs, deadlineEndMs) : activeWindow.endMs;
    if (effectiveWindowEndMs <= activeWindow.startMs) {
      rejectionReasons.add("past_deadline");
      continue;
    }

    const effectiveWindow: TimeInterval = {
      startMs: activeWindow.startMs,
      endMs: effectiveWindowEndMs
    };

    const rawGaps = subtractIntervals(effectiveWindow, rawOccupiedIntervals);
    const bufferedGaps = subtractIntervals(effectiveWindow, bufferedOccupiedIntervals);

    const fitsWithoutBuffer = rawGaps.some((gap) => gap.endMs - gap.startMs >= durationMs);
    const fitsWithBuffer = bufferedGaps.some((gap) => gap.endMs - gap.startMs >= durationMs);

    if (!fitsWithBuffer) {
      if (fitsWithoutBuffer && bufferMs > 0) {
        rejectionReasons.add("buffer_unavailable");
      } else {
        rejectionReasons.add("insufficient_duration");
      }
      continue;
    }

    const requestedStartMs = input.requestedStartTime
      ? localDateTimeToUtc(dateStr, input.requestedStartTime, preferences.timezone).getTime()
      : null;

    const dayStartSet = new Set<number>();

    for (const gap of bufferedGaps) {
      if (gap.endMs - gap.startMs < durationMs) continue;

      // Always consider the exact start of the gap
      dayStartSet.add(gap.startMs);

      // Consider exact requested time if it fits inside this gap
      if (
        requestedStartMs !== null &&
        requestedStartMs >= gap.startMs &&
        requestedStartMs + durationMs <= gap.endMs
      ) {
        dayStartSet.add(requestedStartMs);
      }

      // Add stepped slots for fine-grained choices (cap per day to keep deterministic and fast)
      const alignedStart = Math.ceil(gap.startMs / stepMs) * stepMs;
      for (
        let startMs = alignedStart;
        startMs + durationMs <= gap.endMs && dayStartSet.size < 48;
        startMs += stepMs
      ) {
        dayStartSet.add(startMs);
      }
    }

    const dayCandidates: SlotCandidate[] = [];
    for (const startMs of dayStartSet) {
      const candidate: TimeInterval = { startMs, endMs: startMs + durationMs };
      // Double-check hard constraints explicitly
      if (deadlineEndMs !== null && candidate.endMs > deadlineEndMs) {
        rejectionReasons.add("past_deadline");
        continue;
      }
      if (candidate.startMs < effectiveWindow.startMs || candidate.endMs > effectiveWindow.endMs) {
        rejectionReasons.add("outside_active_hours");
        continue;
      }
      if (rawOccupiedIntervals.some((occ) => intervalsOverlap(candidate, occ))) {
        rejectionReasons.add("overlaps_existing");
        continue;
      }

      const { score, reasons } = scoreCandidateSlot({
        candidate,
        dayOffset,
        requestedStartMs,
        activeWindow: effectiveWindow,
        rawOccupied: rawOccupiedIntervals,
        bufferMinutes: preferences.bufferMinutes,
        priority: input.priority
      });

      dayCandidates.push({
        scheduleDate: dateStr,
        startTime: formatTimeInTimeZone(candidate.startMs, preferences.timezone),
        endTime: formatTimeInTimeZone(candidate.endMs, preferences.timezone),
        plannedStartAt: new Date(candidate.startMs).toISOString(),
        plannedEndAt: new Date(candidate.endMs).toISOString(),
        durationMinutes: input.durationMinutes,
        timezone: preferences.timezone,
        score,
        disruptionCostMinutes:
          requestedStartMs === null
            ? dayOffset * 24 * 60
            : Math.round(Math.abs(candidate.startMs - requestedStartMs) / MS_PER_MINUTE),
        reasons
      });
    }

    // Keep best 3 candidates per day so multi-day options stay balanced
    dayCandidates.sort(
      (a, b) =>
        b.score - a.score ||
        new Date(a.plannedStartAt).getTime() - new Date(b.plannedStartAt).getTime()
    );
    candidates.push(...dayCandidates.slice(0, 3));
  }

  if (candidates.length === 0) {
    const reasons = Array.from(rejectionReasons);
    return {
      status: "no_valid_slot",
      candidates: [],
      searchedFrom,
      searchedTo,
      reasons,
      message: buildNoSlotMessage(reasons)
    };
  }

  candidates.sort(
    (a, b) =>
      b.score - a.score ||
      a.disruptionCostMinutes - b.disruptionCostMinutes ||
      new Date(a.plannedStartAt).getTime() - new Date(b.plannedStartAt).getTime()
  );

  return {
    status: "ok",
    candidates: candidates.slice(0, maxResults),
    searchedFrom,
    searchedTo
  };
}
