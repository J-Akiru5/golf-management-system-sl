import type { Translate, TranslationKey } from "@/lib/i18n/t";
import { dateRange } from "./highlights";

/**
 * The guest event home (`/event`): pure selection and wording helpers.
 *
 * The page reads only the announced public events (`public_event_archive`, falling back to the
 * published pairings header) and never any player, score or held surface. A missing event is an
 * empty state, never sample data.
 */

export type GuestEventPhase = "upcoming" | "live" | "completed";

export interface GuestEvent {
  tournamentId: string | null;
  name: string;
  dates: string[];
  phase: GuestEventPhase | null;
}

export interface GuestEventSource {
  tournamentId: string;
  name: string;
  dates: readonly string[];
  phase: GuestEventPhase;
}

/**
 * The event a guest should land on: the one being played today, else the next one coming up,
 * else the most recently finished one. Ties go to the earliest upcoming or the latest finished.
 */
export function pickGuestEvent<T extends GuestEventSource>(events: readonly T[]): T | null {
  if (events.length === 0) return null;
  const live = events.find((event) => event.phase === "live");
  if (live) return live;

  const upcoming = events
    .filter((event) => event.phase === "upcoming")
    .sort((a, b) => (a.dates[0] ?? "9999-12-31").localeCompare(b.dates[0] ?? "9999-12-31"));
  if (upcoming[0]) return upcoming[0];

  const completed = events
    .filter((event) => event.phase === "completed")
    .sort((a, b) => (b.dates.at(-1) ?? "").localeCompare(a.dates.at(-1) ?? ""));
  return completed[0] ?? events[0] ?? null;
}

export interface GuestPairingsSource {
  name: string;
  date: string;
  days?: readonly { playDate?: string }[];
}

/** Fallback when the archive read is unavailable but the published pairings header is. */
export function guestEventFromPairings(data: GuestPairingsSource | null): GuestEvent | null {
  if (!data) return null;
  const name = data.name.trim();
  if (!name) return null;

  const iso = (value: string | undefined): string | null =>
    value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
  const fromDays = (data.days ?? [])
    .map((day) => iso(day.playDate))
    .filter((date): date is string => date !== null);
  const fallback = iso(data.date);
  const dates = [...new Set(fromDays.length > 0 ? fromDays : fallback ? [fallback] : [])].sort();

  return { tournamentId: null, name, dates, phase: null };
}

/** "Nov 12-15, 2026", or the localized empty state when the event has no dates yet. */
export function guestDatesLabel(dates: readonly string[], t: Translate): string {
  return dates.length > 0 ? dateRange(dates) : t("golfer.home.datesTbc");
}

export function guestPhaseKey(phase: GuestEventPhase | null): TranslationKey | null {
  if (phase === "live") return "golfer.home.phaseLive";
  if (phase === "upcoming") return "golfer.home.phaseUpcoming";
  if (phase === "completed") return "golfer.home.phaseCompleted";
  return null;
}

export type GuestQuickLinkId = "schedule" | "course" | "leaderboard" | "events";

export interface GuestQuickLink {
  id: GuestQuickLinkId;
  href: string;
  labelKey: TranslationKey;
  hintKey: TranslationKey;
}

/** The four guest destinations. Sign in is a separate call to action on the page. */
export const GUEST_QUICK_LINKS: readonly GuestQuickLink[] = [
  {
    id: "schedule",
    href: "/pairings",
    labelKey: "golfer.home.guestSchedule",
    hintKey: "golfer.home.guestScheduleHint",
  },
  {
    id: "course",
    href: "/course-guide",
    labelKey: "golfer.home.guestCourse",
    hintKey: "golfer.home.guestCourseHint",
  },
  {
    id: "leaderboard",
    href: "/leaderboard",
    labelKey: "golfer.home.guestLeaderboard",
    hintKey: "golfer.home.guestLeaderboardHint",
  },
  {
    id: "events",
    href: "/events?view=open",
    labelKey: "golfer.home.guestEvents",
    hintKey: "golfer.home.guestEventsHint",
  },
];
