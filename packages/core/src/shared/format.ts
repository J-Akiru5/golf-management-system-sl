/**
 * Pure display formatters shared by web and mobile. Ported from the web's
 * `src/lib/names`, `src/lib/format.ts`, `src/lib/public/highlights.ts` and
 * `src/lib/player/scorecard.ts` so both apps print names, times, dates and scores the same way.
 * No I/O and no clock of its own.
 */

import { clockOrNull, isIsoDay } from "./guards";

/**
 * A player name as the desk and the printed sheets show it: in capitals, like the name written on
 * a scorecard. The stored name keeps its original casing; this only changes the display value.
 */
export function displayName(raw: string): string {
  return raw
    .replace(/^\uFEFF/, "")
    .replace(/\s*,\s*/g, ", ")
    .replace(/\s+/g, " ")
    .replace(/^,\s*|,\s*$/g, "")
    .trim()
    .toUpperCase();
}

/** "07:00" or "07:00:00" -> "7:00 AM". Null when the value is not a readable clock time. */
export function fmtTime(hhmm: string | null | undefined): string | null {
  const clock = clockOrNull(hhmm);
  if (clock === null) return null;
  const [hourText, minute] = clock.split(":");
  if (hourText === undefined || minute === undefined) return null;
  const hour = Number(hourText);
  const suffix = hour >= 12 ? "PM" : "AM";
  return `${hour % 12 === 0 ? 12 : hour % 12}:${minute} ${suffix}`;
}

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

function dateParts(iso: string): { y: number; m: number; d: number } | null {
  if (!isIsoDay(iso)) return null;
  const [year, month, day] = iso.split("-").map(Number);
  if (year === undefined || month === undefined || day === undefined) return null;
  return { y: year, m: month, d: day };
}

/** "Nov 12, 2026", or null when the date is missing or not a real ISO day. */
export function formatIsoDate(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const parts = dateParts(iso);
  if (!parts) return null;
  const month = MONTHS[parts.m - 1];
  if (!month) return null;
  return `${month} ${parts.d}, ${parts.y}`;
}

/**
 * "Nov 12–15, 2026" for days in one month, "Nov 30 – Dec 2, 2026" across two, "Nov 12, 2026" for
 * one. Invalid dates are ignored; no usable date reads as "Dates to be confirmed".
 */
export function dateRange(dates: readonly string[]): string {
  const clean = dates
    .map(dateParts)
    .filter((parts): parts is NonNullable<typeof parts> => parts !== null);
  if (clean.length === 0) return "Dates to be confirmed";

  const first = clean[0];
  const last = clean.at(-1);
  if (!first || !last) return "Dates to be confirmed";
  const startMonth = MONTHS[first.m - 1];
  const endMonth = MONTHS[last.m - 1];
  if (!startMonth || !endMonth) return "Dates to be confirmed";

  if (clean.length === 1 || (first.y === last.y && first.m === last.m && first.d === last.d)) {
    return `${startMonth} ${first.d}, ${first.y}`;
  }
  if (first.y === last.y && first.m === last.m) {
    return `${startMonth} ${first.d}–${last.d}, ${first.y}`;
  }
  if (first.y === last.y) {
    return `${startMonth} ${first.d} – ${endMonth} ${last.d}, ${first.y}`;
  }
  return `${startMonth} ${first.d}, ${first.y} – ${endMonth} ${last.d}, ${last.y}`;
}

/** "E" for level par, "+4" over, "-2" under, "-" when there is nothing to show. */
export function formatToPar(value: number | null): string {
  if (value === null) return "-";
  if (value === 0) return "E";
  return value > 0 ? `+${value}` : String(value);
}

/**
 * Where the event is played. Every event is at the one club for now; this mirrors the web's
 * `VENUE_LABEL` in `src/lib/public/highlights.ts`.
 */
export const VENUE_LABEL = "Iloilo Golf and Country Club";

/**
 * Today's date in the club's time zone (Asia/Manila, UTC+8, no daylight saving) as YYYY-MM-DD.
 * Takes the instant as an argument so it is deterministic in tests.
 */
export function clubToday(now: Date = new Date()): string {
  const manila = new Date(now.getTime() + 8 * 60 * 60 * 1000);
  const year = manila.getUTCFullYear();
  const month = String(manila.getUTCMonth() + 1).padStart(2, "0");
  const day = String(manila.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
