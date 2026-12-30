export const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;
export const TIME_ONLY_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

const supportedTimeZones = new Set(Intl.supportedValuesOf("timeZone"));

export function isValidTimeZone(value: string): boolean {
  return supportedTimeZones.has(value);
}

export function isValidDateOnly(value: string): boolean {
  if (!DATE_ONLY_REGEX.test(value)) {
    return false;
  }
  const [yearStr, monthStr, dayStr] = value.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

export function parseDateOnly(dateStr: string): Date {
  if (!isValidDateOnly(dateStr)) {
    throw new Error(`Invalid date string: ${dateStr}`);
  }
  return new Date(`${dateStr}T00:00:00.000Z`);
}

export function formatDateOnly(date: Date): string {
  const year = String(date.getUTCFullYear()).padStart(4, "0");
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function parseTimeOnly(timeStr: string): Date {
  if (!TIME_ONLY_REGEX.test(timeStr)) {
    throw new Error(`Invalid time string: ${timeStr}`);
  }
  return new Date(`1970-01-01T${timeStr}:00.000Z`);
}

export function formatTimeOnly(date: Date): string {
  const hours = String(date.getUTCHours()).padStart(2, "0");
  const minutes = String(date.getUTCMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

export function timeToMinutes(timeStr: string): number {
  if (!TIME_ONLY_REGEX.test(timeStr)) {
    throw new Error(`Invalid time string: ${timeStr}`);
  }
  const [hoursStr, minutesStr] = timeStr.split(":");
  return Number(hoursStr) * 60 + Number(minutesStr);
}

export function minutesToTime(totalMinutes: number): string | null {
  if (!Number.isInteger(totalMinutes) || totalMinutes < 0 || totalMinutes >= 24 * 60) {
    return null;
  }
  const hours = String(Math.floor(totalMinutes / 60)).padStart(2, "0");
  const minutes = String(totalMinutes % 60).padStart(2, "0");
  return `${hours}:${minutes}`;
}

export function computeDurationMinutes(startTime: string, endTime: string): number {
  return timeToMinutes(endTime) - timeToMinutes(startTime);
}

export function computeEndTime(startTime: string, durationMinutes: number): string | null {
  if (!Number.isInteger(durationMinutes) || durationMinutes <= 0) {
    return null;
  }
  return minutesToTime(timeToMinutes(startTime) + durationMinutes);
}

/**
 * Returns ISO weekday: 1 = Monday (Senin) through 7 = Sunday (Minggu).
 */
export function getIsoWeekday(dateStr: string): number {
  const utcDate = parseDateOnly(dateStr);
  const day = utcDate.getUTCDay();
  return day === 0 ? 7 : day;
}

export function addDaysToDateOnly(dateStr: string, days: number): string {
  const utcDate = parseDateOnly(dateStr);
  utcDate.setUTCDate(utcDate.getUTCDate() + days);
  return formatDateOnly(utcDate);
}

export function compareDateOnly(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

export function getTodayInTimeZone(timeZone: string, now: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  });
  const parts = formatter.formatToParts(now);
  const year = parts.find((part) => part.type === "year")?.value ?? "1970";
  const month = parts.find((part) => part.type === "month")?.value ?? "01";
  const day = parts.find((part) => part.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

function getLocalWallClockParts(
  utcInstant: Date,
  timeZone: string
): { year: number; month: number; day: number; hour: number; minute: number; second: number } {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23"
  });
  const parts = formatter.formatToParts(utcInstant);
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour"),
    minute: get("minute"),
    second: get("second")
  };
}

/**
 * Converts a local calendar date (YYYY-MM-DD) and local time (HH:mm)
 * in the specified IANA timezone into an absolute UTC Date.
 */
export function localDateTimeToUtc(dateStr: string, timeStr: string, timeZone: string): Date {
  if (!isValidDateOnly(dateStr)) {
    throw new Error(`Invalid date string: ${dateStr}`);
  }
  if (!TIME_ONLY_REGEX.test(timeStr)) {
    throw new Error(`Invalid time string: ${timeStr}`);
  }
  if (!isValidTimeZone(timeZone)) {
    throw new Error(`Invalid IANA timezone: ${timeZone}`);
  }

  const [year, month, day] = dateStr.split("-").map(Number);
  const [hour, minute] = timeStr.split(":").map(Number);
  const targetAsUtcMs = Date.UTC(year!, month! - 1, day!, hour!, minute!, 0, 0);

  // Two-pass offset refinement handles DST transitions cleanly.
  let candidateMs = targetAsUtcMs;
  for (let i = 0; i < 2; i += 1) {
    const localParts = getLocalWallClockParts(new Date(candidateMs), timeZone);
    const localAsUtcMs = Date.UTC(
      localParts.year,
      localParts.month - 1,
      localParts.day,
      localParts.hour,
      localParts.minute,
      localParts.second,
      0
    );
    const diffMs = localAsUtcMs - candidateMs;
    candidateMs = targetAsUtcMs - diffMs;
  }

  return new Date(candidateMs);
}

