export type TaskPriority = "critical" | "important" | "normal" | "optional";
export type ScheduleFlexibility = "fixed" | "flexible";
export type TaskStatus = "active" | "archived";
export type TemplateStatus = "active" | "paused" | "archived";
export type OccurrenceStatus =
  | "scheduled"
  | "in_progress"
  | "completed"
  | "postponed"
  | "skipped";
export type TaskUsageType = "recurring" | "one_time" | "unscheduled";

export const PRIORITY_OPTIONS: Array<{ value: TaskPriority; label: string }> = [
  { value: "critical", label: "Critical" },
  { value: "important", label: "Important" },
  { value: "normal", label: "Normal" },
  { value: "optional", label: "Optional" }
];

export const PRIORITY_LABELS: Record<TaskPriority, string> = {
  critical: "Critical",
  important: "Important",
  normal: "Normal",
  optional: "Optional"
};

export const FLEXIBILITY_LABELS: Record<ScheduleFlexibility, string> = {
  fixed: "Tetap",
  flexible: "Fleksibel"
};

export const USAGE_LABELS: Record<TaskUsageType, string> = {
  recurring: "Berulang",
  one_time: "Satu kali",
  unscheduled: "Belum dijadwalkan"
};

export const TEMPLATE_STATUS_LABELS: Record<TemplateStatus, string> = {
  active: "Aktif",
  paused: "Dijeda",
  archived: "Arsip"
};

export const OCCURRENCE_STATUS_LABELS: Record<OccurrenceStatus, string> = {
  scheduled: "Terjadwal",
  in_progress: "Berlangsung",
  completed: "Selesai",
  postponed: "Ditunda",
  skipped: "Dilewati"
};

export const ACTIVITY_EVENT_LABELS: Record<string, string> = {
  started: "Dimulai",
  completed: "Selesai",
  postponed: "Ditunda",
  skipped: "Dilewati",
  resumed: "Dilanjutkan"
};

export const ISO_WEEKDAYS: Array<{ value: number; label: string; short: string }> = [
  { value: 1, label: "Senin", short: "Sen" },
  { value: 2, label: "Selasa", short: "Sel" },
  { value: 3, label: "Rabu", short: "Rab" },
  { value: 4, label: "Kamis", short: "Kam" },
  { value: 5, label: "Jumat", short: "Jum" },
  { value: 6, label: "Sabtu", short: "Sab" },
  { value: 7, label: "Minggu", short: "Min" }
];

const MONTHS_SHORT_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des"
];

const WEEKDAYS_FULL_ID = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

export function formatDuration(minutes: number | null | undefined): string {
  if (!minutes || minutes <= 0) return "—";
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours > 0 && rest > 0) return `${hours} jam ${rest} menit`;
  if (hours > 0) return `${hours} jam`;
  return `${rest} menit`;
}

export function formatTimeDot(hhmm: string): string {
  return hhmm.replace(":", ".");
}

export function formatTimeRangeFromIso(
  startIso: string,
  endIso: string,
  timeZone = "Asia/Jakarta"
): string {
  const formatter = new Intl.DateTimeFormat("id-ID", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  });
  return `${formatter.format(new Date(startIso))}–${formatter.format(new Date(endIso))}`;
}

export function formatDateId(dateStr: string | null | undefined): string {
  if (!dateStr) return "—";
  const parts = dateStr.split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return dateStr;
  const [year, month, day] = parts;
  return `${String(day!).padStart(2, "0")} ${MONTHS_SHORT_ID[month! - 1] ?? ""} ${year}`;
}

export function formatFullDateId(dateStr: string): string {
  const parts = dateStr.split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return dateStr;
  const [year, month, day] = parts;
  const dt = new Date(Date.UTC(year!, month! - 1, day!));
  const weekday = WEEKDAYS_FULL_ID[dt.getUTCDay()] ?? "";
  return `${weekday}, ${String(day!).padStart(2, "0")} ${MONTHS_SHORT_ID[month! - 1] ?? ""} ${year}`;
}

export function formatDateSlashId(dateStr: string | null | undefined): string {
  if (!dateStr) return "—";
  const parts = dateStr.split("-");
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatWeekdaysSummary(isoWeekdays: number[]): string {
  if (isoWeekdays.length === 0) return "—";
  const sorted = [...isoWeekdays].sort((a, b) => a - b);
  if (sorted.length === 7) return "Setiap hari";
  if (
    sorted.length === 5 &&
    sorted.every((value, index) => value === index + 1)
  ) {
    return "Senin–Jumat";
  }
  return sorted
    .map((day) => ISO_WEEKDAYS.find((item) => item.value === day)?.label ?? "")
    .filter(Boolean)
    .join("/");
}

export function formatTimezoneLabel(timeZone: string): string {
  if (timeZone === "Asia/Jakarta") return "Asia/Jakarta (WIB)";
  if (timeZone === "Asia/Makassar") return "Asia/Makassar (WITA)";
  if (timeZone === "Asia/Jayapura") return "Asia/Jayapura (WIT)";
  return timeZone;
}

export function getTodayDateString(timeZone = "Asia/Jakarta"): string {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  });
  const parts = formatter.formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}

export function addMinutesToTime(hhmm: string, minutesToAdd: number): string {
  const [hStr, mStr] = hhmm.split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const total = Math.min(23 * 60 + 59, Math.max(0, h * 60 + m + minutesToAdd));
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

export function computeMinutesBetweenTimes(startTime: string, endTime: string): number {
  const [sh, sm] = startTime.split(":").map(Number);
  const [eh, em] = endTime.split(":").map(Number);
  if ([sh, sm, eh, em].some((n) => Number.isNaN(n))) return 0;
  return eh! * 60 + em! - (sh! * 60 + sm!);
}

export function previewUpcomingDates(
  startsOn: string,
  endsOn: string | null,
  isoWeekdays: number[],
  timeZone = "Asia/Jakarta",
  limit = 5
): string[] {
  if (!startsOn || isoWeekdays.length === 0) return [];
  const weekdaySet = new Set(isoWeekdays);
  const today = getTodayDateString(timeZone);
  const start = startsOn >= today ? startsOn : today;

  const [sy, sm, sd] = start.split("-").map(Number);
  if ([sy, sm, sd].some((n) => Number.isNaN(n))) return [];

  const cursor = new Date(Date.UTC(sy!, sm! - 1, sd!));
  const results: string[] = [];

  for (let i = 0; i < 60 && results.length < limit; i += 1) {
    const y = String(cursor.getUTCFullYear()).padStart(4, "0");
    const m = String(cursor.getUTCMonth() + 1).padStart(2, "0");
    const d = String(cursor.getUTCDate()).padStart(2, "0");
    const dateStr = `${y}-${m}-${d}`;

    if (endsOn && dateStr > endsOn) break;

    const jsDay = cursor.getUTCDay();
    const isoDay = jsDay === 0 ? 7 : jsDay;
    if (weekdaySet.has(isoDay)) {
      results.push(dateStr);
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  return results;
}

