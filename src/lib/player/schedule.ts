import { normalizeFeedbackTournamentId, normalizePagePath } from "@/lib/data/feedback";
import type { PublicPairingPlayer, PublicPairings, PublicPlayerProfile } from "@/lib/data/types";
import type { TranslationKey } from "@/lib/i18n/t";
import { sameName } from "@/lib/name-match";
import type { CalendarStart } from "./calendar";
import type { PortalEntry, PortalStart } from "./portal";
import { dayLabel as formatDayLabel, sessionOf, teeDays } from "./tee-time";

/**
 * The Schedule & Flights screen's pure logic.
 *
 * Everything here is derived from the player's own portal entry and the frozen published draw. It
 * never guesses a missing tee time, hole, partner or venue: missing data becomes an explicit state
 * the screen can name in the reader's language. No I/O, so the rules and empty states are covered
 * by unit tests without a database or browser.
 */

/* ---------------------------------------------------------------------------------------------- */
/* Tabs                                                                                            */
/* ---------------------------------------------------------------------------------------------- */

export const SCHEDULE_TAB_IDS = ["flight", "draw"] as const;
export type ScheduleTabId = (typeof SCHEDULE_TAB_IDS)[number];

export interface ScheduleTabDefinition {
  id: ScheduleTabId;
  labelKey: TranslationKey;
  testId: string;
}

export const SCHEDULE_TABS: readonly ScheduleTabDefinition[] = [
  { id: "flight", labelKey: "golfer.schedule.tabFlight", testId: "schedule-tab-flight" },
  { id: "draw", labelKey: "golfer.schedule.tabDraw", testId: "schedule-tab-draw" },
];

export function scheduleTabLabelKey(id: ScheduleTabId): TranslationKey {
  return id === "draw" ? "golfer.schedule.tabDraw" : "golfer.schedule.tabFlight";
}

export function scheduleTabDomId(id: ScheduleTabId, prefix = "schedule"): string {
  return `${prefix}-tab-${id}`;
}

export function schedulePanelDomId(id: ScheduleTabId, prefix = "schedule"): string {
  return `${prefix}-panel-${id}`;
}

/**
 * The tab a keyboard event moves to, wrapping at the ends. Returns null for any key that is not a
 * tab navigation key so the caller leaves it alone.
 */
export function nextScheduleTabId(current: ScheduleTabId, key: string): ScheduleTabId | null {
  if (key === "Home") return "flight";
  if (key === "End") return "draw";
  if (key === "ArrowRight" || key === "ArrowLeft") {
    return current === "flight" ? "draw" : "flight";
  }
  return null;
}

/* ---------------------------------------------------------------------------------------------- */
/* The player's own assignment                                                                     */
/* ---------------------------------------------------------------------------------------------- */

/** The allow-listed part of a portal entry the schedule screen reads. */
export interface ScheduleEntry {
  tournamentId: string;
  eventName: string;
  eventDate: string | null;
  dates: string[];
  startFormat: PortalEntry["startFormat"];
  firstTeeTime: string;
  category: string | null;
  tee: string | null;
  flight: string | null;
  playingHandicap: number | null;
  published: boolean;
  start: PortalStart | null;
  starts: PortalStart[];
}

/** Copies only the schedule fields, so a richer portal object cannot reach the client. */
export function toScheduleEntry(entry: PortalEntry): ScheduleEntry {
  return {
    tournamentId: entry.tournamentId,
    eventName: entry.eventName,
    eventDate: entry.eventDate,
    dates: [...entry.dates],
    startFormat: entry.startFormat,
    firstTeeTime: entry.firstTeeTime,
    category: entry.category,
    tee: entry.tee,
    flight: entry.flight,
    playingHandicap: entry.playingHandicap,
    published: entry.published,
    start: entry.start ? { ...entry.start } : null,
    starts: entry.starts.map((start) => ({ ...start })),
  };
}

/** One playing day's published start for the player, or an honest "not published yet" day. */
export interface ScheduleDay {
  dayNumber: number;
  /** ISO date, or an empty string when the event carries no date for this day. */
  date: string;
  /** "Thu, Nov 12", or empty when there is no readable date. */
  dateText: string;
  isToday: boolean;
  hasStart: boolean;
  /** "HH:MM", or null when no time has been published. */
  time: string | null;
  hole: number | null;
  wave: string | null;
  session: "AM" | "PM" | null;
}

/**
 * The player's playing days with their published starts.
 *
 * Days with a date come from the same helper the home hero uses, so the two screens never disagree
 * about which day has a start. A snapshot without dates keeps its starts but never invents a date.
 */
export function scheduleDays(entry: ScheduleEntry, today: string): ScheduleDay[] {
  const dated = teeDays(entry, today);
  if (dated.length > 0) {
    return dated.map((day) => {
      const start = entry.starts.find((item) => item.dayNumber === day.dayNumber);
      return {
        dayNumber: day.dayNumber,
        date: day.date,
        dateText: day.date ? formatDayLabel(day.date) : "",
        isToday: day.isToday,
        hasStart: day.hasStart,
        time: day.hasStart ? day.time : null,
        hole: day.hasStart ? day.hole : null,
        wave: day.hasStart ? (start?.wave ?? null) : null,
        session: day.hasStart && day.time ? day.session : null,
      };
    });
  }

  const starts = entry.starts.length > 0 ? entry.starts : entry.start ? [entry.start] : [];
  return starts.map((start) => {
    const hasStart = start.time !== null || start.hole !== null || start.wave !== null;
    return {
      dayNumber: start.dayNumber,
      date: "",
      dateText: "",
      isToday: false,
      hasStart,
      time: start.time,
      hole: start.hole,
      wave: start.wave,
      session: start.time
        ? sessionOf(start.time, Math.max(0, start.dayNumber - 1), Math.max(1, starts.length))
        : null,
    };
  });
}

/**
 * The day the screen opens on: today when today has a published start, otherwise the first day with
 * a start, otherwise today, otherwise the first day. Null only when the entry has no playing day.
 */
export function defaultScheduleDayNumber(
  days: readonly ScheduleDay[],
  today: string,
): number | null {
  const todayDay = days.find((day) => day.date !== "" && day.date === today);
  if (todayDay?.hasStart) return todayDay.dayNumber;
  const withStart = days.find((day) => day.hasStart);
  if (withStart) return withStart.dayNumber;
  if (todayDay) return todayDay.dayNumber;
  return days[0]?.dayNumber ?? null;
}

/** Which label names the starting place: a shotgun starts on a hole, a two-tee start on a tee. */
export function startPlaceLabelKey(startFormat: ScheduleEntry["startFormat"]): TranslationKey {
  return startFormat === "two_tee" ? "golfer.schedule.teeLabel" : "golfer.schedule.holeLabel";
}

export interface ScheduleGaps {
  teeTime: boolean;
  hole: boolean;
  flight: boolean;
  category: boolean;
  venue: boolean;
}

/**
 * Which parts of the assignment are missing. Each flag drives an explicit empty state instead of a
 * blank cell or a made-up value.
 */
export function scheduleGaps(
  entry: ScheduleEntry | null,
  day: Pick<ScheduleDay, "hasStart" | "time" | "hole"> | null,
  venue: string | null | undefined,
): ScheduleGaps {
  const start = entry && day?.hasStart ? day : null;
  return {
    teeTime: !(start && start.time),
    hole: !(start && start.hole !== null),
    flight: !entry?.flight?.trim(),
    category: !entry?.category?.trim(),
    venue: !venue?.trim(),
  };
}

/* ---------------------------------------------------------------------------------------------- */
/* Flight partners                                                                                 */
/* ---------------------------------------------------------------------------------------------- */

export interface SchedulePartner {
  id: string | null;
  name: string;
  photoPath: string | null;
  /** Never inferred: the public snapshot does not carry membership role yet. */
  role: "member" | "guest" | null;
  flight: string | null;
  /** The frozen index from the public player card, when the public programme carries one. */
  index: number | null;
}

export type PartnersState =
  | { status: "no-entry" }
  | { status: "no-start" }
  | { status: "no-draw" }
  | { status: "not-in-draw" }
  | { status: "alone"; groupNumber: number }
  | { status: "ready"; groupNumber: number; partners: SchedulePartner[] };

function clockKey(value: string): string {
  const match = /^(\d{1,2}):(\d{2})/.exec(value.trim());
  if (!match?.[1] || !match[2]) return value.trim();
  return `${match[1].padStart(2, "0")}:${match[2]}`;
}

/**
 * The other players in the player's published group, from the frozen draw.
 *
 * A group is matched on the player's published day, time and starting hole, and then on the
 * player's name (or id) inside it. A single candidate at the same start is accepted for old
 * snapshots that never carried ids; two ambiguous candidates with no name match return nothing
 * rather than showing a stranger's group. Public role is absent, so it stays null; the public
 * index and flight are attached only when the public programme already lists them.
 */
export function flightPartners({
  pairings,
  player,
  day,
  programmePlayers = null,
}: {
  pairings: PublicPairings | null | undefined;
  player: { id?: string | null; name: string } | null | undefined;
  day: Pick<ScheduleDay, "dayNumber" | "hasStart" | "time" | "hole"> | null | undefined;
  programmePlayers?: readonly PublicPlayerProfile[] | null;
}): PartnersState {
  if (!player) return { status: "no-entry" };
  if (!day || !day.hasStart || !day.time || day.hole === null) return { status: "no-start" };
  if (!pairings || pairings.groups.length === 0) return { status: "no-draw" };

  const wantedName = player.name;
  const wantedClock = clockKey(day.time);
  const candidates = pairings.groups.filter((group) => {
    const sameDay = typeof group.dayNumber !== "number" || group.dayNumber === day.dayNumber;
    return sameDay && group.startHole === day.hole && clockKey(group.time) === wantedClock;
  });

  const isSelf = (candidate: PublicPairingPlayer) =>
    (player.id != null && candidate.id === player.id) || sameName(candidate.name, wantedName);

  const own =
    candidates.find((group) => group.players.some(isSelf)) ??
    (candidates.length === 1 ? candidates[0] : undefined);
  if (!own) return { status: "not-in-draw" };

  const partners: SchedulePartner[] = own.players
    .filter((candidate) => !isSelf(candidate))
    .map((candidate) => {
      const profile = programmePlayers?.find(
        (item) =>
          (candidate.id !== null && item.id === candidate.id) ||
          sameName(item.name, candidate.name),
      );
      return {
        id: candidate.id,
        name: candidate.name,
        photoPath: candidate.photoPath,
        role: null,
        flight: profile?.flight ?? (own.flight.trim() || null),
        index: profile?.index ?? null,
      };
    });

  if (partners.length === 0) return { status: "alone", groupNumber: own.number };
  return { status: "ready", groupNumber: own.number, partners };
}

/** The honest message for a partners state, or null when the list itself is shown. */
export function partnerMessageKey(state: PartnersState): TranslationKey | null {
  switch (state.status) {
    case "ready":
      return state.partners.length > 0 ? null : "golfer.schedule.partnersNone";
    case "alone":
      return "golfer.schedule.partnersNone";
    case "no-entry":
      return "golfer.schedule.partnersNoEntry";
    case "no-start":
      return "golfer.schedule.partnersNoStart";
    case "no-draw":
      return "golfer.schedule.partnersNoDraw";
    case "not-in-draw":
      return "golfer.schedule.partnersNotInDraw";
  }
}

/* ---------------------------------------------------------------------------------------------- */
/* Actions                                                                                         */
/* ---------------------------------------------------------------------------------------------- */

export interface ScheduleCalendarInput {
  title: string;
  date: string | null;
  time: string | null;
  venue?: string | null;
  holeLabel?: string | null;
  flight?: string | null;
  category?: string | null;
}

/**
 * The calendar entry for one published start, or null when the date or time is missing. The venue
 * is the location when the event publishes one; otherwise the starting hole is the real place the
 * player has to be. Nothing is filled in from a guess.
 */
export function scheduleCalendarStart(input: ScheduleCalendarInput): CalendarStart | null {
  const title = input.title.trim();
  const date = input.date?.trim() ?? "";
  const time = input.time?.trim() ?? "";
  if (!title || !date || !time) return null;
  const venue = input.venue?.trim() || null;
  const hole = input.holeLabel?.trim() || null;
  const description = [hole, input.flight?.trim(), input.category?.trim()]
    .filter(Boolean)
    .join(" · ");
  return {
    title,
    date,
    time,
    location: venue ?? hole,
    description: description || null,
  };
}

/** A map search link for the venue, only when the event actually publishes an address. */
export function venueMapUrl(venue: string | null | undefined): string | null {
  const text = venue?.trim();
  if (!text) return null;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(text)}`;
}

/**
 * The existing Teeo/feedback path: the public feedback form, tagged with the page it was opened
 * from and the public event when the id is a real UUID. Falls back to plain `/feedback`.
 */
export function contactTournamentHref({
  from = "/my/schedule",
  tournamentId = null,
}: {
  from?: string | null;
  tournamentId?: string | null;
} = {}): string {
  const path = normalizePagePath(from);
  const event = normalizeFeedbackTournamentId(tournamentId);
  const params = new URLSearchParams();
  if (path) params.set("from", path);
  if (event) params.set("event", event);
  const query = params.toString();
  return query ? `/feedback?${query}` : "/feedback";
}
