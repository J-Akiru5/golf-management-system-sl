/**
 * The public event list, as `public_events()`, `public_showcase_events()` and
 * `public_event_archive()` return it. Ported from the web's `toPublicEvent` and the guest-event
 * helpers in `src/lib/data/supabase/public-events.ts`, `src/lib/data/supabase/event-archive.ts`
 * and `src/lib/public/guest-home.ts`.
 *
 * A row without an id or a name is dropped: there is nothing to show. Nothing here reads a
 * contact field, a player row, an entry or a result.
 */

import { isIsoDay, isRecord, trimmedOrNull } from "../shared/guards";

export interface PublicEvent {
  tournamentId: string;
  name: string;
  /** Venue name for display, trimmed, or null when the payload has none. */
  venue: string | null;
  dates: string[];
  startFormat: string;
  firstTeeTime: string;
  cutOffDate: string;
  /** Confirmed entries only. */
  entered: number;
  /** True while the club still takes entries; absent on older payloads means open. */
  entriesOpen: boolean;
  /** True only when an organizer explicitly featured this event. */
  featured: boolean;
  /** True once the last playing day is behind us. */
  finished: boolean;
  /** True when the event archive payload reports stored rules of play. */
  hasRules: boolean;
}

export type EventPhase = "upcoming" | "live" | "completed";

const text = (value: unknown, fallback = ""): string =>
  typeof value === "string" ? value : fallback;

const flag = (value: unknown, fallback: boolean): boolean =>
  typeof value === "boolean" ? value : fallback;

const textList = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];

const count = (value: unknown): number => {
  if (typeof value === "number" && Number.isFinite(value)) return Math.max(0, Math.trunc(value));
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(0, Math.trunc(parsed)) : 0;
};

/** The last valid ISO day in a dates list, if any. */
function lastDay(dates: readonly string[]): string | undefined {
  return dates.filter((date) => isIsoDay(date)).at(-1);
}

/**
 * Turns one row of the payload into an event, or null if it has no id or name. `today` lets a
 * payload without the showcase `finished` flag derive it from the last valid date; without a date
 * or a day to compare it to, the event is not called finished.
 */
export function parsePublicEvent(raw: unknown, today?: string): PublicEvent | null {
  if (!isRecord(raw)) return null;
  const tournamentId = text(raw.tournamentId).trim();
  const name = text(raw.name).trim();
  if (!tournamentId || !name) return null;
  const dates = textList(raw.dates);
  const last = lastDay(dates);
  const derived = last !== undefined && today !== undefined ? last < today : false;
  return {
    tournamentId,
    name,
    venue: trimmedOrNull(raw.venue),
    dates,
    startFormat: text(raw.startFormat),
    firstTeeTime: text(raw.firstTeeTime),
    cutOffDate: text(raw.cutOffDate),
    entered: count(raw.entered),
    entriesOpen: flag(raw.entriesOpen, true),
    featured: raw.featured === true,
    finished: flag(raw.finished, derived),
    hasRules: raw.hasRules === true,
  };
}

/** Parses an RPC payload (`public_events`, `public_showcase_events`, `public_event_archive`). */
export function parsePublicEvents(value: unknown, today?: string): PublicEvent[] {
  if (!Array.isArray(value)) return [];
  const events: PublicEvent[] = [];
  for (const row of value) {
    const event = parsePublicEvent(row, today);
    if (event) events.push(event);
  }
  return events;
}

/**
 * The phase from the dates: upcoming before the first day, live through the last day, completed
 * after it. Null when there is no usable date or `today` is not an ISO day.
 */
export function datePhase(dates: readonly string[], today: string): EventPhase | null {
  if (!isIsoDay(today)) return null;
  const valid = dates.filter((date) => isIsoDay(date)).sort();
  const first = valid[0];
  const last = valid.at(-1);
  if (!first || !last) return null;
  if (today < first) return "upcoming";
  if (today > last) return "completed";
  return "live";
}

/**
 * The phase from the dates, or from the database's `finished` flag when dates are missing. This
 * mirrors the web's `archivePhase`: dates decide when they are there, and without dates the
 * finished flag is the only fact.
 */
export function eventPhase(
  event: Pick<PublicEvent, "dates" | "finished">,
  today: string,
): EventPhase {
  const phase = datePhase(event.dates, today);
  if (phase) return phase;
  return event.finished ? "completed" : "upcoming";
}

/**
 * The event a guest should land on: the one being played today, else the next one coming up, else
 * the most recently finished one. Ties go to the earliest upcoming or the latest finished.
 */
export function pickGuestEvent<T extends Pick<PublicEvent, "dates" | "finished">>(
  events: readonly T[],
  today: string,
): T | null {
  if (events.length === 0) return null;
  const live = events.find((event) => eventPhase(event, today) === "live");
  if (live) return live;

  const upcoming = events
    .filter((event) => eventPhase(event, today) === "upcoming")
    .sort((a, b) => (a.dates[0] ?? "9999-12-31").localeCompare(b.dates[0] ?? "9999-12-31"));
  if (upcoming[0]) return upcoming[0];

  const completed = events
    .filter((event) => eventPhase(event, today) === "completed")
    .sort((a, b) => (b.dates.at(-1) ?? "").localeCompare(a.dates.at(-1) ?? ""));
  return completed[0] ?? events[0] ?? null;
}
