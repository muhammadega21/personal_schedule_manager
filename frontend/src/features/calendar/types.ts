import type {
  OccurrenceStatus,
  ScheduleFlexibility,
  TaskPriority
} from "../../lib/formatters";

export type CalendarOccurrence = {
  id: string;
  taskId: string;
  templateId: string | null;
  title: string;
  notes: string | null;
  category: { id: string; name: string; color: string } | null;
  scheduleDate: string;
  plannedStartAt: string;
  plannedEndAt: string;
  startTime: string; // HH:mm in user timezone
  endTime: string; // HH:mm in user timezone
  durationMinutes: number;
  priority: TaskPriority;
  flexibility: ScheduleFlexibility;
  status: OccurrenceStatus;
  timezone: string;
  version: number;
  isImmovable: boolean;
  hasConflict: boolean;
  conflictWithIds: string[];
};

export type UnscheduledTaskItem = {
  id: string;
  title: string;
  category: { id: string; name: string; color: string } | null;
  priority: TaskPriority;
  flexibility: ScheduleFlexibility;
  estimatedDurationMinutes: number | null;
  deadline: string | null;
};

export type DailyScheduleResponse = {
  date: string;
  timezone: string;
  activeWindow: {
    start: string;
    end: string;
    isActiveDay: boolean;
  };
  bufferMinutes: number;
  conflictCount: number;
  occurrences: CalendarOccurrence[];
  unscheduledTasks: UnscheduledTaskItem[];
};

export type WeeklyScheduleDay = {
  date: string;
  isoWeekday: number;
  isActiveDay: boolean;
  occurrences: CalendarOccurrence[];
};

export type WeeklyScheduleResponse = {
  weekStart: string;
  weekEnd: string;
  timezone: string;
  activeWindow: {
    start: string;
    end: string;
    activeDays: number[];
  };
  bufferMinutes: number;
  conflictCount: number;
  days: WeeklyScheduleDay[];
  unscheduledTasks: UnscheduledTaskItem[];
};

export type SlotCandidate = {
  scheduleDate: string;
  startTime: string;
  endTime: string;
  plannedStartAt: string;
  plannedEndAt: string;
  durationMinutes: number;
  timezone: string;
  score: number;
  reasons: string[];
};

export type AvailabilityResponse =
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
      reasons: string[];
      message: string;
    };

export type ConflictCheckResponse = {
  hasConflict: boolean;
  date: string;
  startTime: string;
  endTime: string;
  timezone: string;
  conflicts: Array<{
    occurrenceId: string;
    title: string;
    scheduleDate: string;
    plannedStartAt: string;
    plannedEndAt: string;
    flexibility: ScheduleFlexibility;
    status: OccurrenceStatus;
    isImmovable: boolean;
    overlapMinutes: number;
  }>;
};

