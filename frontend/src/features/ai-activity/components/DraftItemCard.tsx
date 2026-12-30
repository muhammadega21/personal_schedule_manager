import { useState } from "react";
import {
  AlertTriangle,
  Check,
  Pencil,
  Repeat,
  Trash2,
  X
} from "lucide-react";
import {
  CategoryChip,
  FlexibilityLabel,
  PriorityBadge
} from "../../activities/components/ActivityBadges";
import type { Category } from "../../activities/types";
import {
  ISO_WEEKDAYS,
  PRIORITY_OPTIONS,
  addMinutesToTime,
  formatDateId,
  formatDuration,
  formatFullDateId,
  formatTimeDot,
  formatWeekdaysSummary,
  type ScheduleFlexibility,
  type TaskPriority
} from "../../../lib/formatters";
import type { AIDraftItem } from "../types";

export function DraftItemCard({
  item,
  categories,
  disabled,
  onSave,
  onDelete,
  onSaveWithoutSchedule,
  onRequestReschedule
}: {
  item: AIDraftItem;
  categories: Category[];
  disabled: boolean;
  onSave: (itemId: string, patch: Record<string, unknown>) => Promise<void>;
  onDelete: (itemId: string) => void;
  onSaveWithoutSchedule: (itemId: string) => void;
  onRequestReschedule: (item: AIDraftItem) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(item.title);
  const [activityDate, setActivityDate] = useState(item.activityDate ?? "");
  const [startTime, setStartTime] = useState(item.startTime ?? "");
  const [endTime, setEndTime] = useState(item.endTime ?? "");
  const [durationStr, setDurationStr] = useState(
    item.durationMinutes ? String(item.durationMinutes) : ""
  );
  const [categoryName, setCategoryName] = useState(item.categoryName ?? "");
  const [priority, setPriority] = useState<TaskPriority>(item.priority);
  const [flexibility, setFlexibility] = useState<ScheduleFlexibility>(item.flexibility);
  const [notes, setNotes] = useState(item.notes ?? "");
  const [isoWeekdays, setIsoWeekdays] = useState<number[]>(
    item.recurrenceRule?.iso_weekdays ?? []
  );
  const [editError, setEditError] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  function startEditing() {
    setTitle(item.title);
    setActivityDate(item.activityDate ?? "");
    setStartTime(item.startTime ?? "");
    setEndTime(item.endTime ?? "");
    setDurationStr(item.durationMinutes ? String(item.durationMinutes) : "");
    setCategoryName(item.categoryName ?? "");
    setPriority(item.priority);
    setFlexibility(item.flexibility);
    setNotes(item.notes ?? "");
    setIsoWeekdays(item.recurrenceRule?.iso_weekdays ?? []);
    setEditError("");
    setEditing(true);
  }

  async function handleSaveEdit() {
    setEditError("");
    if (!title.trim()) {
      setEditError("Nama aktivitas wajib diisi.");
      return;
    }
    const durationNum = durationStr.trim() ? Number(durationStr) : null;
    if (durationNum !== null && (!Number.isInteger(durationNum) || durationNum < 1 || durationNum > 1440)) {
      setEditError("Durasi harus antara 1 sampai 1440 menit.");
      return;
    }
    if (startTime && endTime && endTime <= startTime) {
      setEditError("Waktu selesai harus setelah waktu mulai.");
      return;
    }

    const patch: Record<string, unknown> = {
      title: title.trim(),
      activityDate: activityDate || null,
      startTime: startTime || null,
      endTime: endTime || null,
      durationMinutes: durationNum,
      categoryName: categoryName || null,
      priority,
      flexibility,
      notes: notes.trim() || null,
      scheduleRequested: Boolean(startTime && endTime)
    };

    if (item.recurrenceRule && isoWeekdays.length > 0) {
      patch.recurrenceRule = {
        ...item.recurrenceRule,
        iso_weekdays: isoWeekdays
      };
    }

    setSavingEdit(true);
    try {
      await onSave(item.id, patch);
      setEditing(false);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "Gagal menyimpan perubahan item.");
    } finally {
      setSavingEdit(false);
    }
  }

  const hasConflict = item.conflicts.length > 0;
  const isUnscheduled = !item.startTime || !item.endTime;
  const matchedCat = item.categoryName
    ? categories.find((c) => c.name.toLowerCase() === item.categoryName?.toLowerCase()) ?? {
        name: item.categoryName,
        color: "#68746F"
      }
    : null;

  return (
    <article
      className={`rounded-2xl border bg-paper p-4 sm:p-5 ${
        hasConflict ? "border-danger/40" : "border-quiet"
      }`}
    >
      {editing ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-quiet pb-3">
            <h3 className="text-sm font-semibold text-ink">Edit item draft</h3>
            <button
              type="button"
              aria-label="Tutup edit item"
              onClick={() => setEditing(false)}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-sage hover:bg-soft-slate"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="text-xs font-medium text-ink sm:col-span-2">
              Nama aktivitas
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-quiet bg-paper px-3 text-sm font-normal text-ink"
              />
            </label>

            <label className="text-xs font-medium text-ink">
              Tanggal
              <input
                type="date"
                value={activityDate}
                onChange={(e) => setActivityDate(e.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-quiet bg-paper px-3 font-mono text-xs tabular-nums"
              />
            </label>

            <label className="text-xs font-medium text-ink">
              Durasi (menit)
              <input
                type="number"
                min={1}
                max={1440}
                value={durationStr}
                onChange={(e) => {
                  const val = e.target.value;
                  setDurationStr(val);
                  const mins = Number(val);
                  if (startTime && Number.isInteger(mins) && mins >= 1 && mins <= 1440) {
                    setEndTime(addMinutesToTime(startTime, mins));
                  }
                }}
                className="mt-1 h-11 w-full rounded-xl border border-quiet bg-paper px-3 font-mono text-xs tabular-nums"
              />
            </label>

            <label className="text-xs font-medium text-ink">
              Waktu mulai (24j)
              <input
                type="time"
                value={startTime}
                onChange={(e) => {
                  const val = e.target.value;
                  setStartTime(val);
                  const mins = Number(durationStr);
                  if (val && Number.isInteger(mins) && mins >= 1 && mins <= 1440) {
                    setEndTime(addMinutesToTime(val, mins));
                  }
                }}
                className="mt-1 h-11 w-full rounded-xl border border-quiet bg-paper px-3 font-mono text-xs tabular-nums"
              />
            </label>

            <label className="text-xs font-medium text-ink">
              Waktu selesai (24j)
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-quiet bg-paper px-3 font-mono text-xs tabular-nums"
              />
            </label>

            <label className="text-xs font-medium text-ink">
              Kategori
              <select
                value={categoryName}
                onChange={(e) => setCategoryName(e.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-quiet bg-paper px-3 text-sm font-normal text-ink"
              >
                <option value="">Tanpa kategori</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.name}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-xs font-medium text-ink">
              Prioritas
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="mt-1 h-11 w-full rounded-xl border border-quiet bg-paper px-3 text-sm font-normal text-ink"
              >
                {PRIORITY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <div className="text-xs font-medium text-ink sm:col-span-2">
              <span>Fleksibilitas</span>
              <div className="mt-1 grid grid-cols-2 gap-2">
                {(["fixed", "flexible"] as const).map((flex) => (
                  <button
                    key={flex}
                    type="button"
                    onClick={() => setFlexibility(flex)}
                    className={`min-h-11 rounded-xl border text-sm font-medium ${
                      flexibility === flex
                        ? "border-juniper bg-wash text-juniper-deep"
                        : "border-quiet bg-paper text-sage"
                    }`}
                  >
                    {flex === "fixed" ? "Tetap" : "Fleksibel"}
                  </button>
                ))}
              </div>
            </div>

            {item.recurrenceRule && (
              <div className="text-xs font-medium text-ink sm:col-span-2">
                <span>Hari berulang</span>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {ISO_WEEKDAYS.map((day) => {
                    const active = isoWeekdays.includes(day.value);
                    return (
                      <button
                        key={day.value}
                        type="button"
                        onClick={() =>
                          setIsoWeekdays((prev) =>
                            prev.includes(day.value)
                              ? prev.filter((d) => d !== day.value)
                              : [...prev, day.value].sort((a, b) => a - b)
                          )
                        }
                        className={`min-h-10 rounded-lg border px-2.5 text-xs ${
                          active
                            ? "border-juniper bg-wash font-medium text-juniper-deep"
                            : "border-quiet bg-paper text-sage"
                        }`}
                      >
                        {day.short}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <label className="text-xs font-medium text-ink sm:col-span-2">
              Catatan (opsional)
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="mt-1 w-full rounded-xl border border-quiet bg-paper p-3 text-sm font-normal text-ink"
              />
            </label>
          </div>

          {editError && <p className="text-xs text-danger">{editError}</p>}

          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="inline-flex min-h-11 items-center rounded-xl border border-quiet bg-paper px-4 text-sm font-medium text-ink hover:bg-soft-slate"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={savingEdit}
              onClick={() => void handleSaveEdit()}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-juniper px-4 text-sm font-semibold text-white hover:bg-juniper-deep disabled:opacity-60"
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              {savingEdit ? "Menyimpan..." : "Simpan draft"}
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-semibold text-ink">{item.title}</h3>
                <CategoryChip category={matchedCat} />
                <PriorityBadge priority={item.priority} />
                <FlexibilityLabel flexibility={item.flexibility} />
              </div>

              <dl className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <dt className="text-[11px] font-medium text-sage">Tanggal</dt>
                  <dd className="mt-0.5 text-sm font-medium text-ink">
                    {item.activityDate
                      ? formatFullDateId(item.activityDate)
                      : "Tanggal belum ditentukan"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-medium text-sage">Waktu</dt>
                  <dd className="mt-0.5">
                    {isUnscheduled ? (
                      <span className="inline-flex rounded-md border border-quiet bg-soft-slate px-2 py-0.5 text-xs font-medium text-sage">
                        Belum dijadwalkan
                      </span>
                    ) : (
                      <span className="font-mono text-sm font-medium text-ink tabular-nums">
                        {formatTimeDot(item.startTime!)}–{formatTimeDot(item.endTime!)}
                      </span>
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-medium text-sage">Durasi</dt>
                  <dd className="mt-0.5 font-mono text-sm font-medium text-ink tabular-nums">
                    {formatDuration(item.durationMinutes)}
                  </dd>
                </div>
              </dl>

              {item.recurrenceRule && (
                <p className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-juniper/25 bg-wash px-2.5 py-1 text-xs font-medium text-juniper">
                  <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
                  Berulang: {formatWeekdaysSummary(item.recurrenceRule.iso_weekdays)} mulai{" "}
                  {formatDateId(item.recurrenceRule.starts_on)}
                  {item.recurrenceRule.ends_on
                    ? ` s.d. ${formatDateId(item.recurrenceRule.ends_on)}`
                    : ""}
                </p>
              )}

              {item.notes && <p className="mt-2.5 text-xs text-sage">{item.notes}</p>}
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                disabled={disabled}
                onClick={startEditing}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-quiet bg-paper px-3.5 text-xs font-medium text-ink hover:bg-soft-slate disabled:opacity-60"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                Edit
              </button>
              <button
                type="button"
                disabled={disabled}
                onClick={() => onDelete(item.id)}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-quiet bg-paper px-3.5 text-xs font-medium text-sage hover:bg-danger-wash hover:text-danger disabled:opacity-60"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Hapus
              </button>
            </div>
          </div>

          {!hasConflict && item.validationMessages.length > 0 && (
            <ul className="space-y-1 rounded-xl border border-warning/30 bg-warning-wash px-3.5 py-2.5 text-xs text-warning">
              {item.validationMessages.map((msg, idx) => (
                <li key={idx}>{msg}</li>
              ))}
            </ul>
          )}

          {hasConflict && (
            <div className="rounded-xl border border-danger/30 bg-danger-wash p-4">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-ink">Benturan jadwal</p>
                  <ul className="mt-1 space-y-1 text-xs text-ink">
                    {item.conflicts.map((conflict) => (
                      <li key={conflict.occurrenceId}>
                        Bertabrakan dengan <strong>{conflict.title}</strong> pada{" "}
                        <span className="font-mono tabular-nums">
                          {formatDateId(conflict.scheduleDate)} ·{" "}
                          {formatTimeDot(conflict.startTime)}–{formatTimeDot(conflict.endTime)}
                        </span>
                        .
                      </li>
                    ))}
                  </ul>
                  <p className="mt-1.5 text-xs text-sage">
                    Jadwal lama tidak akan dipindahkan secara otomatis. Pilih tindakan aman sebelum
                    menyimpan.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={startEditing}
                      className="inline-flex min-h-11 items-center rounded-xl border border-quiet bg-paper px-3.5 text-xs font-medium text-ink hover:bg-soft-slate disabled:opacity-60"
                    >
                      Ubah waktu
                    </button>
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => onSaveWithoutSchedule(item.id)}
                      className="inline-flex min-h-11 items-center rounded-xl border border-quiet bg-paper px-3.5 text-xs font-medium text-ink hover:bg-soft-slate disabled:opacity-60"
                    >
                      Simpan tanpa jadwal
                    </button>
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => onRequestReschedule(item)}
                      className="inline-flex min-h-11 items-center rounded-xl border border-quiet bg-paper px-3.5 text-xs font-medium text-ink hover:bg-soft-slate disabled:opacity-60"
                    >
                      Minta rekomendasi penyesuaian
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </article>
  );
}
