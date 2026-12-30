import type {
  OccurrenceStatus,
  ScheduleFlexibility,
  TaskPriority,
  TaskStatus,
  TaskUsageType,
  TemplateStatus
} from "../../lib/formatters";

export type ApiResponse<T, M = null> = {
  data: T;
  meta: M;
};

export type Category = {
  id: string;
  name: string;
  color: string;
  taskCount: number;
};

export type OccurrenceSummary = {
  id: string;
  scheduleDate: string;
  plannedStartAt: string;
  plannedEndAt: string;
  durationMinutes: number;
  status: OccurrenceStatus;
  timezone: string;
  templateId: string | null;
  priority?: TaskPriority;
  flexibility?: ScheduleFlexibility;
  version?: number;
};

export type TaskSummary = {
  id: string;
  categoryId: string | null;
  category: { id: string; name: string; color: string } | null;
  title: string;
  notes: string | null;
  priority: TaskPriority;
  flexibility: ScheduleFlexibility;
  estimatedDurationMinutes: number | null;
  deadline: string | null;
  status: TaskStatus;
  archivedAt: string | null;
  usageType: TaskUsageType;
  templateCount: number;
  occurrenceCount: number;
  nextOccurrence: OccurrenceSummary | null;
  createdAt: string;
  updatedAt: string;
};

export type ActivityLogItem = {
  id: string;
  occurrenceId: string;
  event: string;
  actualStartAt: string | null;
  actualEndAt: string | null;
  notes: string | null;
  createdAt: string;
  occurrenceScheduleDate: string;
};

export type TaskDetail = Omit<TaskSummary, "nextOccurrence"> & {
  templates: Array<{
    id: string;
    status: TemplateStatus;
    timezone: string;
    startsOn: string;
    endsOn: string | null;
    durationMinutes: number;
    isoWeekdays: number[];
  }>;
  upcomingOccurrences: OccurrenceSummary[];
  pastOccurrences: OccurrenceSummary[];
  activityLogs: ActivityLogItem[];
};

export type ScheduleTemplate = {
  id: string;
  taskId: string;
  task: {
    id: string;
    title: string;
    priority: TaskPriority;
    flexibility: ScheduleFlexibility;
    status: TaskStatus;
    category: { id: string; name: string; color: string } | null;
  };
  timezone: string;
  localStartTime: string;
  localEndTime: string;
  startsOn: string;
  endsOn: string | null;
  status: TemplateStatus;
  durationMinutes: number;
  generatedUntil: string | null;
  isoWeekdays: number[];
  occurrenceCount: number;
  nextOccurrence: {
    id: string;
    scheduleDate: string;
    plannedStartAt: string;
    plannedEndAt: string;
    status: OccurrenceStatus;
  } | null;
  previewDates: string[];
  createdAt: string;
  updatedAt: string;
};

