/**
 * The public programme: the day tee times, the confirmed player cards and the organizers' rules of
 * play, as `public_programme(p_tournament)` returns them. Ported from the web's
 * `mapPublicProgramme` in `src/lib/data/public.ts`, extended with the event header the RPC already
 * returns (`tournamentId`, `name`, `date`) so the guest Home can show it without inventing fields.
 *
 * The parser treats the payload as untrusted: a held or omitted section is an empty section, and a
 * malformed payload returns null (the caller shows an honest empty state). Times are shown only
 * when the database marks the tee time confirmed.
 */

import { displayName } from "../shared/format";
import {
  clockOrNull,
  isIsoDay,
  isRecord,
  trimmedOrNull,
  wholeNumberOrNull,
} from "../shared/guards";

export interface PublicTeeTimePlayer {
  name: string;
  /** "HH:MM" when confirmed, otherwise null. */
  teeTime: string | null;
  startHole: number | null;
  confirmed: boolean;
}

export interface PublicTeeTimeDay {
  dayNumber: number;
  label: string;
  /** ISO date. */
  playDate: string;
  /** "HH:MM", or null when the day's start is not set. */
  startTime: string | null;
  players: PublicTeeTimePlayer[];
}

export interface PublicPlayerProfile {
  /** Stable player id, or null on an older database without the id field. */
  id: string | null;
  name: string;
  homeCourse: string | null;
  /** The index frozen at the cut-off, which is the one the draw used. */
  index: number | null;
  category: string | null;
  flight: string | null;
}

export interface PublicProgramme {
  tournamentId: string | null;
  name: string | null;
  /** Venue name for display, trimmed, or null when the payload has none. */
  venue: string | null;
  /** The event's primary play date, or null when the payload does not carry one. */
  date: string | null;
  days: PublicTeeTimeDay[];
  players: PublicPlayerProfile[];
  /** Trimmed organizer text, or null when nothing has been entered. */
  rulesOfPlay: string | null;
}

/** Trims the organizers' text and treats spaces as empty, so a blank box never renders. */
function cleanPublicText(value: string | null | undefined): string | null {
  if (!value) return null;
  const normalised = value.replace(/\r\n?/g, "\n").trim();
  return normalised.length > 0 ? normalised : null;
}

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);

const indexOrNull = (value: unknown): number | null => {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return null;
};

/**
 * Validates the JSON returned by `public_programme()`. A malformed response returns null; a
 * section the database has held or omitted is an empty section, never a reason to fail.
 */
export function parsePublicProgramme(value: unknown): PublicProgramme | null {
  if (!isRecord(value)) return null;
  if (value.days !== undefined && !Array.isArray(value.days)) return null;
  if (value.players !== undefined && !Array.isArray(value.players)) return null;
  const rawDays = Array.isArray(value.days) ? value.days : [];
  const rawPlayers = Array.isArray(value.players) ? value.players : [];

  const days: PublicTeeTimeDay[] = [];
  for (const rawDay of rawDays) {
    if (!isRecord(rawDay)) return null;
    const dayNumber = rawDay.dayNumber;
    const label = rawDay.label;
    const playDate = rawDay.playDate;
    if (typeof dayNumber !== "number" || !Number.isInteger(dayNumber) || dayNumber < 1) return null;
    if (typeof label !== "string" || typeof playDate !== "string") return null;
    if (!Array.isArray(rawDay.players)) return null;

    const players: PublicTeeTimePlayer[] = [];
    for (const rawPlayer of rawDay.players) {
      if (!isRecord(rawPlayer)) return null;
      const name = typeof rawPlayer.name === "string" ? rawPlayer.name.trim() : "";
      if (name === "") return null;
      const time = clockOrNull(rawPlayer.teeTime);
      const confirmed = rawPlayer.confirmed === true && time !== null;
      const holeValue = wholeNumberOrNull(rawPlayer.startHole);
      const hole =
        confirmed && holeValue !== null && holeValue >= 1 && holeValue <= 18 ? holeValue : null;
      players.push({
        name: displayName(name),
        teeTime: confirmed ? time : null,
        startHole: hole,
        confirmed,
      });
    }
    players.sort((a, b) => {
      if (a.teeTime && b.teeTime) return a.teeTime.localeCompare(b.teeTime) || byName(a, b);
      if (a.teeTime) return -1;
      if (b.teeTime) return 1;
      return byName(a, b);
    });

    days.push({
      dayNumber,
      label,
      playDate,
      startTime: clockOrNull(rawDay.startTime),
      players,
    });
  }
  days.sort((a, b) => a.dayNumber - b.dayNumber);

  const players: PublicPlayerProfile[] = [];
  for (const rawPlayer of rawPlayers) {
    if (!isRecord(rawPlayer)) return null;
    const name = typeof rawPlayer.name === "string" ? rawPlayer.name.trim() : "";
    if (name === "") return null;
    players.push({
      id: trimmedOrNull(rawPlayer.id),
      name: displayName(name),
      homeCourse: trimmedOrNull(rawPlayer.homeCourse),
      index: indexOrNull(rawPlayer.index),
      category: trimmedOrNull(rawPlayer.category),
      flight: trimmedOrNull(rawPlayer.flight),
    });
  }
  players.sort(byName);

  const date = isIsoDay(value.date) ? value.date : null;

  return {
    tournamentId: trimmedOrNull(value.tournamentId),
    name: trimmedOrNull(value.name),
    venue: trimmedOrNull(value.venue),
    date,
    days,
    players,
    rulesOfPlay: cleanPublicText(trimmedOrNull(value.rulesOfPlay)),
  };
}

/** Unique valid playing dates from the programme's days, else its single date. Sorted. */
export function programmeDates(programme: Pick<PublicProgramme, "days" | "date">): string[] {
  const fromDays = programme.days
    .map((day) => day.playDate)
    .filter((date): date is string => isIsoDay(date))
    .sort();
  const unique = [...new Set(fromDays)];
  if (unique.length > 0) return unique;
  return isIsoDay(programme.date) ? [programme.date] : [];
}
