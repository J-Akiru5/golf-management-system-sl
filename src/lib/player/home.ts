import { displayName, fmtTime } from "@/lib/format";
import type { Translate, TranslationKey } from "@/lib/i18n/t";
import { dateRange } from "@/lib/public/highlights";
import { nextUp } from "./dashboard";
import type { PortalEntry, PortalState } from "./portal";
import { entryDates } from "./tee-time";

/**
 * The golfer Home (My Tournament) view model.
 *
 * Pure functions only: the page reads the portal and the published pairings, then these helpers
 * decide what is shown and, just as important, what is left as an honest empty state. A missing
 * tee time, hole, flight, class or partner is never filled in from another entry or a guess.
 */

export type GreetingPeriod = "morning" | "afternoon" | "evening";

/** The hour (0-23) in the club's time zone. Manila is UTC+8 with no daylight saving. */
export function manilaHour(now: Date = new Date()): number {
  const text = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Manila",
    hour: "2-digit",
    hour12: false,
  }).format(now);
  const parsed = Number(text.slice(0, 2));
  return Number.isFinite(parsed) ? parsed % 24 : 0;
}

/** Morning is 05:00-11:59, afternoon 12:00-17:59, evening and night the rest. */
export function greetingPeriod(hour: number): GreetingPeriod {
  const normalized = ((Math.trunc(hour) % 24) + 24) % 24;
  if (normalized >= 5 && normalized < 12) return "morning";
  if (normalized >= 12 && normalized < 18) return "afternoon";
  return "evening";
}

export function greetingKey(period: GreetingPeriod): TranslationKey {
  if (period === "morning") return "golfer.home.greetingMorning";
  if (period === "afternoon") return "golfer.home.greetingAfternoon";
  return "golfer.home.greetingEvening";
}

/** "Good morning, ANTONIO ALCANTARA", or just the greeting when no name is known. */
export function greetingLine(t: Translate, hour: number, name?: string | null): string {
  const greeting = t(greetingKey(greetingPeriod(hour)));
  const clean = name?.trim();
  return clean ? t("golfer.home.greetingWithName", { greeting, name: clean }) : greeting;
}

/**
 * The entry the Home screen is about. `nextUp` prefers today, then the next dated event, then the
 * last one played. An entry with no usable date yet is still shown rather than called "no entries".
 */
export function homeEntry(state: Pick<PortalState, "entries">, today: string): PortalEntry | null {
  return nextUp(state.entries, today)?.entry ?? state.entries[0] ?? null;
}

export function eventDates(entry: Pick<PortalEntry, "dates" | "eventDate">): string[] {
  return entryDates(entry);
}

/** "Nov 12-13, 2026", or the localized empty state when the club has not set a date. */
export function eventDatesLabel(
  entry: Pick<PortalEntry, "dates" | "eventDate">,
  t: Translate,
): string {
  const dates = eventDates(entry);
  return dates.length > 0 ? dateRange(dates) : t("golfer.home.datesTbc");
}

export type TeeOffTone = "ok" | "warn" | "bad";

export interface TeeOffCardModel {
  confirmed: boolean;
  tone: TeeOffTone;
  /** Null when there is no entry at all, so the card shows its empty state without a status badge. */
  statusText: string | null;
  timeText: string;
  timeIsEmpty: boolean;
  timeNote: string | null;
  startingHoleText: string;
  startingHoleIsEmpty: boolean;
  flightText: string;
  flightIsEmpty: boolean;
  classText: string;
  classIsEmpty: boolean;
  reasons: readonly string[];
}

/**
 * Everything the Tee-Off card shows, with every missing value replaced by a labeled empty state.
 * "Confirmed" means the registration is in good standing (`status: "ok"`); it does not claim the
 * start is published. A missing time or hole says so plainly. No entry at all is an empty card.
 */
export function teeOffCardModel(
  entry: PortalEntry | null,
  t: Translate,
  formatTime: (hhmm: string) => string = fmtTime,
): TeeOffCardModel {
  if (!entry) {
    return {
      confirmed: false,
      tone: "warn",
      statusText: null,
      timeText: t("golfer.home.notListed"),
      timeIsEmpty: true,
      timeNote: null,
      startingHoleText: t("golfer.home.notListed"),
      startingHoleIsEmpty: true,
      flightText: t("golfer.home.notListed"),
      flightIsEmpty: true,
      classText: t("golfer.home.notListed"),
      classIsEmpty: true,
      reasons: [],
    };
  }

  const confirmed = entry.status === "ok";
  const tone: TeeOffTone =
    entry.status === "ok" ? "ok" : entry.status === "ineligible" ? "bad" : "warn";
  const statusText = confirmed
    ? t("golfer.home.confirmed")
    : entry.status === "ineligible"
      ? t("golfer.home.statusIneligible")
      : t("golfer.home.statusPending");

  const start = entry.start;
  const rawTime = start?.time?.trim() ?? "";
  const time = rawTime !== "" ? formatTime(rawTime) : null;
  const hole = start?.hole;
  const holePresent = typeof hole === "number" && Number.isFinite(hole);
  const startMissing = start === null;

  const timeText =
    time ?? t(startMissing && !entry.published ? "golfer.home.notOut" : "golfer.home.notListed");
  const timeNote =
    time !== null || !startMissing
      ? null
      : entry.published
        ? t("golfer.home.teeNotListed")
        : t("golfer.home.teeNotPublished");

  const startingHoleText = !holePresent
    ? t("golfer.home.notListed")
    : entry.startFormat === "two_tee"
      ? t("golfer.home.teeHole", { hole })
      : t("golfer.home.holeWave", { hole, wave: start?.wave?.trim() ?? "" });

  const flight = entry.flight?.trim() || null;
  const eventClass = entry.category?.trim() || null;

  return {
    confirmed,
    tone,
    statusText,
    timeText,
    timeIsEmpty: time === null,
    timeNote,
    startingHoleText,
    startingHoleIsEmpty: !holePresent,
    flightText: flight ?? t("golfer.home.notListed"),
    flightIsEmpty: flight === null,
    classText: eventClass ?? t("golfer.home.notListed"),
    classIsEmpty: eventClass === null,
    reasons: confirmed ? [] : entry.reasons,
  };
}

export type PartnerRole = "member" | "guest" | null;

export interface FlightPartner {
  name: string;
  photoPath: string | null;
  /** The public portal and pairings reads do not expose member or guest yet; null is the empty state. */
  role: PartnerRole;
}

/** The part of one published group the partner read needs. Names and ids stay index-aligned. */
export interface PublishedGroupForPartners {
  startHole: number;
  time: string;
  players: readonly string[];
  playerIds?: readonly string[];
}

/**
 * The other players in the signed-in player's published group.
 *
 * Matching follows `groupMates`: the group must share the start time and hole, and the player is
 * found by stable id first and then by name. Only public photo paths from `photoByPlayerId` are
 * attached. When the start or the group is missing this returns an empty list, never a guess.
 */
export function flightPartners(
  groups: readonly PublishedGroupForPartners[],
  player: { name: string; time: string | null; hole: number | null; id?: string | null },
  photoByPlayerId: Readonly<Record<string, string>> = {},
): FlightPartner[] {
  if (!player.time || player.hole === null) return [];
  const candidates = groups.filter(
    (group) => group.time === player.time && group.startHole === player.hole,
  );
  if (candidates.length === 0) return [];

  const wanted = displayName(player.name);
  const playerId = player.id ?? null;
  const own =
    (playerId
      ? candidates.find((group) => (group.playerIds ?? []).includes(playerId))
      : undefined) ??
    candidates.find((group) => group.players.some((name) => displayName(name) === wanted)) ??
    candidates[0];
  if (!own) return [];

  const ownIndexById = playerId ? (own.playerIds ?? []).indexOf(playerId) : -1;
  return own.players
    .map((name, index) => ({
      name: displayName(name),
      index,
      id: own.playerIds?.[index] ?? "",
    }))
    .filter((item) => {
      if (item.name === "") return false;
      if (ownIndexById >= 0) return item.index !== ownIndexById;
      return item.name !== wanted;
    })
    .map((item) => ({
      name: item.name,
      photoPath: item.id && photoByPlayerId[item.id] ? (photoByPlayerId[item.id] ?? null) : null,
      role: null,
    }));
}

export function partnerRoleLabel(t: Translate, role: PartnerRole): string {
  if (role === "member") return t("golfer.home.partnerRoleMember");
  if (role === "guest") return t("golfer.home.partnerRoleGuest");
  return t("golfer.home.partnerRoleUnknown");
}

export interface HomeQuickLink {
  id: "course" | "score" | "leaderboard" | "schedule";
  href: string;
  labelKey: TranslationKey;
}

/** The four quick destinations on Home, in the order the card shows them. */
export const HOME_QUICK_LINKS: readonly HomeQuickLink[] = [
  { id: "course", href: "/my/course", labelKey: "golfer.home.quickCourse" },
  { id: "score", href: "/my/score", labelKey: "golfer.home.quickScore" },
  { id: "leaderboard", href: "/my/leaderboard", labelKey: "golfer.home.quickLeaderboard" },
  { id: "schedule", href: "/my/schedule", labelKey: "golfer.home.quickSchedule" },
];
