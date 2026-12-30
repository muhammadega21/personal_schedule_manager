export function addDaysDateStr(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d!));
  dt.setUTCDate(dt.getUTCDate() + days);
  return `${String(dt.getUTCFullYear()).padStart(4, "0")}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

export function getMondayDateStr(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d!));
  const jsDay = dt.getUTCDay();
  const isoDay = jsDay === 0 ? 7 : jsDay;
  return addDaysDateStr(dateStr, -(isoDay - 1));
}

export function timeStrToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h! * 60 + m!;
}

export function getCurrentMinutesInTimeZone(timeZone: string): number {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  });
  const parts = formatter.formatToParts(new Date());
  const h = Number(parts.find((p) => p.type === "hour")?.value ?? 0);
  const m = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  return h * 60 + m;
}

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

export function formatDayHeaderShort(dateStr: string): { dayNumber: string; monthShort: string } {
  const [, m, d] = dateStr.split("-").map(Number);
  return {
    dayNumber: String(d!).padStart(2, "0"),
    monthShort: MONTHS_SHORT_ID[m! - 1] ?? ""
  };
}

export function formatWeekRangeLabel(weekStart: string, weekEnd: string): string {
  const [sy, sm, sd] = weekStart.split("-").map(Number);
  const [ey, em, ed] = weekEnd.split("-").map(Number);
  const startLabel = `${String(sd!).padStart(2, "0")} ${MONTHS_SHORT_ID[sm! - 1] ?? ""}`;
  const endLabel = `${String(ed!).padStart(2, "0")} ${MONTHS_SHORT_ID[em! - 1] ?? ""} ${ey}`;
  if (sy !== ey) {
    return `${startLabel} ${sy} – ${endLabel}`;
  }
  return `${startLabel} – ${endLabel}`;
}

