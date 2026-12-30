import { AlertTriangle, ArrowLeftRight, Lock } from "lucide-react";
import {
  FLEXIBILITY_LABELS,
  ISO_WEEKDAYS,
  formatTimeDot
} from "../../../lib/formatters";
import { formatDayHeaderShort } from "../date-utils";
import type { CalendarOccurrence, WeeklyScheduleDay } from "../types";
import { CalendarEventCard } from "./CalendarEventCard";

export function WeekGrid({
  days,
  selectedDate,
  todayDate,
  selectedOccurrenceId,
  onSelectDate,
  onSelectOccurrence
}: {
  days: WeeklyScheduleDay[];
  selectedDate: string;
  todayDate: string;
  selectedOccurrenceId: string | null;
  onSelectDate: (dateStr: string) => void;
  onSelectOccurrence: (occ: CalendarOccurrence) => void;
}) {
  const activeMobileDay = days.find((d) => d.date === selectedDate) ?? days[0] ?? null;

  return (
    <div className="space-y-4">
      {/* Desktop 7-column readable week grid */}
      <div className="hidden overflow-hidden rounded-2xl border border-quiet bg-paper md:block">
        <div className="grid grid-cols-7 divide-x divide-quiet border-b border-quiet bg-mist/60">
          {days.map((day) => {
            const label = ISO_WEEKDAYS.find((item) => item.value === day.isoWeekday)?.short ?? "";
            const { dayNumber, monthShort } = formatDayHeaderShort(day.date);
            const isSelected = day.date === selectedDate;
            const isToday = day.date === todayDate;

            return (
              <button
                key={day.date}
                type="button"
                onClick={() => onSelectDate(day.date)}
                className={`flex min-h-14 flex-col items-start justify-center px-2.5 py-2 text-left transition-colors ${
                  isSelected ? "bg-wash/70" : "hover:bg-soft-slate/70"
                }`}
              >
                <span className="text-[11px] font-medium text-sage">{label}</span>
                <span
                  className={`mt-0.5 inline-flex items-center gap-1 rounded-md font-mono text-xs font-semibold tabular-nums ${
                    isToday ? "bg-juniper px-1.5 py-0.5 text-white" : "text-ink"
                  }`}
                >
                  {dayNumber} {monthShort}
                </span>
              </button>
            );
          })}
        </div>

        <div className="grid min-h-[380px] grid-cols-7 divide-x divide-quiet">
          {days.map((day) => {
            const isSelected = day.date === selectedDate;
            return (
              <div
                key={day.date}
                className={`space-y-2 p-2 ${
                  isSelected
                    ? "bg-wash/25"
                    : !day.isActiveDay
                      ? "bg-mist/40"
                      : "bg-paper"
                }`}
              >
                {day.occurrences.length === 0 ? (
                  <p className="py-4 text-center text-[11px] text-sage/70">Kosong</p>
                ) : (
                  day.occurrences.map((occ) => {
                    const isOccSelected = occ.id === selectedOccurrenceId;
                    return (
                      <button
                        key={occ.id}
                        type="button"
                        onClick={() => {
                          onSelectDate(day.date);
                          onSelectOccurrence(occ);
                        }}
                        className={`w-full rounded-xl border p-2 text-left transition-colors ${
                          occ.hasConflict
                            ? "border-danger bg-danger-wash/70"
                            : isOccSelected
                              ? "border-juniper bg-wash"
                              : "border-quiet bg-paper hover:border-juniper/50"
                        }`}
                      >
                        <p className="font-mono text-[10px] font-medium text-sage tabular-nums">
                          {formatTimeDot(occ.startTime)}–{formatTimeDot(occ.endTime)}
                        </p>
                        <p className="mt-0.5 line-clamp-2 text-xs font-semibold leading-snug text-ink">
                          {occ.title}
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1 text-[10px] text-sage">
                          {occ.flexibility === "fixed" ? (
                            <Lock className="h-3 w-3" aria-hidden="true" />
                          ) : (
                            <ArrowLeftRight className="h-3 w-3 text-juniper" aria-hidden="true" />
                          )}
                          <span>{FLEXIBILITY_LABELS[occ.flexibility]}</span>
                          {occ.hasConflict && (
                            <span className="inline-flex items-center gap-0.5 font-medium text-danger">
                              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                              Bentrok
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Mobile: Horizontal date strip + selected-day vertical agenda */}
      <div className="space-y-4 md:hidden">
        <div
          className="flex gap-2 overflow-x-auto pb-1"
          role="tablist"
          aria-label="Pilih hari minggu ini"
        >
          {days.map((day) => {
            const label = ISO_WEEKDAYS.find((item) => item.value === day.isoWeekday)?.short ?? "";
            const { dayNumber } = formatDayHeaderShort(day.date);
            const isSelected = day.date === selectedDate;
            const isToday = day.date === todayDate;
            const hasConflict = day.occurrences.some((occ) => occ.hasConflict);

            return (
              <button
                key={day.date}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => onSelectDate(day.date)}
                className={`flex min-h-16 min-w-[54px] shrink-0 flex-col items-center justify-center rounded-xl border px-2 py-2 transition-colors ${
                  isSelected
                    ? "border-juniper bg-wash text-juniper-deep"
                    : "border-quiet bg-paper text-ink"
                }`}
              >
                <span className="text-[11px] font-medium text-sage">{label}</span>
                <span
                  className={`mt-0.5 font-mono text-sm font-semibold tabular-nums ${
                    isToday && !isSelected ? "text-juniper" : ""
                  }`}
                >
                  {dayNumber}
                </span>
                <span
                  className={`mt-1 font-mono text-[10px] tabular-nums ${
                    hasConflict ? "font-semibold text-danger" : "text-sage"
                  }`}
                >
                  {day.occurrences.length}
                </span>
              </button>
            );
          })}
        </div>

        <div className="rounded-2xl border border-quiet bg-paper p-3">
          {!activeMobileDay || activeMobileDay.occurrences.length === 0 ? (
            <p className="py-8 text-center text-sm text-sage">
              Tidak ada aktivitas terjadwal pada hari ini.
            </p>
          ) : (
            <div className="space-y-2.5">
              {activeMobileDay.occurrences.map((occ) => (
                <CalendarEventCard
                  key={occ.id}
                  occurrence={occ}
                  isSelected={selectedOccurrenceId === occ.id}
                  onSelect={onSelectOccurrence}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

