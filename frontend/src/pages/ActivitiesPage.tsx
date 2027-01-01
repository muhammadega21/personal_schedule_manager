import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Archive,
  Calendar,
  Pencil,
  Plus,
  RotateCcw,
  Search,
} from "lucide-react";
import {
  CategoryChip,
  FlexibilityLabel,
  OccurrenceStatusBadge,
  PriorityBadge,
  UsageBadge,
} from "../features/activities/components/ActivityBadges";
import type {
  ApiResponse,
  Category,
  TaskDetail,
  TaskSummary,
} from "../features/activities/types";
import { ApiError, apiGet, apiPost } from "../lib/api-client";
import {
  ACTIVITY_EVENT_LABELS,
  PRIORITY_OPTIONS,
  formatDateId,
  formatDuration,
  formatTimeRangeFromIso,
  type ScheduleFlexibility,
  type TaskPriority,
  type TaskStatus,
} from "../lib/formatters";

export function ActivitiesPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [priority, setPriority] = useState<"" | TaskPriority>("");
  const [flexibility, setFlexibility] = useState<"" | ScheduleFlexibility>("");
  const [status, setStatus] = useState<TaskStatus>("active");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");

  const categoriesQuery = useQuery({
    queryKey: ["categories"],
    queryFn: () => apiGet<ApiResponse<Category[]>>("/categories"),
  });

  const queryParams = new URLSearchParams();
  queryParams.set("status", status);
  if (search.trim()) queryParams.set("search", search.trim());
  if (categoryId) queryParams.set("categoryId", categoryId);
  if (priority) queryParams.set("priority", priority);
  if (flexibility) queryParams.set("flexibility", flexibility);

  const tasksQuery = useQuery({
    queryKey: [
      "tasks",
      { status, search: search.trim(), categoryId, priority, flexibility },
    ],
    queryFn: () =>
      apiGet<ApiResponse<TaskSummary[], { total: number }>>(
        `/tasks?${queryParams.toString()}`,
      ),
  });

  const tasks = tasksQuery.data?.data ?? [];
  const effectiveSelectedId =
    selectedId && tasks.some((item) => item.id === selectedId)
      ? selectedId
      : (tasks[0]?.id ?? null);

  const detailQuery = useQuery({
    queryKey: ["task", effectiveSelectedId],
    queryFn: () =>
      apiGet<ApiResponse<TaskDetail>>(`/tasks/${effectiveSelectedId}`),
    enabled: Boolean(effectiveSelectedId),
  });

  const archiveMutation = useMutation({
    mutationFn: (id: string) =>
      apiPost<ApiResponse<TaskDetail>>(`/tasks/${id}/archive`),
    onSuccess: () => {
      setActionError("");
      void queryClient.invalidateQueries({ queryKey: ["tasks"] });
      void queryClient.invalidateQueries({ queryKey: ["task"] });
    },
    onError: (error) => {
      setActionError(
        error instanceof ApiError
          ? error.message
          : "Gagal mengarsipkan aktivitas.",
      );
    },
  });

  const restoreMutation = useMutation({
    mutationFn: (id: string) =>
      apiPost<ApiResponse<TaskDetail>>(`/tasks/${id}/restore`),
    onSuccess: () => {
      setActionError("");
      void queryClient.invalidateQueries({ queryKey: ["tasks"] });
      void queryClient.invalidateQueries({ queryKey: ["task"] });
    },
    onError: (error) => {
      setActionError(
        error instanceof ApiError
          ? error.message
          : "Gagal memulihkan aktivitas.",
      );
    },
  });

  const categories = categoriesQuery.data?.data ?? [];
  const hasActiveFilter = Boolean(
    search.trim() || categoryId || priority || flexibility,
  );
  const selectedDetail = detailQuery.data?.data ?? null;

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[28px] font-semibold leading-tight text-ink">
            Aktivitas
          </h1>
          <p className="mt-1 text-sm text-sage">
            Kelola definisi aktivitas yang dapat dijadwalkan satu kali atau
            berulang.
          </p>
        </div>
        <Link
          to="/activities/new"
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-juniper px-5 text-sm font-semibold text-white transition-colors hover:bg-juniper-deep"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Aktivitas baru
        </Link>
      </header>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="space-y-4 xl:col-span-8">
          <section className="rounded-2xl border border-quiet bg-paper p-3 lg:p-4">
            <div className="flex flex-col gap-3 lg:items-center">
              <div className="relative flex-1 lg:w-full">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-sage"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Cari aktivitas"
                  aria-label="Cari aktivitas"
                  className="h-11 w-full rounded-xl border border-quiet bg-paper pl-9 pr-3 text-sm text-ink placeholder:text-sage"
                />
              </div>

              <div className="grid grid-cols-2 gap-2 lg:w-full sm:flex sm:flex-wrap sm:items-center">
                <select
                  aria-label="Filter kategori"
                  value={categoryId}
                  onChange={(event) => setCategoryId(event.target.value)}
                  className="h-11 rounded-xl border border-quiet bg-paper px-3 text-sm text-ink"
                >
                  <option value="">Semua kategori</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter prioritas"
                  value={priority}
                  onChange={(event) =>
                    setPriority(event.target.value as "" | TaskPriority)
                  }
                  className="h-11 rounded-xl border border-quiet bg-paper px-3 text-sm text-ink"
                >
                  <option value="">Semua prioritas</option>
                  {PRIORITY_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter fleksibilitas"
                  value={flexibility}
                  onChange={(event) =>
                    setFlexibility(
                      event.target.value as "" | ScheduleFlexibility,
                    )
                  }
                  className="h-11 rounded-xl border border-quiet bg-paper px-3 text-sm text-ink"
                >
                  <option value="">Semua fleksibilitas</option>
                  <option value="fixed">Tetap</option>
                  <option value="flexible">Fleksibel</option>
                </select>

                <div
                  className="col-span-2 inline-flex h-11 rounded-xl border border-quiet bg-soft-slate p-1 sm:col-span-1"
                  role="tablist"
                  aria-label="Status aktivitas"
                >
                  {(["active", "archived"] as TaskStatus[]).map((item) => (
                    <button
                      key={item}
                      type="button"
                      role="tab"
                      aria-selected={status === item}
                      onClick={() => setStatus(item)}
                      className={`flex-1 rounded-lg px-3 text-sm font-medium transition-colors sm:flex-initial ${
                        status === item
                          ? "bg-paper text-ink"
                          : "text-sage hover:text-ink"
                      }`}
                    >
                      {item === "active" ? "Aktif" : "Arsip"}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          <section className="overflow-hidden rounded-2xl border border-quiet bg-paper">
            {tasksQuery.isLoading ? (
              <div
                className="space-y-3 p-5"
                aria-label="Memuat daftar aktivitas"
              >
                {[1, 2, 3, 4].map((row) => (
                  <div
                    key={row}
                    className="h-12 animate-pulse rounded-xl bg-soft-slate"
                  />
                ))}
              </div>
            ) : tasksQuery.isError ? (
              <div className="p-8 text-center">
                <p className="text-sm font-medium text-danger">
                  {tasksQuery.error instanceof ApiError
                    ? tasksQuery.error.message
                    : "Daftar aktivitas gagal dimuat."}
                </p>
                <button
                  type="button"
                  onClick={() => void tasksQuery.refetch()}
                  className="mt-4 inline-flex min-h-11 items-center rounded-xl border border-quiet bg-paper px-4 text-sm font-medium text-ink hover:bg-soft-slate"
                >
                  Coba lagi
                </button>
              </div>
            ) : tasks.length === 0 ? (
              <div className="p-10 text-center">
                <p className="text-base font-medium text-ink">
                  {hasActiveFilter
                    ? "Tidak ada aktivitas yang cocok dengan filter."
                    : status === "archived"
                      ? "Belum ada aktivitas yang diarsipkan."
                      : "Belum ada aktivitas."}
                </p>
                <p className="mt-1 text-sm text-sage">
                  {hasActiveFilter
                    ? "Ubah kata kunci pencarian atau reset filter untuk melihat aktivitas lain."
                    : status === "archived"
                      ? "Aktivitas yang diarsipkan tetap menyimpan riwayat jadwal sebelumnya."
                      : "Tambahkan aktivitas pertama Anda untuk mulai menyusun jadwal."}
                </p>
                {hasActiveFilter ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch("");
                      setCategoryId("");
                      setPriority("");
                      setFlexibility("");
                    }}
                    className="mt-4 inline-flex min-h-11 items-center rounded-xl border border-quiet bg-paper px-4 text-sm font-medium text-ink hover:bg-soft-slate"
                  >
                    Reset filter
                  </button>
                ) : status === "active" ? (
                  <Link
                    to="/activities/new"
                    className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-juniper px-5 text-sm font-semibold text-white hover:bg-juniper-deep"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Aktivitas baru
                  </Link>
                ) : null}
              </div>
            ) : (
              <>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-quiet bg-mist/60 text-xs font-medium text-sage">
                      <tr>
                        <th className="px-4 py-3">Nama aktivitas</th>
                        <th className="px-3 py-3">Kategori</th>
                        <th className="px-3 py-3">Prioritas</th>
                        <th className="px-3 py-3">Fleksibilitas</th>
                        <th className="px-3 py-3">Estimasi durasi</th>
                        <th className="px-4 py-3">Penggunaan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-quiet">
                      {tasks.map((task) => {
                        const isSelected = task.id === effectiveSelectedId;
                        return (
                          <tr
                            key={task.id}
                            onClick={() => setSelectedId(task.id)}
                            className={`cursor-pointer transition-colors ${
                              isSelected ? "bg-wash/60" : "hover:bg-mist/60"
                            }`}
                          >
                            <td className="px-4 py-3.5">
                              <button
                                type="button"
                                onClick={() => setSelectedId(task.id)}
                                className={`text-left font-medium ${
                                  isSelected ? "text-juniper-deep" : "text-ink"
                                }`}
                              >
                                {task.title}
                              </button>
                            </td>
                            <td className="px-3 py-3.5">
                              <CategoryChip category={task.category} />
                            </td>
                            <td className="px-3 py-3.5">
                              <PriorityBadge priority={task.priority} />
                            </td>
                            <td className="px-3 py-3.5">
                              <FlexibilityLabel
                                flexibility={task.flexibility}
                              />
                            </td>
                            <td className="px-3 py-3.5 font-mono text-xs text-ink tabular-nums">
                              {formatDuration(task.estimatedDurationMinutes)}
                            </td>
                            <td className="px-4 py-3.5">
                              <UsageBadge usageType={task.usageType} />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <ul className="divide-y divide-quiet md:hidden">
                  {tasks.map((task) => {
                    const isSelected = task.id === effectiveSelectedId;
                    return (
                      <li key={task.id}>
                        <button
                          type="button"
                          onClick={() => setSelectedId(task.id)}
                          className={`w-full p-4 text-left transition-colors ${
                            isSelected ? "bg-wash/60" : "bg-paper"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-medium text-ink">{task.title}</p>
                            <span className="shrink-0 font-mono text-xs text-sage tabular-nums">
                              {formatDuration(task.estimatedDurationMinutes)}
                            </span>
                          </div>
                          <div className="mt-2.5 flex flex-wrap items-center gap-2">
                            <CategoryChip category={task.category} />
                            <PriorityBadge priority={task.priority} />
                            <FlexibilityLabel flexibility={task.flexibility} />
                            <UsageBadge usageType={task.usageType} />
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </section>
        </div>

        <aside className="xl:col-span-4">
          <div className="rounded-2xl border border-quiet bg-paper p-5">
            <div className="flex items-center justify-between gap-2 border-b border-quiet pb-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-sage">
                Detail aktivitas
              </p>
              {selectedDetail && (
                <Link
                  to={`/activities/${selectedDetail.id}/edit`}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-quiet px-3 text-xs font-medium text-ink hover:bg-soft-slate"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  Edit
                </Link>
              )}
            </div>

            {actionError && (
              <p className="mt-4 rounded-xl border border-danger/30 bg-danger-wash px-3 py-2 text-xs text-danger">
                {actionError}
              </p>
            )}

            {!effectiveSelectedId ? (
              <p className="py-8 text-center text-sm text-sage">
                Pilih satu aktivitas untuk melihat definisi, jadwal mendatang,
                dan riwayat aktual.
              </p>
            ) : detailQuery.isLoading ? (
              <div className="mt-4 space-y-3">
                <div className="h-24 animate-pulse rounded-xl bg-soft-slate" />
                <div className="h-20 animate-pulse rounded-xl bg-soft-slate" />
              </div>
            ) : detailQuery.isError || !selectedDetail ? (
              <p className="py-6 text-sm text-danger">
                Detail aktivitas gagal dimuat.
              </p>
            ) : (
              <div className="mt-5 space-y-6">
                <section>
                  <h2 className="text-sm font-semibold text-ink">
                    Definisi Aktivitas
                  </h2>
                  <div className="mt-3 space-y-4 rounded-xl bg-mist/70 p-4">
                    <div>
                      <p className="text-xs text-sage">Nama</p>
                      <p className="mt-0.5 text-base font-semibold text-ink">
                        {selectedDetail.title}
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <p className="text-xs text-sage">Kategori</p>
                        <div className="mt-1">
                          <CategoryChip category={selectedDetail.category} />
                        </div>
                      </div>
                      <div>
                        <p className="text-xs text-sage">Prioritas</p>
                        <div className="mt-1">
                          <PriorityBadge priority={selectedDetail.priority} />
                        </div>
                      </div>
                      <div>
                        <p className="text-xs text-sage">Fleksibilitas</p>
                        <div className="mt-1">
                          <FlexibilityLabel
                            flexibility={selectedDetail.flexibility}
                          />
                        </div>
                      </div>
                      <div>
                        <p className="text-xs text-sage">Estimasi durasi</p>
                        <p className="mt-1 font-mono text-sm text-ink tabular-nums">
                          {formatDuration(
                            selectedDetail.estimatedDurationMinutes,
                          )}
                        </p>
                      </div>
                    </div>
                    {selectedDetail.deadline && (
                      <div>
                        <p className="text-xs text-sage">Tenggat</p>
                        <p className="mt-0.5 font-mono text-sm text-ink tabular-nums">
                          {formatDateId(selectedDetail.deadline)}
                        </p>
                      </div>
                    )}
                    {selectedDetail.notes && (
                      <div>
                        <p className="text-xs text-sage">Catatan</p>
                        <p className="mt-0.5 text-sm leading-relaxed text-ink">
                          {selectedDetail.notes}
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <Link
                      to={`/templates?taskId=${selectedDetail.id}`}
                      className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-quiet bg-paper px-3 text-xs font-medium text-ink hover:bg-soft-slate"
                    >
                      <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                      Atur berulang
                    </Link>
                    {selectedDetail.status === "active" ? (
                      <button
                        type="button"
                        disabled={archiveMutation.isPending}
                        onClick={() =>
                          archiveMutation.mutate(selectedDetail.id)
                        }
                        className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-quiet bg-paper px-3 text-xs font-medium text-sage hover:bg-soft-slate hover:text-ink disabled:opacity-60"
                      >
                        <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                        Arsipkan
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={restoreMutation.isPending}
                        onClick={() =>
                          restoreMutation.mutate(selectedDetail.id)
                        }
                        className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-juniper/30 bg-wash px-3 text-xs font-medium text-juniper hover:bg-wash/80 disabled:opacity-60"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        Pulihkan
                      </button>
                    )}
                  </div>
                </section>

                <section>
                  <h2 className="text-sm font-semibold text-ink">
                    Jadwal Mendatang
                  </h2>
                  {selectedDetail.upcomingOccurrences.length === 0 ? (
                    <div className="mt-3 rounded-xl border border-quiet p-4 text-sm text-sage">
                      <p>
                        Belum dijadwalkan — tambahkan jadwal satu kali atau
                        template berulang.
                      </p>
                    </div>
                  ) : (
                    <ul className="mt-3 divide-y divide-quiet rounded-xl border border-quiet">
                      {selectedDetail.upcomingOccurrences
                        .slice(0, 5)
                        .map((occ) => (
                          <li
                            key={occ.id}
                            className="flex items-center justify-between gap-2 px-3.5 py-2.5"
                          >
                            <div>
                              <p className="font-mono text-xs font-medium text-ink tabular-nums">
                                {formatDateId(occ.scheduleDate)}
                              </p>
                              <p className="font-mono text-xs text-sage tabular-nums">
                                {formatTimeRangeFromIso(
                                  occ.plannedStartAt,
                                  occ.plannedEndAt,
                                  occ.timezone,
                                )}
                              </p>
                            </div>
                            <OccurrenceStatusBadge status={occ.status} />
                          </li>
                        ))}
                    </ul>
                  )}
                </section>

                <section>
                  <h2 className="text-sm font-semibold text-ink">
                    Riwayat Aktual
                  </h2>
                  {selectedDetail.activityLogs.length === 0 &&
                  selectedDetail.pastOccurrences.length === 0 ? (
                    <p className="mt-3 rounded-xl border border-quiet p-4 text-sm text-sage">
                      Belum ada riwayat pelaksanaan untuk aktivitas ini.
                    </p>
                  ) : selectedDetail.activityLogs.length > 0 ? (
                    <ul className="mt-3 divide-y divide-quiet rounded-xl border border-quiet">
                      {selectedDetail.activityLogs.slice(0, 5).map((log) => (
                        <li
                          key={log.id}
                          className="flex items-center justify-between gap-2 px-3.5 py-2.5"
                        >
                          <div>
                            <p className="font-mono text-xs font-medium text-ink tabular-nums">
                              {formatDateId(log.occurrenceScheduleDate)}
                            </p>
                            {log.notes && (
                              <p className="text-xs text-sage">{log.notes}</p>
                            )}
                          </div>
                          <span className="rounded-md border border-quiet bg-soft-slate px-2 py-0.5 text-xs text-ink">
                            {ACTIVITY_EVENT_LABELS[log.event] ?? log.event}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <ul className="mt-3 divide-y divide-quiet rounded-xl border border-quiet">
                      {selectedDetail.pastOccurrences.slice(0, 5).map((occ) => (
                        <li
                          key={occ.id}
                          className="flex items-center justify-between gap-2 px-3.5 py-2.5"
                        >
                          <div>
                            <p className="font-mono text-xs font-medium text-ink tabular-nums">
                              {formatDateId(occ.scheduleDate)}
                            </p>
                            <p className="font-mono text-xs text-sage tabular-nums">
                              {formatTimeRangeFromIso(
                                occ.plannedStartAt,
                                occ.plannedEndAt,
                                occ.timezone,
                              )}{" "}
                              · {formatDuration(occ.durationMinutes)}
                            </p>
                          </div>
                          <OccurrenceStatusBadge status={occ.status} />
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
