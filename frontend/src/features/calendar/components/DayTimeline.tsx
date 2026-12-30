import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import { formatTimeDot } from "../../../lib/formatters";
import {
  getCurrentMinutesInTimeZone,
  timeStrToMinutes
} from "../date-utils";
import type { CalendarOccurrence } from "../types";
import { CalendarEventCard } from "./CalendarEventCard";

const HOUR_HEIGHT_PX = 68;

function assignOverlapLanes(
  occurrences: CalendarOccurrence[]
): Array<{ occ: CalendarOccurrence; lane: number; totalLanes: number }> {
  const sorted = [...occurrences].sort(
    (a, b) =>
      timeStrToMinutes(a.startTime) - timeStrToMinutes(b.startTime) ||
      timeStrToMinutes(b.endTime) - timeStrToMinutes(a.endTime)
  );

  // Greedy interval graph coloring per connected overlap group
  const results: Array<{ occ: CalendarOccurrence; lane: number; totalLanes: number }> = [];
  let group: Array<{ occ: CalendarOccurrence; lane: number }> = [];
  let groupEnd = -1;
  let laneEnds: number[] = [];

  function flushGroup() {
    if (group.length === 0) return;
    const totalLanes = Math.max(1, laneEnds.length);
    for (const item of group) {
      results.push({ ...item, totalLanes });
    }
    group = [];
    laneEnds = [];
  }

  for (const occ of sorted) {
    const startMin = timeStrToMinutes(occ.startTime);
    const endMin = Math.max(startMin + 15, timeStrToMinutes(occ.endTime));

    if (group.length > 0 && startMin >= groupEnd) {
      flushGroup();
    }

    let lane = laneEnds.findIndex((end) => end <= startMin);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(endMin);
    } else {
      laneEnds[lane] = endMin;
    }

    group.push({ occ, lane });
    groupEnd = Math.max(groupEnd, endMin);
  }

  flushGroup();
  return results;
}

export function DayTimeline({
  date,
  todayDate,
  timeZone,
  activeStart,
  activeEnd,
  isActiveDay,
  occurrences,
  selectedId,
  onSelect
}: {
  date: string;
  todayDate: string;
  timeZone: string;
  activeStart: string;
  activeEnd: string;
  isActiveDay: boolean;
  occurrences: CalendarOccurrence[];
  selectedId: string | null;
  onSelect: (occ: CalendarOccurrence) => void;
}) {
  const defaultStartHour = Math.floor(timeStrToMinutes(activeStart) / 60);
  const defaultEndHour = Math.ceil(timeStrToMinutes(activeEnd) / 60);

  let startHour = defaultStartHour;
  let endHour = Math.max(startHour + 1, defaultEndHour);

  for (const occ of occurrences) {
    startHour = Math.min(startHour, Math.floor(timeStrToMinutes(occ.startTime) / 60));
    endHour = Math.max(endHour, Math.ceil(timeStrToMinutes(occ.endTime) / 60));
  }

  const hours: number[] = [];
  for (let h = startHour; h <= endHour; h += 1) {
    hours.push(h);
  }

  const totalMinutes = (endHour - startHour) * 60;
  const gridHeight = (endHour - startHour) * HOUR_HEIGHT_PX;

  const isToday = date === todayDate;
  const nowMinutes = isToday ? getCurrentMinutesInTimeZone(timeZone) : null;
  const showNowMarker =
    nowMinutes !== null &&
    nowMinutes >= startHour * 60 &&
    nowMinutes <= endHour * 60;
  const nowTopPx =
    showNowMarker && nowMinutes !== null
      ? ((nowMinutes - startHour * 60) / totalMinutes) * gridHeight
      : 0;
  const nowLabel =
    nowMinutes !== null
      ? `${String(Math.floor(nowMinutes / 60)).padStart(2, "0")}.${String(nowMinutes % 60).padStart(2, "0")}`
      : "";

  const positioned = assignOverlapLanes(occurrences);

  return (
    <div className="rounded-2xl border border-quiet bg-paper p-3 sm:p-4">
      {!isActiveDay && (
        <p className="mb-3 rounded-xl border border-quiet bg-soft-slate px-3 py-2 text-xs text-sage">
          Hari ini berada di luar hari aktif pada preferensi Anda.
        </p>
      )}

      {occurrences.length === 0 ? (
        <div className="py-12 text-center">
          <p className="text-base font-medium text-ink">Belum ada jadwal pada hari ini.</p>
          <p className="mt-1 text-sm text-sage">
            Tambahkan aktivitas terjadwal atau atur waktu dari daftar &ldquo;Belum dijadwalkan&rdquo;.
          </p>
          <Link
            to="/activities/new"
            className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-juniper px-5 text-sm font-semibold text-white hover:bg-juniper-deep"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Tambah aktivitas
          </Link>
        </div>
      ) : (
        <div className="flex gap-2 sm:gap-3">
          <div className="relative w-12 shrink-0 select-none sm:w-14" style={{ height: gridHeight }}>
            {hours.map((hour) => {
              const top = (hour - startHour) * HOUR_HEIGHT_PX;
              return (
                <span
                  key={hour}
                  style={{ top }}
                  className="absolute right-0 -translate-y-2 font-mono text-[11px] text-sage tabular-nums sm:text-xs"
                >
                  {formatTimeDot(`${String(hour).padStart(2, "0")}:00`)}
                </span>
              );
            })}
          </div>

          <div className="relative min-w-0 flex-1" style={{ height: gridHeight }}>
            {hours.map((hour) => {
              const top = (hour - startHour) * HOUR_HEIGHT_PX;
              return (
                <div
                  key={hour}
                  style={{ top }}
                  className="pointer-events-none absolute inset-x-0 border-t border-quiet/80"
                />
              );
            })}

            {positioned.map(({ occ, lane, totalLanes }) => {
              const startMin = timeStrToMinutes(occ.startTime);
              const endMin = Math.max(startMin + 15, timeStrToMinutes(occ.endTime));
              const topPx = Math.max(0, ((startMin - startHour * 60) / totalMinutes) * gridHeight);
              const rawHeight = ((endMin - startMin) / totalMinutes) * gridHeight;
              const heightPx = Math.max(58, rawHeight - 4);
              const widthPct = 100 / totalLanes;
              const leftPct = lane * widthPct;

              return (
                <div
                  key={occ.id}
                  style={{
                    top: topPx + 2,
                    height: heightPx,
                    left: `${leftPct}%`,
                    width: `calc(${widthPct}% - ${totalLanes > 1 ? 4 : 0}px)`
                  }}
                  className="absolute z-10"
                >
                  <CalendarEventCard
                    occurrence={occ}
                    isSelected={selectedId === occ.id}
                    onSelect={onSelect}
                    compact={rawHeight < 82 || totalLanes > 1}
                  />
                </div>
              );
            })}

            {showNowMarker && (
              <div
                style={{ top: nowTopPx }}
                className="pointer-events-none absolute inset-x-0 z-20 flex items-center"
                aria-label={`Waktu saat ini ${nowLabel}`}
              >
                <span className="h-2.5 w-2.5 -translate-x-1 rounded-full bg-juniper" />
                <div className="h-[2px] flex-1 bg-juniper" />
                <span className="rounded-md bg-juniper px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white tabular-nums">
                  {nowLabel}
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

