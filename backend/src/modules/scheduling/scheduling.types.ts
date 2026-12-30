export type TaskPriority = "critical" | "important" | "normal" | "optional";
export type ScheduleFlexibility = "fixed" | "flexible";
export type OccurrenceStatus =
  | "scheduled"
  | "in_progress"
  | "completed"
  | "postponed"
  | "skipped";

export type TimeInterval = {
  startMs: number;
  endMs: number;
};

export type EngineOccurrence = {
  id: string;
  taskId: string;
  title: string;
  scheduleDate: string; // YYYY-MM-DD
  plannedStartAt: Date;
  plannedEndAt: Date;
  durationMinutes: number;
  priority: TaskPriority;
  flexibility: ScheduleFlexibility;
  status: OccurrenceStatus;
  timezone: string;
};

export type EnginePreferences = {
  timezone: string;
  activeStart: string; // HH:mm
  activeEnd: string; // HH:mm
  activeDays: number[]; // ISO weekdays 1..7
  bufferMinutes: number;
};

export type ConflictDetail = {
  occurrenceId: string;
  taskId: string;
  title: string;
  scheduleDate: string;
  plannedStartAt: string;
  plannedEndAt: string;
  flexibility: ScheduleFlexibility;
  status: OccurrenceStatus;
  isImmovable: boolean;
  overlapMinutes: number;
};

export type SlotRejectionReason =
  | "invalid_timezone"
  | "invalid_duration"
  | "inactive_day"
  | "outside_active_hours"
  | "insufficient_duration"
  | "buffer_unavailable"
  | "overlaps_existing"
  | "past_deadline";

export type SlotCandidate = {
  scheduleDate: string;
  startTime: string; // HH:mm in user timezone
  endTime: string; // HH:mm in user timezone
  plannedStartAt: string; // ISO UTC
  plannedEndAt: string; // ISO UTC
  durationMinutes: number;
  timezone: string;
  score: number;
  disruptionCostMinutes: number;
  reasons: string[];
};

export type FindSlotsInput = {
  durationMinutes: number;
  startDate: string; // YYYY-MM-DD
  searchWindowDays?: number; // default 7 (same day + 7 days ahead)
  requestedStartTime?: string | null; // HH:mm
  priority?: TaskPriority;
  flexibility?: ScheduleFlexibility;
  deadlineDate?: string | null; // YYYY-MM-DD (inclusive end of local day)
  allowOutsideActiveHours?: boolean;
  excludeOccurrenceId?: string;
  stepMinutes?: number; // default 15
  maxResults?: number; // default 5
  preferences: EnginePreferences;
  existingOccurrences: EngineOccurrence[];
};

export type FindSlotsResult =
  | {
      status: "ok";
      candidates: SlotCandidate[];
      searchedFrom: string;
      searchedTo: string;
    }
  | {
      status: "no_valid_slot";
      candidates: [];
      searchedFrom: string;
      searchedTo: string;
      reasons: SlotRejectionReason[];
      message: string;
    };

