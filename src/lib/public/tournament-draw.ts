import { sessionForTime } from "@/lib/data/sessions";
import type { PublicPairingGroup, PublicPairingPlayer, PublicPairings } from "@/lib/data/types";
import { sameName } from "@/lib/name-match";
import { openingPairingDay } from "./pairing-day";
import { publicTeeTime } from "./public-tee-time";

/**
 * The published tournament draw, grouped for a read-only list.
 *
 * Shared by the signed-in Schedule & Flights screen and the public guest shell, so both read the
 * same frozen `PublicPairings` snapshot and the same public tee-time rule as `/pairings` without
 * duplicating that page's controls. Pure, no I/O.
 */

export type DrawSessionKey = "AM" | "PM" | "TBC";

export interface DrawDay {
  dayNumber: number;
  label: string;
  playDate: string;
  groups: readonly PublicPairingGroup[];
}

export interface DrawPlayer extends PublicPairingPlayer {
  isYou: boolean;
}

export interface DrawGroup {
  key: string;
  number: number;
  dayNumber: number;
  startHole: number;
  /** The time shown: the session's public time, or the stored time when the rule does not name it. */
  time: string;
  storedTime: string;
  flight: string;
  players: DrawPlayer[];
  isOwn: boolean;
}

export interface DrawSection {
  key: string;
  dayNumber: number;
  session: DrawSessionKey;
  groups: DrawGroup[];
}

export interface DrawYou {
  id: string | null;
  name: string;
}

/** The days in the snapshot, or one day built from a snapshot written before days existed. */
export function drawDays(pairings: PublicPairings): DrawDay[] {
  const days = pairings.days ?? [];
  if (days.length > 0) {
    return days
      .map((day) => ({
        dayNumber: day.dayNumber,
        label: day.label,
        playDate: day.playDate,
        groups: day.groups,
      }))
      .sort((a, b) => a.dayNumber - b.dayNumber);
  }
  if (pairings.groups.length === 0) return [];
  return [{ dayNumber: 1, label: "", playDate: "", groups: pairings.groups }];
}

/** Today when the draw has that day, otherwise the first published day. */
export function openingDrawDay(
  days: readonly { dayNumber: number; playDate: string }[],
  today: string,
): number | null {
  return openingPairingDay(days, today);
}

function clockKey(time: string): string {
  const match = /^(\d{1,2}):(\d{2})/.exec(time.trim());
  if (!match?.[1] || !match[2]) return "99:99";
  return `${match[1].padStart(2, "0")}:${match[2]}`;
}

function compareGroups(a: DrawGroup, b: DrawGroup): number {
  return (
    clockKey(a.time || a.storedTime).localeCompare(clockKey(b.time || b.storedTime)) ||
    a.startHole - b.startHole ||
    a.number - b.number
  );
}

/**
 * One day's groups split into the morning, afternoon and unconfirmed buckets, ordered by start
 * time, starting hole and group number. An empty time stays in TBC; no time is invented.
 */
export function drawSections(
  pairings: PublicPairings,
  { dayNumber, you = null }: { dayNumber: number; you?: DrawYou | null },
): DrawSection[] {
  const days = drawDays(pairings);
  const dayIndex = Math.max(
    0,
    days.findIndex((day) => day.dayNumber === dayNumber),
  );
  const day = days.find((item) => item.dayNumber === dayNumber) ?? days[0];
  if (!day) return [];
  const dayCount = Math.max(1, days.length);
  const buckets: Record<DrawSessionKey, DrawGroup[]> = { AM: [], PM: [], TBC: [] };

  for (const group of day.groups) {
    const storedTime = group.time.trim();
    const session: DrawSessionKey = storedTime
      ? (sessionForTime(storedTime, dayIndex, dayCount)?.key ?? "TBC")
      : "TBC";
    const canonical =
      session === "TBC"
        ? null
        : publicTeeTime({ dayNumber: day.dayNumber, afternoon: session === "PM" });
    const time = canonical ?? storedTime;
    const players: DrawPlayer[] = group.players.map((player) => ({
      ...player,
      isYou:
        you !== null &&
        ((you.id !== null && player.id === you.id) || sameName(player.name, you.name)),
    }));
    buckets[session].push({
      key: `${day.dayNumber}-${group.number}`,
      number: group.number,
      dayNumber: day.dayNumber,
      startHole: group.startHole,
      time,
      storedTime,
      flight: group.flight,
      players,
      isOwn: players.some((player) => player.isYou),
    });
  }

  const sections: DrawSection[] = [];
  for (const session of ["AM", "PM", "TBC"] as const) {
    const groups = buckets[session].sort(compareGroups);
    if (groups.length > 0) {
      sections.push({
        key: `${day.dayNumber}-${session}`,
        dayNumber: day.dayNumber,
        session,
        groups,
      });
    }
  }
  return sections;
}
