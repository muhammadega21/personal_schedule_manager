import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Clock,
  Plus,
  Search
} from "lucide-react";
import {
  CategoryChip,
  FlexibilityLabel,
  OccurrenceStatusBadge,
  PriorityBadge
} from "../features/activities/components/ActivityBadges";
import { DayTimeline } from "../features/calendar/components/DayTimeline";
import { SlotPickerPanel } from "../features/calendar/components/SlotPickerPanel";
import { WeekGrid } from "../features/calendar/components/WeekGrid";
import {
  addDaysDateStr,
  formatWeekRangeLabel,
  getMondayDateStr
} from "../features/calendar/date-utils";
import type {
  AvailabilityResponse,
  CalendarOccurrence,
  DailyScheduleResponse,
  UnscheduledTaskItem,
  WeeklyScheduleResponse
} from "../features/calendar/types";
import { ApiError, apiGet, apiPatch, apiPost } from "../lib/api-client";
import {
  formatDateId,
  formatDuration,
  formatFullDateId,
  formatTimeDot,
  formatTimezoneLabel,
  getTodayDateString
} from "../lib/formatters";

type ViewMode = "day" | "week";

export function CalendarPage() {
  const queryClient = useQueryClient();
  const [viewMode, setViewMode] = useState<ViewMode>("day");
  const [selectedDate, setSelectedDate] = useState(() => getTodayDateString("Asia/Jakarta"));
  const [selectedOccurrence, setSelectedOccurrence] = useState<CalendarOccurrence | null>(null);
  const [editDate, setEditDate] = useState("");
  const [editStart, setEditStart] = useState("");
  const [editEnd, setEditEnd] = useState("");
  const [detailMessage, setDetailMessage] = useState<{ type: "ok" | "error"; text: string } | null>(
    null
  );
  const [suggestions, setSuggestions] = useState<AvailabilityResponse | null>(null);
  const [schedulingTask, setSchedulingTask] = useState<UnscheduledTaskItem | null>(null);

  const weekStart = getMondayDateStr(selectedDate);

  const dailyQuery = useQuery({
    queryKey: ["schedules", "daily", selectedDate],
    queryFn: () =>
      apiGet<{ data: DailyScheduleResponse }>(`/schedules/daily?date=${selectedDate}`),
    enabled: viewMode === "day"
  });

  const weeklyQuery = useQuery({
    queryKey: ["schedules", "weekly", weekStart],
    queryFn: () =>
      apiGet<{ data: WeeklyScheduleResponse }>(`/schedules/weekly?weekStart=${weekStart}`),
    enabled: viewMode === "week"
  });

  const activeTimeZone =
    viewMode === "day"
      ? (dailyQuery.data?.data.timezone ?? "Asia/Jakarta")
      : (weeklyQuery.data?.data.timezone ?? "Asia/Jakarta");
  const todayDate = getTodayDateString(activeTimeZone);

  const dailyData = dailyQuery.data?.data ?? null;
  const weeklyData = weeklyQuery.data?.data ?? null;

  const conflictCount =
    viewMode === "day" ? (dailyData?.conflictCount ?? 0) : (weeklyData?.conflictCount ?? 0);
  const unscheduledTasks =
    viewMode === "day"
      ? (dailyData?.unscheduledTasks ?? [])
      : (weeklyData?.unscheduledTasks ?? []);

  useEffect(() => {
    if (selectedOccurrence) {
      setEditDate(selectedOccurrence.scheduleDate);
      setEditStart(selectedOccurrence.startTime);
      setEditEnd(selectedOccurrence.endTime);
      setDetailMessage(null);
      setSuggestions(null);
    }
  }, [selectedOccurrence]);

  const updateTimeMutation = useMutation({
    mutationFn: (payload: {
      id: string;
      date: string;
      startTime: string;
      endTime: string;
      expectedVersion: number;
    }) =>
      apiPatch<{ data: CalendarOccurrence }>(`/schedules/occurrences/${payload.id}`, {
        date: payload.date,
        startTime: payload.startTime,
        endTime: payload.endTime,
        expectedVersion: payload.expectedVersion
      }),
    onSuccess: (res) => {
      setSelectedOccurrence(res.data);
      setDetailMessage({ type: "ok", text: "Waktu aktivitas berhasil diperbarui." });
      void queryClient.invalidateQueries({ queryKey: ["schedules"] });
      void queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
    onError: (err) => {
      setDetailMessage({
        type: "error",
        text: err instanceof ApiError ? err.message : "Gagal memperbarui waktu aktivitas."
      });
    }
  });

  const findSlotMutation = useMutation({
    mutationFn: (occ: CalendarOccurrence) =>
      apiPost<{ data: AvailabilityResponse }>("/scheduling/availability", {
        durationMinutes: occ.durationMinutes,
        startDate: occ.scheduleDate,
        requestedStartTime: occ.startTime,
        priority: occ.priority,
        flexibility: occ.flexibility,
        excludeOccurrenceId: occ.id
      }),
    onSuccess: (res) => {
      setSuggestions(res.data);
    },
    onError: (err) => {
      setDetailMessage({
        type: "error",
        text: err instanceof ApiError ? err.message : "Gagal mencari slot alternatif."
      });
    }
  });

  function shiftRange(direction: -1 | 1) {
    setSelectedDate((current) => addDaysDateStr(current, viewMode === "day" ? direction : direction * 7));
    setSelectedOccurrence(null);
  }

  const isLoading = viewMode === "day" ? dailyQuery.isLoading : weeklyQuery.isLoading;
  const isError = viewMode === "day" ? dailyQuery.isError : weeklyQuery.isError;
  const headerDateLabel =
    viewMode === "day"
      ? formatFullDateId(selectedDate)
      : formatWeekRangeLabel(weekStart, addDaysDateStr(weekStart, 6));

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-[28px] font-semibold leading-tight text-ink">Kalender</h1>
          <span className="h-5 w-px bg-quiet hidden sm:inline-block" aria-hidden="true" />
          <p className="text-sm font-medium text-ink">{headerDateLabel}</p>
          <span className="inline-flex items-center rounded-lg border border-quiet bg-paper px-2.5 py-1 font-mono text-xs text-sage">
            {formatTimezoneLabel(activeTimeZone)} · 24 jam
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-xl border border-quiet bg-paper p-0.5">
            <button
              type="button"
              aria-label={viewMode === "day" ? "Hari sebelumnya" : "Minggu sebelumnya"}
              onClick={() => shiftRange(-1)}
              className="flex h-10 w-10 items-center justify-center rounded-lg text-ink hover:bg-soft-slate"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedDate(todayDate);
                setSelectedOccurrence(null);
              }}
              className="min-h-10 rounded-lg px-3 text-xs font-medium text-ink hover:bg-soft-slate"
            >
              Hari ini
            </button>
            <button
              type="button"
              aria-label={viewMode === "day" ? "Hari berikutnya" : "Minggu berikutnya"}
              onClick={() => shiftRange(1)}
              className="flex h-10 w-10 items-center justify-center rounded-lg text-ink hover:bg-soft-slate"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div
            className="inline-flex h-11 rounded-xl border border-quiet bg-soft-slate p-1"
            role="tablist"
            aria-label="Tampilan kalender"
          >
            {(
              [
                { value: "day", label: "Hari" },
                { value: "week", label: "Minggu" }
              ] as const
            ).map((item) => (
              <button
                key={item.value}
                type="button"
                role="tab"
                aria-selected={viewMode === item.value}
                onClick={() => {
                  setViewMode(item.value);
                  setSelectedOccurrence(null);
                }}
                className={`rounded-lg px-3.5 text-sm font-medium transition-colors ${
                  viewMode === item.value ? "bg-paper text-ink" : "text-sage hover:text-ink"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <Link
            to="/activities/new"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-juniper px-4 text-sm font-semibold text-white transition-colors hover:bg-juniper-deep"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Tambah aktivitas
          </Link>
        </div>
      </header>

      {conflictCount > 0 && (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-2 rounded-xl border border-danger/30 bg-danger-wash px-4 py-3 text-sm text-danger"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Terdeteksi <strong className="font-mono tabular-nums">{conflictCount}</strong> aktivitas
            dengan benturan waktu. Pilih blok yang ditandai untuk memeriksa atau mencari slot
            pengganti.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <section className="xl:col-span-8">
          {isLoading ? (
            <div className="space-y-3 rounded-2xl border border-quiet bg-paper p-5">
              {[1, 2, 3, 4].map((row) => (
                <div key={row} className="h-20 animate-pulse rounded-xl bg-soft-slate" />
              ))}
            </div>
          ) : isError ? (
            <div className="rounded-2xl border border-quiet bg-paper p-8 text-center">
              <p className="text-sm font-medium text-danger">Jadwal gagal dimuat.</p>
              <button
                type="button"
                onClick={() =>
                  void (viewMode === "day" ? dailyQuery.refetch() : weeklyQuery.refetch())
                }
                className="mt-4 inline-flex min-h-11 items-center rounded-xl border border-quiet px-4 text-sm font-medium text-ink hover:bg-soft-slate"
              >
                Coba lagi
              </button>
            </div>
          ) : viewMode === "day" && dailyData ? (
            <DayTimeline
              date={dailyData.date}
              todayDate={todayDate}
              timeZone={dailyData.timezone}
              activeStart={dailyData.activeWindow.start}
              activeEnd={dailyData.activeWindow.end}
              isActiveDay={dailyData.activeWindow.isActiveDay}
              occurrences={dailyData.occurrences}
              selectedId={selectedOccurrence?.id ?? null}
              onSelect={setSelectedOccurrence}
            />
          ) : viewMode === "week" && weeklyData ? (
            <WeekGrid
              days={weeklyData.days}
              selectedDate={selectedDate}
              todayDate={todayDate}
              selectedOccurrenceId={selectedOccurrence?.id ?? null}
              onSelectDate={setSelectedDate}
              onSelectOccurrence={setSelectedOccurrence}
            />
          ) : null}
        </section>

        <aside className="space-y-5 xl:col-span-4">
          <section className="rounded-2xl border border-quiet bg-paper p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-sage">
                Detail aktivitas
              </p>
              {selectedOccurrence && (
                <span className="rounded-md border border-juniper/25 bg-wash px-2 py-0.5 text-xs font-medium text-juniper">
                  Dipilih
                </span>
              )}
            </div>

            {!selectedOccurrence ? (
              <p className="py-6 text-sm text-sage">
                Pilih satu blok aktivitas di kalender untuk melihat rincian, memeriksa konflik, atau
                mengubah waktu.
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                <div>
                  <h2 className="text-lg font-semibold text-ink">{selectedOccurrence.title}</h2>
                  <p className="mt-1 font-mono text-xs text-sage tabular-nums">
                    {formatDateId(selectedOccurrence.scheduleDate)} ·{" "}
                    {formatTimeDot(selectedOccurrence.startTime)}–
                    {formatTimeDot(selectedOccurrence.endTime)} ·{" "}
                    {formatDuration(selectedOccurrence.durationMinutes)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <CategoryChip category={selectedOccurrence.category} />
                  <FlexibilityLabel flexibility={selectedOccurrence.flexibility} />
                  <PriorityBadge priority={selectedOccurrence.priority} />
                  <OccurrenceStatusBadge status={selectedOccurrence.status} />
                </div>

                {selectedOccurrence.hasConflict && (
                  <p className="flex items-start gap-2 rounded-xl border border-danger/30 bg-danger-wash px-3 py-2 text-xs text-danger">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      Aktivitas ini bertabrakan dengan jadwal lain. Jadwal tidak dipindahkan
                      otomatis tanpa persetujuan Anda.
                    </span>
                  </p>
                )}

                {selectedOccurrence.status !== "completed" &&
                  selectedOccurrence.status !== "in_progress" && (
                    <div className="space-y-3 border-t border-quiet pt-4">
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 xl:grid-cols-2">
                        <label className="text-xs font-medium text-ink sm:col-span-3 xl:col-span-2">
                          Tanggal
                          <input
                            type="date"
                            value={editDate}
                            onChange={(e) => setEditDate(e.target.value)}
                            className="mt-1 h-10 w-full rounded-xl border border-quiet bg-paper px-3 font-mono text-xs tabular-nums"
                          />
                        </label>
                        <label className="text-xs font-medium text-ink">
                          Waktu mulai
                          <input
                            type="time"
                            value={editStart}
                            onChange={(e) => setEditStart(e.target.value)}
                            className="mt-1 h-10 w-full rounded-xl border border-quiet bg-paper px-3 font-mono text-xs tabular-nums"
                          />
                        </label>
                        <label className="text-xs font-medium text-ink">
                          Waktu selesai
                          <input
                            type="time"
                            value={editEnd}
                            onChange={(e) => setEditEnd(e.target.value)}
                            className="mt-1 h-10 w-full rounded-xl border border-quiet bg-paper px-3 font-mono text-xs tabular-nums"
                          />
                        </label>
                      </div>

                      <div className="flex flex-col gap-2">
                        <button
                          type="button"
                          disabled={updateTimeMutation.isPending}
                          onClick={() =>
                            updateTimeMutation.mutate({
                              id: selectedOccurrence.id,
                              date: editDate,
                              startTime: editStart,
                              endTime: editEnd,
                              expectedVersion: selectedOccurrence.version
                            })
                          }
                          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-juniper px-4 text-sm font-semibold text-white hover:bg-juniper-deep disabled:opacity-60"
                        >
                          <Clock className="h-4 w-4" aria-hidden="true" />
                          {updateTimeMutation.isPending ? "Menyimpan..." : "Ubah waktu"}
                        </button>

                        {selectedOccurrence.flexibility === "flexible" && (
                          <button
                            type="button"
                            disabled={findSlotMutation.isPending}
                            onClick={() => findSlotMutation.mutate(selectedOccurrence)}
                            className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-quiet bg-paper px-4 text-xs font-medium text-ink hover:bg-soft-slate disabled:opacity-60"
                          >
                            <Search className="h-3.5 w-3.5" aria-hidden="true" />
                            {findSlotMutation.isPending
                              ? "Mencari slot..."
                              : "Cari slot kosong"}
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                {detailMessage && (
                  <p
                    className={`rounded-xl border px-3 py-2 text-xs ${
                      detailMessage.type === "error"
                        ? "border-danger/30 bg-danger-wash text-danger"
                        : "border-juniper/25 bg-wash text-juniper"
                    }`}
                  >
                    {detailMessage.text}
                  </p>
                )}

                {suggestions && suggestions.status === "no_valid_slot" && (
                  <p className="rounded-xl border border-warning/30 bg-warning-wash px-3 py-2 text-xs text-warning">
                    {suggestions.message}
                  </p>
                )}

                {suggestions && suggestions.status === "ok" && (
                  <div className="space-y-1.5 border-t border-quiet pt-3">
                    <p className="text-[11px] font-medium text-sage">Slot alternatif yang valid:</p>
                    {suggestions.candidates.slice(0, 4).map((candidate) => (
                      <button
                        key={`${candidate.scheduleDate}-${candidate.startTime}`}
                        type="button"
                        onClick={() => {
                          setEditDate(candidate.scheduleDate);
                          setEditStart(candidate.startTime);
                          setEditEnd(candidate.endTime);
                        }}
                        className="flex w-full items-center justify-between rounded-lg border border-quiet bg-mist/60 px-3 py-2 text-left text-xs hover:border-juniper"
                      >
                        <div>
                          <p className="font-mono font-medium text-ink tabular-nums">
                            {formatDateId(candidate.scheduleDate)} ·{" "}
                            {formatTimeDot(candidate.startTime)}–{formatTimeDot(candidate.endTime)}
                          </p>
                          {candidate.reasons[0] && (
                            <p className="text-[11px] text-sage">{candidate.reasons[0]}</p>
                          )}
                        </div>
                        <span className="font-medium text-juniper">Gunakan</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-quiet bg-paper p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-ink">Belum dijadwalkan</h2>
              <span className="rounded-md border border-quiet bg-soft-slate px-2 py-0.5 font-mono text-xs text-ink tabular-nums">
                {unscheduledTasks.length}
              </span>
            </div>

            {schedulingTask && (
              <div className="mt-3">
                <SlotPickerPanel
                  task={schedulingTask}
                  defaultDate={selectedDate}
                  onClose={() => setSchedulingTask(null)}
                />
              </div>
            )}

            {unscheduledTasks.length === 0 ? (
              <p className="mt-3 text-xs text-sage">Semua aktivitas aktif sudah memiliki jadwal.</p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {unscheduledTasks.map((task) => (
                  <li
                    key={task.id}
                    className="rounded-xl border border-quiet bg-mist/40 p-3.5"
                  >
                    <p className="text-sm font-semibold text-ink">{task.title}</p>
                    <p className="mt-0.5 font-mono text-xs text-sage tabular-nums">
                      Estimasi {formatDuration(task.estimatedDurationMinutes)}
                    </p>
                    <button
                      type="button"
                      onClick={() => setSchedulingTask(task)}
                      className="mt-2.5 inline-flex min-h-10 w-full items-center justify-center rounded-xl border border-quiet bg-paper px-3 text-xs font-medium text-ink hover:bg-soft-slate"
                    >
                      Atur waktu
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}

