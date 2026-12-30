import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeftRight,
  Calendar,
  ChevronLeft,
  CircleDashed,
  Lock
} from "lucide-react";
import {
  CategoryChip,
  FlexibilityLabel,
  PriorityBadge
} from "../features/activities/components/ActivityBadges";
import type { ApiResponse, Category, TaskDetail } from "../features/activities/types";
import { ApiError, apiGet, apiPatch, apiPost } from "../lib/api-client";
import {
  PRIORITY_OPTIONS,
  addMinutesToTime,
  computeMinutesBetweenTimes,
  formatDateSlashId,
  formatDuration,
  formatTimeDot,
  formatTimezoneLabel,
  getTodayDateString,
  type ScheduleFlexibility,
  type TaskPriority
} from "../lib/formatters";

type PreferencesResponse = {
  timezone: string;
};

export function ActivityFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const prefsQuery = useQuery({
    queryKey: ["preferences"],
    queryFn: () => apiGet<ApiResponse<PreferencesResponse | null>>("/preferences")
  });
  const timezone = prefsQuery.data?.data?.timezone ?? "Asia/Jakarta";

  const categoriesQuery = useQuery({
    queryKey: ["categories"],
    queryFn: () => apiGet<ApiResponse<Category[]>>("/categories")
  });
  const categories = categoriesQuery.data?.data ?? [];

  const taskQuery = useQuery({
    queryKey: ["task", id],
    queryFn: () => apiGet<ApiResponse<TaskDetail>>(`/tasks/${id}`),
    enabled: isEdit
  });

  const [title, setTitle] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("normal");
  const [flexibility, setFlexibility] = useState<ScheduleFlexibility>("flexible");
  const [durationStr, setDurationStr] = useState("60");
  const [deadline, setDeadline] = useState("");
  const [notes, setNotes] = useState("");
  const [showNotes, setShowNotes] = useState(false);

  const [scheduleMode, setScheduleMode] = useState<"scheduled" | "unscheduled">("unscheduled");
  const [scheduleDate, setScheduleDate] = useState(() => getTodayDateString("Asia/Jakarta"));
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("10:00");

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [hydratedId, setHydratedId] = useState<string | null>(null);

  useEffect(() => {
    const task = taskQuery.data?.data;
    if (isEdit && task && hydratedId !== task.id) {
      setTitle(task.title);
      setCategoryId(task.categoryId ?? "");
      setPriority(task.priority);
      setFlexibility(task.flexibility);
      setDurationStr(task.estimatedDurationMinutes ? String(task.estimatedDurationMinutes) : "");
      setDeadline(task.deadline ?? "");
      setNotes(task.notes ?? "");
      setShowNotes(Boolean(task.notes));
      setHydratedId(task.id);
    }
  }, [isEdit, taskQuery.data, hydratedId]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const durationValue = durationStr.trim() ? Number(durationStr) : null;
      const basePayload = {
        title: title.trim(),
        categoryId: categoryId || null,
        priority,
        flexibility,
        estimatedDurationMinutes: durationValue,
        deadline: deadline || null,
        notes: notes.trim() || null
      };

      if (isEdit && id) {
        return apiPatch<ApiResponse<TaskDetail>>(`/tasks/${id}`, basePayload);
      }

      return apiPost<ApiResponse<TaskDetail>>("/tasks", {
        ...basePayload,
        schedule:
          scheduleMode === "scheduled"
            ? {
                mode: "scheduled",
                date: scheduleDate,
                startTime,
                endTime,
                timezone
              }
            : { mode: "unscheduled" }
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["tasks"] });
      void queryClient.invalidateQueries({ queryKey: ["task"] });
      navigate("/activities");
    },
    onError: (error) => {
      setFormError(
        error instanceof ApiError ? error.message : "Gagal menyimpan aktivitas. Coba lagi."
      );
    }
  });

  function validate(): boolean {
    const errors: Record<string, string> = {};
    if (!title.trim()) {
      errors.title = "Nama aktivitas wajib diisi sebelum menyimpan.";
    }
    if (durationStr.trim()) {
      const num = Number(durationStr);
      if (!Number.isInteger(num) || num < 1 || num > 1440) {
        errors.duration = "Durasi harus berupa bilangan bulat antara 1 dan 1440 menit.";
      }
    }
    if (!isEdit && scheduleMode === "scheduled") {
      if (!scheduleDate) {
        errors.scheduleDate = "Tanggal jadwal wajib diisi.";
      }
      if (computeMinutesBetweenTimes(startTime, endTime) <= 0) {
        errors.endTime = "Waktu selesai harus setelah waktu mulai.";
      }
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    if (!validate()) return;
    saveMutation.mutate();
  }

  const selectedCategory = categories.find((cat) => cat.id === categoryId) ?? null;
  const previewDuration = durationStr.trim() ? Number(durationStr) : null;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            to="/activities"
            aria-label="Kembali ke daftar aktivitas"
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-quiet bg-paper text-ink hover:bg-soft-slate"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </Link>
          <div>
            <h1 className="text-2xl font-semibold text-ink">
              {isEdit ? "Ubah aktivitas" : "Aktivitas baru"}
            </h1>
            <p className="mt-0.5 text-sm text-sage">
              {isEdit
                ? "Perubahan definisi tidak akan mengubah jadwal yang sudah selesai."
                : "Definisi aktivitas dapat dijadwalkan satu kali atau diulang sesuai kebutuhan Anda."}
            </p>
          </div>
        </div>
        <span className="inline-flex items-center rounded-lg border border-quiet bg-paper px-3 py-1.5 font-mono text-xs font-medium text-sage">
          {formatTimezoneLabel(timezone)}
        </span>
      </header>

      {isEdit && taskQuery.isLoading ? (
        <div className="h-64 animate-pulse rounded-2xl border border-quiet bg-paper" />
      ) : (
        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <div className="space-y-6 rounded-2xl border border-quiet bg-paper p-5 lg:p-6 xl:col-span-8">
            <div>
              <label htmlFor="activity-title" className="block text-sm font-medium text-ink">
                Nama aktivitas <span className="text-danger">*</span>
              </label>
              <input
                id="activity-title"
                value={title}
                onChange={(event) => {
                  setTitle(event.target.value);
                  if (fieldErrors.title) setFieldErrors({ ...fieldErrors, title: "" });
                }}
                placeholder="Contoh: Belajar React.js"
                className={`mt-2 h-11 w-full rounded-xl border bg-paper px-3.5 text-sm text-ink placeholder:text-sage ${
                  fieldErrors.title ? "border-danger" : "border-quiet"
                }`}
              />
              {fieldErrors.title && (
                <p className="mt-1.5 text-xs text-danger">{fieldErrors.title}</p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="activity-category" className="block text-sm font-medium text-ink">
                  Kategori
                </label>
                <select
                  id="activity-category"
                  value={categoryId}
                  onChange={(event) => setCategoryId(event.target.value)}
                  className="mt-2 h-11 w-full rounded-xl border border-quiet bg-paper px-3 text-sm text-ink"
                >
                  <option value="">Tanpa kategori</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="activity-duration" className="block text-sm font-medium text-ink">
                  Estimasi durasi
                </label>
                <div className="relative mt-2">
                  <input
                    id="activity-duration"
                    type="number"
                    min={1}
                    max={1440}
                    value={durationStr}
                    onChange={(event) => {
                      const val = event.target.value;
                      setDurationStr(val);
                      const mins = Number(val);
                      if (Number.isInteger(mins) && mins >= 1 && mins <= 1440) {
                        setEndTime(addMinutesToTime(startTime, mins));
                      }
                    }}
                    className={`h-11 w-full rounded-xl border bg-paper pl-3.5 pr-16 font-mono text-sm text-ink tabular-nums ${
                      fieldErrors.duration ? "border-danger" : "border-quiet"
                    }`}
                  />
                  <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-sage">
                    menit
                  </span>
                </div>
                {fieldErrors.duration && (
                  <p className="mt-1.5 text-xs text-danger">{fieldErrors.duration}</p>
                )}
              </div>
            </div>

            <div>
              <p className="text-sm font-medium text-ink">Prioritas</p>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {PRIORITY_OPTIONS.map((option) => {
                  const active = priority === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setPriority(option.value)}
                      className={`min-h-11 rounded-xl border px-3 text-sm font-medium transition-colors ${
                        active
                          ? "border-juniper bg-wash text-juniper-deep"
                          : "border-quiet bg-paper text-ink hover:bg-soft-slate"
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-sm font-medium text-ink">Fleksibilitas</p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setFlexibility("fixed")}
                  className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-medium transition-colors ${
                    flexibility === "fixed"
                      ? "border-juniper bg-wash text-juniper-deep"
                      : "border-quiet bg-paper text-ink hover:bg-soft-slate"
                  }`}
                >
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  Tetap
                </button>
                <button
                  type="button"
                  onClick={() => setFlexibility("flexible")}
                  className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-medium transition-colors ${
                    flexibility === "flexible"
                      ? "border-juniper bg-wash text-juniper-deep"
                      : "border-quiet bg-paper text-ink hover:bg-soft-slate"
                  }`}
                >
                  <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
                  Fleksibel
                </button>
              </div>
              <p className="mt-1.5 text-xs text-sage">
                Tetap tidak dipindahkan otomatis; Fleksibel dapat direkomendasikan untuk disesuaikan.
              </p>
            </div>

            <div className="max-w-xs">
              <label htmlFor="activity-deadline" className="block text-sm font-medium text-ink">
                Tenggat <span className="font-normal text-sage">(opsional)</span>
              </label>
              <input
                id="activity-deadline"
                type="date"
                value={deadline}
                onChange={(event) => setDeadline(event.target.value)}
                className="mt-2 h-11 w-full rounded-xl border border-quiet bg-paper px-3 font-mono text-sm text-ink tabular-nums"
              />
            </div>

            <div>
              {!showNotes ? (
                <button
                  type="button"
                  onClick={() => setShowNotes(true)}
                  className="min-h-11 text-sm font-medium text-juniper hover:text-juniper-deep"
                >
                  + Tambah catatan (opsional)
                </button>
              ) : (
                <div>
                  <label htmlFor="activity-notes" className="block text-sm font-medium text-ink">
                    Catatan <span className="font-normal text-sage">(opsional)</span>
                  </label>
                  <textarea
                    id="activity-notes"
                    rows={3}
                    value={notes}
                    onChange={(event) => setNotes(event.target.value)}
                    placeholder="Tambahkan konteks atau target singkat..."
                    className="mt-2 w-full rounded-xl border border-quiet bg-paper p-3 text-sm text-ink placeholder:text-sage"
                  />
                </div>
              )}
            </div>

            {!isEdit && (
              <div className="border-t border-quiet pt-6">
                <p className="text-sm font-semibold text-ink">Penjadwalan</p>
                <p className="mt-1 text-xs text-sage">
                  Tentukan apakah aktivitas ini langsung dijadwalkan sekali atau disimpan tanpa waktu.
                </p>

                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setScheduleMode("scheduled")}
                    className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-medium transition-colors ${
                      scheduleMode === "scheduled"
                        ? "border-juniper bg-wash text-juniper-deep"
                        : "border-quiet bg-paper text-ink hover:bg-soft-slate"
                    }`}
                  >
                    <Calendar className="h-4 w-4" aria-hidden="true" />
                    Jadwalkan sekarang
                  </button>
                  <button
                    type="button"
                    onClick={() => setScheduleMode("unscheduled")}
                    className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-medium transition-colors ${
                      scheduleMode === "unscheduled"
                        ? "border-juniper bg-wash text-juniper-deep"
                        : "border-quiet bg-paper text-ink hover:bg-soft-slate"
                    }`}
                  >
                    <CircleDashed className="h-4 w-4" aria-hidden="true" />
                    Simpan tanpa waktu
                  </button>
                </div>

                {scheduleMode === "scheduled" && (
                  <div className="mt-4 grid grid-cols-1 gap-4 rounded-xl bg-mist/70 p-4 sm:grid-cols-3">
                    <div>
                      <label htmlFor="sched-date" className="block text-xs font-medium text-ink">
                        Tanggal
                      </label>
                      <input
                        id="sched-date"
                        type="date"
                        value={scheduleDate}
                        onChange={(event) => setScheduleDate(event.target.value)}
                        className="mt-1.5 h-11 w-full rounded-xl border border-quiet bg-paper px-3 font-mono text-sm text-ink tabular-nums"
                      />
                      {fieldErrors.scheduleDate && (
                        <p className="mt-1 text-xs text-danger">{fieldErrors.scheduleDate}</p>
                      )}
                    </div>
                    <div>
                      <label htmlFor="sched-start" className="block text-xs font-medium text-ink">
                        Waktu mulai (24j)
                      </label>
                      <input
                        id="sched-start"
                        type="time"
                        value={startTime}
                        onChange={(event) => {
                          const nextStart = event.target.value;
                          setStartTime(nextStart);
                          const mins = Number(durationStr);
                          if (Number.isInteger(mins) && mins >= 1 && mins <= 1440) {
                            setEndTime(addMinutesToTime(nextStart, mins));
                          }
                        }}
                        className="mt-1.5 h-11 w-full rounded-xl border border-quiet bg-paper px-3 font-mono text-sm text-ink tabular-nums"
                      />
                    </div>
                    <div>
                      <label htmlFor="sched-end" className="block text-xs font-medium text-ink">
                        Waktu selesai (24j)
                      </label>
                      <input
                        id="sched-end"
                        type="time"
                        value={endTime}
                        onChange={(event) => setEndTime(event.target.value)}
                        className={`mt-1.5 h-11 w-full rounded-xl border bg-paper px-3 font-mono text-sm text-ink tabular-nums ${
                          fieldErrors.endTime ? "border-danger" : "border-quiet"
                        }`}
                      />
                      {fieldErrors.endTime && (
                        <p className="mt-1 text-xs text-danger">{fieldErrors.endTime}</p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {formError && (
              <p className="rounded-xl border border-danger/30 bg-danger-wash px-3.5 py-2.5 text-sm text-danger">
                {formError}
              </p>
            )}

            <div className="flex flex-col-reverse gap-3 border-t border-quiet pt-5 sm:flex-row sm:justify-end">
              <Link
                to="/activities"
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-quiet bg-paper px-5 text-sm font-medium text-ink hover:bg-soft-slate"
              >
                Batal
              </Link>
              <button
                type="submit"
                disabled={saveMutation.isPending}
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-juniper px-5 text-sm font-semibold text-white transition-colors hover:bg-juniper-deep disabled:opacity-60"
              >
                {saveMutation.isPending ? "Menyimpan..." : "Simpan aktivitas"}
              </button>
            </div>
          </div>

          <aside className="xl:col-span-4">
            <div className="rounded-2xl border border-quiet bg-paper p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-sage">
                  Pratinjau aktivitas
                </p>
                <span className="rounded-md border border-juniper/25 bg-wash px-2 py-0.5 text-xs font-medium text-juniper">
                  {isEdit
                    ? "Master task"
                    : scheduleMode === "scheduled"
                      ? "Terjadwal"
                      : "Belum dijadwalkan"}
                </span>
              </div>

              <p className="mt-4 text-base font-semibold text-ink">
                {title.trim() || (
                  <span className="font-normal italic text-sage">Belum ada nama aktivitas</span>
                )}
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <CategoryChip category={selectedCategory} />
                <PriorityBadge priority={priority} />
                <FlexibilityLabel flexibility={flexibility} />
              </div>

              <dl className="mt-5 space-y-2 border-t border-quiet pt-4 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-sage">Estimasi durasi</dt>
                  <dd className="font-mono text-ink tabular-nums">
                    {formatDuration(previewDuration)}
                  </dd>
                </div>
                {!isEdit && scheduleMode === "scheduled" && (
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-sage">Slot waktu</dt>
                    <dd className="font-mono text-xs text-ink tabular-nums">
                      {formatDateSlashId(scheduleDate)} · {formatTimeDot(startTime)}–
                      {formatTimeDot(endTime)}
                    </dd>
                  </div>
                )}
                {deadline && (
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-sage">Tenggat</dt>
                    <dd className="font-mono text-xs text-ink tabular-nums">
                      {formatDateSlashId(deadline)}
                    </dd>
                  </div>
                )}
              </dl>
            </div>
          </aside>
        </form>
      )}
    </div>
  );
}

