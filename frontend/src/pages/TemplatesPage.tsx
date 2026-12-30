import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, Calendar, Info, Pause, Play, Plus, Repeat } from "lucide-react";
import {
  CategoryChip,
  FlexibilityLabel,
  PriorityBadge,
  TemplateStatusBadge
} from "../features/activities/components/ActivityBadges";
import type {
  ApiResponse,
  ScheduleTemplate,
  TaskSummary
} from "../features/activities/types";
import { ApiError, apiGet, apiPatch, apiPost } from "../lib/api-client";
import {
  ISO_WEEKDAYS,
  addMinutesToTime,
  computeMinutesBetweenTimes,
  formatDateId,
  formatDuration,
  formatFullDateId,
  formatTimeDot,
  formatTimezoneLabel,
  formatWeekdaysSummary,
  getTodayDateString,
  previewUpcomingDates
} from "../lib/formatters";

type PreferencesResponse = {
  timezone: string;
};

export function TemplatesPage() {
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const editorRef = useRef<HTMLFormElement>(null);

  const prefsQuery = useQuery({
    queryKey: ["preferences"],
    queryFn: () => apiGet<ApiResponse<PreferencesResponse | null>>("/preferences")
  });
  const defaultTimezone = prefsQuery.data?.data?.timezone ?? "Asia/Jakarta";

  const tasksQuery = useQuery({
    queryKey: ["tasks", { status: "active" }],
    queryFn: () => apiGet<ApiResponse<TaskSummary[]>>("/tasks?status=active")
  });
  const activeTasks = useMemo(() => tasksQuery.data?.data ?? [], [tasksQuery.data?.data]);

  const templatesQuery = useQuery({
    queryKey: ["schedule-templates"],
    queryFn: () => apiGet<ApiResponse<ScheduleTemplate[]>>("/schedule-templates")
  });
  const templates = templatesQuery.data?.data ?? [];

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [taskId, setTaskId] = useState("");
  const [isoWeekdays, setIsoWeekdays] = useState<number[]>([1, 3, 5]);
  const [localStartTime, setLocalStartTime] = useState("08:00");
  const [localEndTime, setLocalEndTime] = useState("09:00");
  const [startsOn, setStartsOn] = useState(() => getTodayDateString("Asia/Jakarta"));
  const [endsOn, setEndsOn] = useState("");
  const [status, setStatus] = useState<"active" | "paused">("active");
  const [feedback, setFeedback] = useState<{ type: "ok" | "error"; text: string } | null>(null);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    const paramTaskId = searchParams.get("taskId");
    if (paramTaskId && activeTasks.some((t) => t.id === paramTaskId) && !editingId) {
      setTaskId(paramTaskId);
    } else if (!taskId && activeTasks.length > 0 && !editingId) {
      setTaskId(activeTasks[0]!.id);
    }
  }, [searchParams, activeTasks, taskId, editingId]);

  const effectiveSelectedId =
    selectedId && templates.some((item) => item.id === selectedId)
      ? selectedId
      : (templates[0]?.id ?? null);
  const selectedTemplate = templates.find((item) => item.id === effectiveSelectedId) ?? null;

  function loadTemplateIntoEditor(template: ScheduleTemplate) {
    setEditingId(template.id);
    setTaskId(template.taskId);
    setIsoWeekdays(template.isoWeekdays);
    setLocalStartTime(template.localStartTime);
    setLocalEndTime(template.localEndTime);
    setStartsOn(template.startsOn);
    setEndsOn(template.endsOn ?? "");
    setStatus(template.status === "paused" ? "paused" : "active");
    setFormError("");
    setFeedback(null);
    editorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function resetEditor() {
    setEditingId(null);
    setTaskId(activeTasks[0]?.id ?? "");
    setIsoWeekdays([1, 3, 5]);
    setLocalStartTime("08:00");
    setLocalEndTime("09:00");
    setStartsOn(getTodayDateString(defaultTimezone));
    setEndsOn("");
    setStatus("active");
    setFormError("");
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (editingId) {
        return apiPatch<ApiResponse<ScheduleTemplate, { createdCount: number; updatedCount: number; removedCount: number }>>(
          `/schedule-templates/${editingId}`,
          {
            timezone: defaultTimezone,
            localStartTime,
            localEndTime,
            startsOn,
            endsOn: endsOn || null,
            isoWeekdays,
            status
          }
        );
      }

      return apiPost<ApiResponse<ScheduleTemplate, { generatedCount: number }>>(
        "/schedule-templates",
        {
          taskId,
          timezone: defaultTimezone,
          localStartTime,
          localEndTime,
          startsOn,
          endsOn: endsOn || null,
          isoWeekdays,
          status
        }
      );
    },
    onSuccess: (response) => {
      setSelectedId(response.data.id);
      if (editingId) {
        setFeedback({
          type: "ok",
          text: "Template berhasil diperbarui. Jadwal historis tetap terjaga."
        });
      } else {
        const count =
          response.meta && "generatedCount" in response.meta ? response.meta.generatedCount : 0;
        setFeedback({
          type: "ok",
          text: `Template berhasil dibuat (${count} jadwal dalam horizon 30 hari).`
        });
      }
      resetEditor();
      void queryClient.invalidateQueries({ queryKey: ["schedule-templates"] });
      void queryClient.invalidateQueries({ queryKey: ["tasks"] });
      void queryClient.invalidateQueries({ queryKey: ["task"] });
    },
    onError: (error) => {
      setFormError(
        error instanceof ApiError ? error.message : "Gagal menyimpan template jadwal."
      );
    }
  });

  const pauseMutation = useMutation({
    mutationFn: (id: string) =>
      apiPost<ApiResponse<ScheduleTemplate>>(`/schedule-templates/${id}/pause`),
    onSuccess: () => {
      setFeedback({
        type: "ok",
        text: "Template dijeda. Riwayat jadwal yang sudah dibuat tetap tersimpan."
      });
      void queryClient.invalidateQueries({ queryKey: ["schedule-templates"] });
    },
    onError: (error) => {
      setFeedback({
        type: "error",
        text: error instanceof ApiError ? error.message : "Gagal menjeda template."
      });
    }
  });

  const resumeMutation = useMutation({
    mutationFn: (id: string) =>
      apiPost<ApiResponse<ScheduleTemplate, { generatedCount: number }>>(
        `/schedule-templates/${id}/resume`
      ),
    onSuccess: (res) => {
      setFeedback({
        type: "ok",
        text: `Template diaktifkan kembali (${res.meta?.generatedCount ?? 0} jadwal baru dibuat).`
      });
      void queryClient.invalidateQueries({ queryKey: ["schedule-templates"] });
    },
    onError: (error) => {
      setFeedback({
        type: "error",
        text: error instanceof ApiError ? error.message : "Gagal mengaktifkan template."
      });
    }
  });

  const archiveMutation = useMutation({
    mutationFn: (id: string) =>
      apiPost<ApiResponse<ScheduleTemplate>>(`/schedule-templates/${id}/archive`),
    onSuccess: () => {
      setFeedback({
        type: "ok",
        text: "Template diarsipkan. Riwayat jadwal sebelumnya tetap terjaga."
      });
      void queryClient.invalidateQueries({ queryKey: ["schedule-templates"] });
    },
    onError: (error) => {
      setFeedback({
        type: "error",
        text: error instanceof ApiError ? error.message : "Gagal mengarsipkan template."
      });
    }
  });

  function toggleWeekday(iso: number) {
    setIsoWeekdays((prev) =>
      prev.includes(iso) ? prev.filter((item) => item !== iso) : [...prev, iso].sort((a, b) => a - b)
    );
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    setFeedback(null);

    if (!editingId && !taskId) {
      setFormError("Pilih aktivitas terlebih dahulu.");
      return;
    }
    if (isoWeekdays.length === 0) {
      setFormError("Pilih minimal satu hari berulang.");
      return;
    }
    if (computeMinutesBetweenTimes(localStartTime, localEndTime) <= 0) {
      setFormError("Waktu selesai harus setelah waktu mulai.");
      return;
    }
    if (endsOn && endsOn < startsOn) {
      setFormError("Tanggal akhir tidak boleh lebih awal dari tanggal mulai.");
      return;
    }

    saveMutation.mutate();
  }

  const editorDuration = computeMinutesBetweenTimes(localStartTime, localEndTime);
  const previewDates = previewUpcomingDates(startsOn, endsOn || null, isoWeekdays, defaultTimezone, 5);
  const activeCount = templates.filter((item) => item.status === "active").length;

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-[28px] font-semibold leading-tight text-ink">Jadwal berulang</h1>
          <span className="inline-flex items-center rounded-lg border border-quiet bg-paper px-2.5 py-1 font-mono text-xs text-sage">
            {formatTimezoneLabel(defaultTimezone)}
          </span>
        </div>
        <button
          type="button"
          onClick={() => {
            resetEditor();
            editorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
          }}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-juniper px-5 text-sm font-semibold text-white transition-colors hover:bg-juniper-deep"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Buat jadwal berulang
        </button>
      </header>

      {feedback && (
        <p
          className={`rounded-xl border px-4 py-3 text-sm ${
            feedback.type === "error"
              ? "border-danger/30 bg-danger-wash text-danger"
              : "border-juniper/25 bg-wash text-juniper"
          }`}
        >
          {feedback.text}
        </p>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <section className="overflow-hidden rounded-2xl border border-quiet bg-paper xl:col-span-8">
          <div className="flex items-center justify-between border-b border-quiet px-5 py-4">
            <h2 className="text-base font-semibold text-ink">Daftar jadwal berulang</h2>
            <span className="font-mono text-xs text-sage tabular-nums">
              {activeCount} jadwal aktif
            </span>
          </div>

          {templatesQuery.isLoading ? (
            <div className="space-y-3 p-5">
              {[1, 2, 3].map((row) => (
                <div key={row} className="h-12 animate-pulse rounded-xl bg-soft-slate" />
              ))}
            </div>
          ) : templatesQuery.isError ? (
            <div className="p-8 text-center">
              <p className="text-sm text-danger">Daftar jadwal berulang gagal dimuat.</p>
              <button
                type="button"
                onClick={() => void templatesQuery.refetch()}
                className="mt-3 inline-flex min-h-11 items-center rounded-xl border border-quiet px-4 text-sm text-ink hover:bg-soft-slate"
              >
                Coba lagi
              </button>
            </div>
          ) : templates.length === 0 ? (
            <div className="p-10 text-center">
              <Repeat className="mx-auto h-6 w-6 text-sage" aria-hidden="true" />
              <p className="mt-3 text-base font-medium text-ink">Belum ada jadwal berulang.</p>
              <p className="mt-1 text-sm text-sage">
                Gunakan template agar aktivitas rutin dibuat otomatis tanpa input manual setiap hari.
              </p>
            </div>
          ) : (
            <>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-quiet bg-mist/60 text-xs font-medium text-sage">
                    <tr>
                      <th className="px-4 py-3">Aktivitas</th>
                      <th className="px-3 py-3">Hari</th>
                      <th className="px-3 py-3">Jam lokal</th>
                      <th className="px-3 py-3">Durasi</th>
                      <th className="px-3 py-3">Rentang tanggal</th>
                      <th className="px-3 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-quiet">
                    {templates.map((template) => {
                      const isSelected = template.id === effectiveSelectedId;
                      return (
                        <tr
                          key={template.id}
                          onClick={() => setSelectedId(template.id)}
                          className={`cursor-pointer transition-colors ${
                            isSelected ? "bg-wash/60" : "hover:bg-mist/60"
                          }`}
                        >
                          <td className="px-4 py-3.5 font-medium text-ink">
                            {template.task.title}
                          </td>
                          <td className="px-3 py-3.5 text-xs text-sage">
                            {formatWeekdaysSummary(template.isoWeekdays)}
                          </td>
                          <td className="px-3 py-3.5 font-mono text-xs text-ink tabular-nums">
                            {formatTimeDot(template.localStartTime)}
                          </td>
                          <td className="px-3 py-3.5 font-mono text-xs text-ink tabular-nums">
                            {formatDuration(template.durationMinutes)}
                          </td>
                          <td className="px-3 py-3.5 font-mono text-xs text-sage tabular-nums">
                            {template.endsOn
                              ? `${formatDateId(template.startsOn)} – ${formatDateId(template.endsOn)}`
                              : `mulai ${formatDateId(template.startsOn)}`}
                          </td>
                          <td className="px-3 py-3.5">
                            <TemplateStatusBadge status={template.status} />
                          </td>
                          <td className="px-4 py-3.5 text-right">
                            {template.status !== "archived" && (
                              <button
                                type="button"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  loadTemplateIntoEditor(template);
                                }}
                                className="min-h-9 rounded-lg px-2.5 text-xs font-medium text-juniper hover:bg-wash"
                              >
                                Edit
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <ul className="divide-y divide-quiet md:hidden">
                {templates.map((template) => (
                  <li key={template.id} className="p-4">
                    <button
                      type="button"
                      onClick={() => setSelectedId(template.id)}
                      className="w-full text-left"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-medium text-ink">{template.task.title}</p>
                        <TemplateStatusBadge status={template.status} />
                      </div>
                      <p className="mt-1 text-xs text-sage">
                        {formatWeekdaysSummary(template.isoWeekdays)}
                      </p>
                      <p className="mt-1 font-mono text-xs text-ink tabular-nums">
                        {formatTimeDot(template.localStartTime)}–
                        {formatTimeDot(template.localEndTime)} ·{" "}
                        {formatDuration(template.durationMinutes)}
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        <aside className="xl:col-span-4">
          <div className="rounded-2xl border border-quiet bg-paper p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-sage">Detail jadwal terpilih</p>
              {selectedTemplate && <TemplateStatusBadge status={selectedTemplate.status} />}
            </div>

            {!selectedTemplate ? (
              <p className="py-8 text-center text-sm text-sage">
                Pilih satu template untuk melihat rincian dan kontrol jeda/arsip.
              </p>
            ) : (
              <div className="mt-3 space-y-4">
                <h2 className="text-lg font-semibold text-ink">{selectedTemplate.task.title}</h2>

                <div className="grid grid-cols-2 gap-3 rounded-xl bg-mist/70 p-3.5">
                  <div>
                    <p className="text-xs text-sage">Kategori</p>
                    <div className="mt-1">
                      <CategoryChip category={selectedTemplate.task.category} />
                    </div>
                  </div>
                  <div>
                    <p className="text-xs text-sage">Prioritas</p>
                    <div className="mt-1">
                      <PriorityBadge priority={selectedTemplate.task.priority} />
                    </div>
                  </div>
                  <div>
                    <p className="text-xs text-sage">Fleksibilitas</p>
                    <div className="mt-1">
                      <FlexibilityLabel flexibility={selectedTemplate.task.flexibility} />
                    </div>
                  </div>
                  <div>
                    <p className="text-xs text-sage">Waktu lokal</p>
                    <p className="mt-1 font-mono text-xs font-medium text-ink tabular-nums">
                      {formatTimeDot(selectedTemplate.localStartTime)}–
                      {formatTimeDot(selectedTemplate.localEndTime)}
                    </p>
                  </div>
                </div>

                <div className="flex gap-2.5 rounded-xl border border-quiet bg-mist/50 p-3.5 text-xs leading-relaxed text-sage">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-sage" aria-hidden="true" />
                  <p>
                    Menjeda jadwal berulang akan menghentikan kemunculan berikutnya, tetapi tidak
                    menghapus riwayat jadwal yang sudah dibuat.
                  </p>
                </div>

                {selectedTemplate.status !== "archived" && (
                  <div className="flex flex-wrap gap-2">
                    {selectedTemplate.status === "active" ? (
                      <button
                        type="button"
                        disabled={pauseMutation.isPending}
                        onClick={() => pauseMutation.mutate(selectedTemplate.id)}
                        className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-quiet bg-paper px-3 text-xs font-medium text-ink hover:bg-soft-slate disabled:opacity-60"
                      >
                        <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                        Jeda template
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={resumeMutation.isPending}
                        onClick={() => resumeMutation.mutate(selectedTemplate.id)}
                        className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-juniper/30 bg-wash px-3 text-xs font-medium text-juniper hover:bg-wash/80 disabled:opacity-60"
                      >
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                        Aktifkan lagi
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={archiveMutation.isPending}
                      onClick={() => archiveMutation.mutate(selectedTemplate.id)}
                      className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-quiet bg-paper px-3 text-xs font-medium text-sage hover:bg-soft-slate hover:text-ink disabled:opacity-60"
                    >
                      <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                      Arsipkan
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </aside>
      </div>

      <form
        ref={editorRef}
        onSubmit={handleSubmit}
        className="rounded-2xl border border-quiet bg-paper p-5 lg:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-quiet pb-4">
          <div>
            <h2 className="text-lg font-semibold text-ink">
              {editingId ? "Ubah jadwal berulang" : "Buat atau ubah jadwal berulang"}
            </h2>
            <p className="mt-0.5 text-sm text-sage">
              Atur pola mingguan untuk aktivitas Anda. Perubahan hanya memengaruhi jadwal mendatang
              yang belum dimulai.
            </p>
          </div>
          <span className="rounded-lg border border-quiet bg-soft-slate px-2.5 py-1 font-mono text-xs text-sage">
            {formatTimezoneLabel(defaultTimezone)}
          </span>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-12">
          <div className="space-y-5 xl:col-span-8">
            <div>
              <label htmlFor="tpl-task" className="block text-sm font-medium text-ink">
                Aktivitas
              </label>
              <select
                id="tpl-task"
                value={taskId}
                disabled={Boolean(editingId) || activeTasks.length === 0}
                onChange={(event) => setTaskId(event.target.value)}
                className="mt-2 h-11 w-full rounded-xl border border-quiet bg-paper px-3 text-sm text-ink disabled:bg-soft-slate disabled:text-sage"
              >
                {activeTasks.length === 0 ? (
                  <option value="">Belum ada aktivitas aktif</option>
                ) : (
                  activeTasks.map((task) => (
                    <option key={task.id} value={task.id}>
                      {task.title}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <p className="text-sm font-medium text-ink">Hari</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {ISO_WEEKDAYS.map((day) => {
                  const active = isoWeekdays.includes(day.value);
                  return (
                    <button
                      key={day.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleWeekday(day.value)}
                      className={`min-h-11 rounded-xl border px-3.5 text-sm font-medium transition-colors ${
                        active
                          ? "border-juniper bg-wash text-juniper-deep"
                          : "border-quiet bg-paper text-sage hover:bg-soft-slate hover:text-ink"
                      }`}
                    >
                      {day.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="tpl-start-time" className="block text-sm font-medium text-ink">
                  Jam mulai (24j)
                </label>
                <input
                  id="tpl-start-time"
                  type="time"
                  value={localStartTime}
                  onChange={(event) => {
                    const nextStart = event.target.value;
                    setLocalStartTime(nextStart);
                    if (editorDuration > 0) {
                      setLocalEndTime(addMinutesToTime(nextStart, editorDuration));
                    }
                  }}
                  className="mt-2 h-11 w-full rounded-xl border border-quiet bg-paper px-3 font-mono text-sm text-ink tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="tpl-end-time" className="block text-sm font-medium text-ink">
                  Jam selesai (24j)
                </label>
                <input
                  id="tpl-end-time"
                  type="time"
                  value={localEndTime}
                  onChange={(event) => setLocalEndTime(event.target.value)}
                  className="mt-2 h-11 w-full rounded-xl border border-quiet bg-paper px-3 font-mono text-sm text-ink tabular-nums"
                />
              </div>
              <div>
                <p className="text-sm font-medium text-ink">Durasi</p>
                <div className="mt-2 flex h-11 items-center rounded-xl border border-quiet bg-soft-slate px-3 font-mono text-sm text-ink tabular-nums">
                  {editorDuration > 0 ? formatDuration(editorDuration) : "Tidak valid"}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="tpl-starts-on" className="block text-sm font-medium text-ink">
                  Tanggal mulai
                </label>
                <input
                  id="tpl-starts-on"
                  type="date"
                  value={startsOn}
                  onChange={(event) => setStartsOn(event.target.value)}
                  className="mt-2 h-11 w-full rounded-xl border border-quiet bg-paper px-3 font-mono text-sm text-ink tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="tpl-ends-on" className="block text-sm font-medium text-ink">
                  Tanggal selesai <span className="font-normal text-sage">(opsional)</span>
                </label>
                <input
                  id="tpl-ends-on"
                  type="date"
                  value={endsOn}
                  onChange={(event) => setEndsOn(event.target.value)}
                  className="mt-2 h-11 w-full rounded-xl border border-quiet bg-paper px-3 font-mono text-sm text-ink tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <p className="text-sm font-medium text-ink">Konteks zona waktu</p>
                <div className="mt-2 flex h-11 items-center rounded-xl border border-quiet bg-soft-slate px-3 font-mono text-sm text-sage">
                  {formatTimezoneLabel(defaultTimezone)}
                </div>
              </div>
              <div>
                <p className="text-sm font-medium text-ink">Status</p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {(["active", "paused"] as const).map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setStatus(item)}
                      className={`min-h-11 rounded-xl border px-3 text-sm font-medium transition-colors ${
                        status === item
                          ? "border-juniper bg-wash text-juniper-deep"
                          : "border-quiet bg-paper text-sage hover:bg-soft-slate"
                      }`}
                    >
                      {item === "active" ? "Aktif" : "Dijeda"}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {formError && (
              <p className="rounded-xl border border-danger/30 bg-danger-wash px-3.5 py-2.5 text-sm text-danger">
                {formError}
              </p>
            )}

            <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
              {editingId && (
                <button
                  type="button"
                  onClick={resetEditor}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-quiet bg-paper px-5 text-sm font-medium text-ink hover:bg-soft-slate"
                >
                  Batal
                </button>
              )}
              <button
                type="submit"
                disabled={saveMutation.isPending || (!editingId && activeTasks.length === 0)}
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-juniper px-5 text-sm font-semibold text-white transition-colors hover:bg-juniper-deep disabled:opacity-60"
              >
                {saveMutation.isPending
                  ? "Menyimpan..."
                  : editingId
                    ? "Simpan perubahan"
                    : "Simpan jadwal berulang"}
              </button>
            </div>
          </div>

          <aside className="xl:col-span-4">
            <div className="rounded-2xl border border-quiet bg-mist/60 p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-ink">Contoh jadwal berikutnya</h3>
                <Calendar className="h-4 w-4 text-sage" aria-hidden="true" />
              </div>

              {previewDates.length === 0 || editorDuration <= 0 ? (
                <p className="mt-4 text-xs text-sage">
                  Pilih hari, tanggal mulai, dan jam yang valid untuk melihat pratinjau jadwal.
                </p>
              ) : (
                <ul className="mt-4 divide-y divide-quiet">
                  {previewDates.map((dateStr) => (
                    <li
                      key={dateStr}
                      className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                    >
                      <span className="font-medium text-ink">{formatFullDateId(dateStr)}</span>
                      <span className="font-mono text-sage tabular-nums">
                        {formatTimeDot(localStartTime)}–{formatTimeDot(localEndTime)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </aside>
        </div>
      </form>
    </div>
  );
}

