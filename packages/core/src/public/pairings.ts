/**
 * Published pairings for the public Schedule screen: the frozen published snapshot as
 * `public_pairings_by_day(p_tournament)` (or the older `public_pairings(p_tournament)`) returns
 * it. Ported from the grouping logic in the web's `mapPublicPairingRows`
 * (`src/lib/data/supabase/mappers.ts`) and `openingPairingDay` (`src/lib/public/pairing-day.ts`),
 * but hardened for an untrusted payload: incomplete or contradictory rows are skipped and counted,
 * and a malformed response is null rather than a guessed draw.
 *
 * Only allow-listed public fields are copied out: event name and format, day, group number,
 * starting hole, tee time, flight, and the player's public id/name/public photo path. No contact
 * detail, birthdate, handicap or private field is part of the model.
 */

import { displayName } from "../shared/format";
import {
  clockOrNull,
  isIsoDay,
  isRecord,
  trimmedOrNull,
  wholeNumberOrNull,
} from "../shared/guards";

export type StartFormat = "shotgun" | "two_tee";

export interface PairingPlayer {
  id: string | null;
  name: string;
  /** Public-bucket path only when the player's separate public-display consent is recorded. */
  photoPath: string | null;
}

export interface PairingGroup {
  number: number;
  startHole: number;
  /** "HH:MM" from the published snapshot. */
  time: string;
  wave: string | null;
  flight: string;
  players: PairingPlayer[];
}

export interface PairingDay {
  dayNumber: number;
  label: string;
  playDate: string;
  groups: PairingGroup[];
}

export interface PublicPairings {
  tournamentId: string;
  tournamentName: string;
  startFormat: StartFormat;
  /** "HH:MM" */
  firstTeeTime: string;
  publishedAt: string;
  version: number | null;
  days: PairingDay[];
  groups: PairingGroup[];
  /** Rows dropped because they were incomplete or disagreed with the rest of their group. */
  skippedRows: number;
}

interface Header {
  tournamentId: string;
  tournamentName: string;
  startFormat: StartFormat;
  firstTeeTime: string;
  publishedAt: string;
  version: number | null;
}

function startFormatOf(value: unknown): StartFormat | null {
  return value === "shotgun" || value === "two_tee" ? value : null;
}

/**
 * Groups the RPC rows into days and groups. Returns null for a payload that is not an array, has
 * no usable rows, or mixes more than one event/publication. A real empty result (`[]`) is also
 * null: the caller shows its empty state and checks the release state for a hold.
 */
export function parsePublicPairings(value: unknown): PublicPairings | null {
  if (!Array.isArray(value)) return null;

  let header: Header | null = null;
  let skippedRows = 0;
  const days = new Map<number, { label: string; playDate: string }>();
  const groups = new Map<
    string,
    {
      dayNumber: number;
      dayLabel: string;
      playDate: string;
      group: PairingGroup;
    }
  >();

  for (const raw of value) {
    if (!isRecord(raw)) {
      skippedRows += 1;
      continue;
    }

    const rawGroupNumber = raw.group_number;
    if (rawGroupNumber === null || rawGroupNumber === undefined) {
      const hasOtherValue = (item: unknown) => item !== null && item !== undefined;
      if (
        hasOtherValue(raw.start_hole) ||
        hasOtherValue(raw.tee_time) ||
        hasOtherValue(raw.flight_name) ||
        hasOtherValue(raw.player_name)
      ) {
        skippedRows += 1;
      }
      continue;
    }
    const groupNumber = wholeNumberOrNull(rawGroupNumber);
    if (groupNumber === null || groupNumber < 1) {
      skippedRows += 1;
      continue;
    }

    const tournamentId = trimmedOrNull(raw.tournament_id);
    const tournamentName = trimmedOrNull(raw.tournament_name);
    const playDate = isIsoDay(raw.play_date) ? raw.play_date : null;
    const startFormat = startFormatOf(raw.start_format);
    const firstTeeTime = clockOrNull(raw.first_tee_time);
    const publishedAt = trimmedOrNull(raw.published_at);
    const startHole = wholeNumberOrNull(raw.start_hole);
    const teeTime = clockOrNull(raw.tee_time);
    const flight = trimmedOrNull(raw.flight_name);
    const playerName = trimmedOrNull(raw.player_name);

    if (
      !tournamentId ||
      !tournamentName ||
      !playDate ||
      !startFormat ||
      !firstTeeTime ||
      !publishedAt ||
      startHole === null ||
      startHole < 1 ||
      startHole > 18 ||
      !teeTime ||
      !flight ||
      !playerName
    ) {
      skippedRows += 1;
      continue;
    }

    const rawDayNumber = raw.day_number;
    const dayNumber =
      rawDayNumber === null || rawDayNumber === undefined ? 1 : wholeNumberOrNull(rawDayNumber);
    if (dayNumber === null || dayNumber < 1) {
      skippedRows += 1;
      continue;
    }
    const dayLabel = trimmedOrNull(raw.day_label) ?? `Day ${dayNumber}`;
    const wave = trimmedOrNull(raw.wave);
    const version =
      raw.version === null || raw.version === undefined ? null : wholeNumberOrNull(raw.version);
    const playerId = trimmedOrNull(raw.player_id);
    const photoPath = trimmedOrNull(raw.photo_path);

    if (header === null) {
      header = {
        tournamentId,
        tournamentName,
        startFormat,
        firstTeeTime,
        publishedAt,
        version,
      };
    } else if (
      header.tournamentId !== tournamentId ||
      header.tournamentName !== tournamentName ||
      header.startFormat !== startFormat ||
      header.firstTeeTime !== firstTeeTime ||
      header.publishedAt !== publishedAt
    ) {
      // More than one event or publication in one response: not a shape we can show honestly.
      return null;
    }

    const existingDay = days.get(dayNumber);
    if (existingDay && (existingDay.label !== dayLabel || existingDay.playDate !== playDate)) {
      skippedRows += 1;
      continue;
    }

    const key = `${dayNumber}:${groupNumber}`;
    const existing = groups.get(key);
    if (existing) {
      const group = existing.group;
      if (
        group.startHole !== startHole ||
        group.time !== teeTime ||
        group.flight !== flight ||
        group.wave !== wave ||
        existing.dayLabel !== dayLabel ||
        existing.playDate !== playDate
      ) {
        skippedRows += 1;
        continue;
      }
      group.players.push({ id: playerId, name: displayName(playerName), photoPath });
      continue;
    }

    if (!days.has(dayNumber)) days.set(dayNumber, { label: dayLabel, playDate });
    groups.set(key, {
      dayNumber,
      dayLabel,
      playDate,
      group: {
        number: groupNumber,
        startHole,
        time: teeTime,
        wave,
        flight,
        players: [{ id: playerId, name: displayName(playerName), photoPath }],
      },
    });
  }

  if (header === null || groups.size === 0) return null;

  const publicGroup = (group: PairingGroup): PairingGroup => ({
    number: group.number,
    startHole: group.startHole,
    time: group.time,
    wave: group.wave,
    flight: group.flight,
    players: group.players,
  });

  const sortedDays = [...days.entries()].sort(([a], [b]) => a - b);
  const dayModels: PairingDay[] = sortedDays.map(([dayNumber, meta]) => ({
    dayNumber,
    label: meta.label,
    playDate: meta.playDate,
    groups: [...groups.values()]
      .filter((entry) => entry.dayNumber === dayNumber)
      .map((entry) => publicGroup(entry.group))
      .sort((a, b) => a.number - b.number),
  }));

  const flatGroups = [...groups.values()]
    .sort((a, b) => a.dayNumber - b.dayNumber || a.group.number - b.group.number)
    .map((entry) => publicGroup(entry.group));

  return {
    tournamentId: header.tournamentId,
    tournamentName: header.tournamentName,
    startFormat: header.startFormat,
    firstTeeTime: header.firstTeeTime,
    publishedAt: header.publishedAt,
    version: header.version,
    days: dayModels,
    groups: flatGroups,
    skippedRows,
  };
}

export interface PairingDayLike {
  dayNumber: number;
  playDate: string;
}

/** The day to open on: today when present, otherwise the first published day. */
export function openingPairingDay(days: readonly PairingDayLike[], today: string): number | null {
  const first = days[0];
  if (!first) return null;
  if (isIsoDay(today)) {
    const exact = days.find((day) => day.playDate === today);
    if (exact) return exact.dayNumber;
  }
  return first.dayNumber;
}

/** One published day, or null when that day is not in the snapshot. */
export function pairingsForDay(pairings: PublicPairings, dayNumber: number): PairingDay | null {
  return pairings.days.find((day) => day.dayNumber === dayNumber) ?? null;
}
