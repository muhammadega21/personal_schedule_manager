import type { ScheduleFlexibility, TaskPriority } from "../../lib/formatters";

export type AIInteractionStatus =
  | "processing"
  | "needs_clarification"
  | "draft"
  | "confirmed"
  | "cancelled"
  | "failed"
  | "expired";

export type DraftValidationState =
  | "valid"
  | "needs_clarification"
  | "invalid"
  | "conflict";

export type RecurrenceRule = {
  frequency: "weekly";
  iso_weekdays: number[];
  starts_on: string;
  ends_on: string | null;
};

export type AIClarificationQuestion = {
  field: string;
  question: string;
  options: string[];
};

export type ClarificationTurn = {
  round: number;
  question: string;
  answer: string;
};

export type AIConflict = {
  occurrenceId: string;
  title: string;
  scheduleDate: string;
  startTime: string;
  endTime: string;
  flexibility: ScheduleFlexibility;
  status: string;
  isImmovable: boolean;
  overlapMinutes: number;
};

export type AIDraftItem = {
  id: string;
  title: string;
  activityDate: string | null;
  startTime: string | null;
  endTime: string | null;
  durationMinutes: number | null;
  categoryName: string | null;
  priority: TaskPriority;
  flexibility: ScheduleFlexibility;
  recurrenceRule: RecurrenceRule | null;
  deadlineDate: string | null;
  notes: string | null;
  scheduleRequested: boolean;
  validationState: DraftValidationState;
  validationMessages: string[];
  conflicts: AIConflict[];
  createdTaskId: string | null;
  createdOccurrenceId: string | null;
  createdTemplateId: string | null;
};

export type AIInteraction = {
  id: string;
  rawInput: string;
  requestDate: string;
  timezone: string;
  status: AIInteractionStatus;
  provider: string | null;
  model: string | null;
  clarificationQuestion: AIClarificationQuestion | null;
  clarificationRounds: number;
  maxClarificationRounds: number;
  clarificationHistory: ClarificationTurn[];
  errorCode: string | null;
  expiresAt: string;
  confirmedAt: string | null;
  hasConflicts: boolean;
  items: AIDraftItem[];
  createdAt: string;
  updatedAt: string;
};

export type AIConfirmResponse = {
  interaction: AIInteraction;
  alreadyConfirmed: boolean;
  created: {
    taskIds: string[];
    occurrenceIds: string[];
    templateIds: string[];
  };
};
