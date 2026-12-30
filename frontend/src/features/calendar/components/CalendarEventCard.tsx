import { AlertTriangle } from "lucide-react";
import {
  FlexibilityLabel,
  OccurrenceStatusBadge,
  PriorityBadge
} from "../../activities/components/ActivityBadges";
import { formatDuration, formatTimeDot } from "../../../lib/formatters";
import type { CalendarOccurrence } from "../types";

export function CalendarEventCard({
  occurrence,
  isSelected,
  onSelect,
  compact = false
}: {
  occurrence: CalendarOccurrence;
  isSelected: boolean;
  onSelect: (occ: CalendarOccurrence) => void;
  compact?: boolean;
}) {
  const isCompleted = occurrence.status === "completed";
  const isInProgress = occurrence.status === "in_progress";
  const isSkipped = occurrence.status === "skipped" || occurrence.status === "postponed";

  const surfaceClass = occurrence.hasConflict
    ? "border-danger bg-danger-wash/70"
    : isSelected
      ? "border-juniper bg-wash/80"
      : isInProgress
        ? "border-juniper/60 bg-wash/60"
        : isCompleted || isSkipped
          ? "border-quiet bg-soft-slate/80 opacity-80"
          : "border-quiet bg-paper hover:border-juniper/50";

  return (
    <button
      type="button"
      onClick={() => onSelect(occurrence)}
      className={`flex h-full w-full flex-col justify-between overflow-hidden rounded-xl border p-2.5 text-left transition-colors ${surfaceClass} ${
        isSelected ? "ring-1 ring-juniper" : ""
      }`}
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <span className="font-mono text-xs font-medium text-sage tabular-nums">
            {formatTimeDot(occurrence.startTime)}–{formatTimeDot(occurrence.endTime)}
            {!compact && ` · ${formatDuration(occurrence.durationMinutes)}`}
          </span>

          {occurrence.hasConflict && (
            <span className="inline-flex items-center gap-1 rounded-md border border-danger/30 bg-danger-wash px-1.5 py-0.5 text-[11px] font-medium text-danger">
              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
              Bentrok
            </span>
          )}
        </div>

        <p
          className={`mt-1 font-semibold leading-snug text-ink ${
            compact ? "truncate text-xs" : "text-sm"
          }`}
        >
          {occurrence.title}
        </p>
      </div>

      <div className={`mt-2 flex flex-wrap items-center gap-1.5 ${compact ? "scale-95 origin-left" : ""}`}>
        <FlexibilityLabel flexibility={occurrence.flexibility} />
        <PriorityBadge priority={occurrence.priority} />
        {!compact && occurrence.status !== "scheduled" && (
          <OccurrenceStatusBadge status={occurrence.status} />
        )}
      </div>
    </button>
  );
}
