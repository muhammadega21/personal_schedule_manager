import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Calendar, Plus, Sparkles } from "lucide-react";
import type { ApiResponse } from "../features/activities/types";
import type { DailyScheduleResponse } from "../features/calendar/types";
import { apiGet } from "../lib/api-client";
import {
  formatDuration,
  formatFullDateId,
  formatTimeDot,
  getTodayDateString
} from "../lib/formatters";
import { RescheduleProposalPanel } from "../features/rescheduler/RescheduleProposalPanel";
import { ActivityTrackingPanel } from "../features/tracking/ActivityTrackingPanel";
import { ReminderPanel } from "../features/reminders/ReminderPanel";
import {
  FlexibilityLabel,
  OccurrenceStatusBadge,
  PriorityBadge
} from "../features/activities/components/ActivityBadges";

export function DashboardPage() {
  const navigate = useNavigate();
  const [quickText, setQuickText] = useState("");
  const todayStr = getTodayDateString("Asia/Jakarta");

  const dailyQuery = useQuery({
    queryKey: ["schedules", "daily", todayStr],
    queryFn: () =>
      apiGet<ApiResponse<DailyScheduleResponse>>(`/schedules/daily?date=${todayStr}`)
  });

  const data = dailyQuery.data?.data ?? null;
  const occurrences = data?.occurrences ?? [];
  const completedCount = occurrences.filter((occ) => occ.status === "completed").length;
  const remainingCount = occurrences.filter(
    (occ) => occ.status === "scheduled" || occ.status === "in_progress"
  ).length;
  const attentionCount =
    occurrences.filter((occ) => occ.hasConflict || occ.status === "postponed").length;

  function handleQuickAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = quickText.trim();
    if (!trimmed) {
      navigate("/ai");
      return;
    }
    navigate(`/ai?text=${encodeURIComponent(trimmed)}&date=${encodeURIComponent(todayStr)}`);
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[28px] font-semibold leading-tight text-ink">Hari ini</h1>
          <p className="mt-1 text-sm text-sage">{formatFullDateId(data?.date ?? todayStr)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/calendar"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-quiet bg-paper px-4 text-sm font-medium text-ink hover:bg-soft-slate"
          >
            <Calendar className="h-4 w-4" aria-hidden="true" />
            Buka kalender
          </Link>
          <Link
            to="/activities/new"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-juniper px-4 text-sm font-semibold text-white hover:bg-juniper-deep"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Tambah aktivitas
          </Link>
        </div>
      </header>

      {/* Compact Inline Metric Strip */}
      <div className="flex flex-wrap items-center gap-6 rounded-2xl border border-quiet bg-paper px-5 py-3.5 text-sm">
        <div className="flex items-baseline gap-2">
          <span className="font-mono text-xl font-medium text-ink tabular-nums">
            {completedCount}
          </span>
          <span className="text-sage">Selesai</span>
        </div>
        <span className="hidden h-5 w-px bg-quiet sm:inline-block" aria-hidden="true" />
        <div className="flex items-baseline gap-2">
          <span className="font-mono text-xl font-medium text-ink tabular-nums">
            {remainingCount}
          </span>
          <span className="text-sage">Tersisa</span>
        </div>
        <span className="hidden h-5 w-px bg-quiet sm:inline-block" aria-hidden="true" />
        <div className="flex items-baseline gap-2">
          <span className="font-mono text-xl font-medium text-ink tabular-nums">
            {attentionCount}
          </span>
          <span className="text-sage">Perlu perhatian</span>
        </div>
      </div>

      <RescheduleProposalPanel />
      <ActivityTrackingPanel />
      <ReminderPanel />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Main 8-column Today Schedule */}
        <section className="space-y-4 xl:col-span-8">
          <div className="rounded-2xl border border-quiet bg-paper p-5">
            <h2 className="text-base font-semibold text-ink">Jadwal hari ini</h2>
            {dailyQuery.isLoading ? (
              <div className="mt-4 space-y-2.5">
                {[1, 2, 3].map((row) => (
                  <div key={row} className="h-14 animate-pulse rounded-xl bg-soft-slate" />
                ))}
              </div>
            ) : occurrences.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-sm font-medium text-ink">Belum ada jadwal untuk hari ini.</p>
                <p className="mt-1 text-xs text-sage">
                  Gunakan Quick Add AI di samping atau tambahkan aktivitas manual.
                </p>
              </div>
            ) : (
              <ul className="mt-4 divide-y divide-quiet">
                {occurrences.map((occ) => (
                  <li key={occ.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="font-mono text-xs text-sage tabular-nums">
                        {formatTimeDot(occ.startTime)}–{formatTimeDot(occ.endTime)} ·{" "}
                        {formatDuration(occ.durationMinutes)}
                      </p>
                      <p className="mt-0.5 text-sm font-semibold text-ink">{occ.title}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <FlexibilityLabel flexibility={occ.flexibility} />
                      <PriorityBadge priority={occ.priority} />
                      <OccurrenceStatusBadge status={occ.status} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* Right 4-column Context Rail: AI Quick Add + Unscheduled */}
        <aside className="space-y-5 xl:col-span-4">
          <form
            onSubmit={handleQuickAdd}
            className="space-y-3 rounded-2xl border border-quiet bg-paper p-5"
          >
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-juniper" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-ink">Quick Add dengan AI</h2>
            </div>
            <textarea
              rows={3}
              value={quickText}
              onChange={(e) => setQuickText(e.target.value)}
              placeholder="Contoh: Besok belajar React selama 1 jam setelah kuliah."
              aria-label="Quick Add aktivitas dengan AI"
              className="w-full resize-none rounded-xl border border-quiet bg-paper p-3 text-sm text-ink placeholder:text-sage"
            />
            <p className="text-[11px] text-sage">
              Teks diproses layanan AI menjadi draft yang bisa kamu periksa sebelum disimpan.
            </p>
            <button
              type="submit"
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-juniper px-4 text-sm font-semibold text-white hover:bg-juniper-deep"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              Interpretasikan
            </button>
          </form>

          <section className="rounded-2xl border border-quiet bg-paper p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-ink">Belum dijadwalkan</h2>
              <span className="rounded-md border border-quiet bg-soft-slate px-2 py-0.5 font-mono text-xs text-ink tabular-nums">
                {data?.unscheduledTasks.length ?? 0}
              </span>
            </div>
            {(data?.unscheduledTasks.length ?? 0) === 0 ? (
              <p className="mt-3 text-xs text-sage">Tidak ada aktivitas menunggu waktu.</p>
            ) : (
              <ul className="mt-3 divide-y divide-quiet">
                {data?.unscheduledTasks.slice(0, 4).map((task) => (
                  <li key={task.id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                    <span className="truncate font-medium text-ink">{task.title}</span>
                    <span className="shrink-0 font-mono text-xs text-sage tabular-nums">
                      {formatDuration(task.estimatedDurationMinutes)}
                    </span>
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
