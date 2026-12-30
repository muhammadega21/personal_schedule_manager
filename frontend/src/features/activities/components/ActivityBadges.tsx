import { ArrowLeftRight, Calendar, Lock, Repeat, CircleDashed } from "lucide-react";
import {
  FLEXIBILITY_LABELS,
  OCCURRENCE_STATUS_LABELS,
  PRIORITY_LABELS,
  TEMPLATE_STATUS_LABELS,
  USAGE_LABELS,
  type OccurrenceStatus,
  type ScheduleFlexibility,
  type TaskPriority,
  type TaskUsageType,
  type TemplateStatus
} from "../../../lib/formatters";

export function CategoryChip({
  category
}: {
  category: { name: string; color: string } | null;
}) {
  if (!category) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-quiet bg-soft-slate px-2 py-0.5 text-xs font-medium text-sage">
        Tanpa kategori
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-quiet bg-soft-slate px-2 py-0.5 text-xs font-medium text-ink">
      <span
        className="h-2 w-2 rounded-full"
        style={{ backgroundColor: category.color }}
        aria-hidden="true"
      />
      {category.name}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: TaskPriority }) {
  const styles: Record<TaskPriority, string> = {
    critical: "border-danger/30 bg-danger-wash text-danger",
    important: "border-warning/30 bg-warning-wash text-warning",
    normal: "border-quiet bg-soft-slate text-ink",
    optional: "border-quiet bg-paper text-sage"
  };

  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${styles[priority]}`}
    >
      {PRIORITY_LABELS[priority]}
    </span>
  );
}

export function FlexibilityLabel({ flexibility }: { flexibility: ScheduleFlexibility }) {
  const isFixed = flexibility === "fixed";
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink">
      {isFixed ? (
        <Lock className="h-3.5 w-3.5 text-sage" aria-hidden="true" />
      ) : (
        <ArrowLeftRight className="h-3.5 w-3.5 text-juniper" aria-hidden="true" />
      )}
      {FLEXIBILITY_LABELS[flexibility]}
    </span>
  );
}

export function UsageBadge({ usageType }: { usageType: TaskUsageType }) {
  const icon =
    usageType === "recurring" ? (
      <Repeat className="h-3 w-3" aria-hidden="true" />
    ) : usageType === "one_time" ? (
      <Calendar className="h-3 w-3" aria-hidden="true" />
    ) : (
      <CircleDashed className="h-3 w-3" aria-hidden="true" />
    );

  const style =
    usageType === "recurring"
      ? "border-juniper/25 bg-wash text-juniper"
      : "border-quiet bg-soft-slate text-sage";

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${style}`}
    >
      {icon}
      {USAGE_LABELS[usageType]}
    </span>
  );
}

export function TemplateStatusBadge({ status }: { status: TemplateStatus }) {
  const styles: Record<TemplateStatus, string> = {
    active: "border-juniper/25 bg-wash text-juniper",
    paused: "border-warning/30 bg-warning-wash text-warning",
    archived: "border-quiet bg-soft-slate text-sage"
  };

  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${styles[status]}`}
    >
      {TEMPLATE_STATUS_LABELS[status]}
    </span>
  );
}

export function OccurrenceStatusBadge({ status }: { status: OccurrenceStatus }) {
  const styles: Record<OccurrenceStatus, string> = {
    scheduled: "border-quiet bg-soft-slate text-ink",
    in_progress: "border-juniper/30 bg-wash text-juniper",
    completed: "border-juniper/25 bg-wash text-juniper",
    postponed: "border-warning/30 bg-warning-wash text-warning",
    skipped: "border-quiet bg-paper text-sage"
  };

  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${styles[status]}`}
    >
      {OCCURRENCE_STATUS_LABELS[status]}
    </span>
  );
}

