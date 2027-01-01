import { playingDates } from "./dashboard";
import type { PortalEntry, PortalStart } from "./portal";

export interface ActiveRound {
  entry: PortalEntry;
  /** The playing day being played, as an ISO date in the club's time zone. */
  date: string;
  /** 1-based playing day inside the entry. */
  dayNumber: number;
  /** The published start for that day. */
  start: PortalStart;
}

/**
 * The round the player is in today, from the data the portal already returns.
 *
 * There is no live round state in the existing schema. A round counts as active when:
 *   - the entry is published and confirmed (`status: "ok"`),
 *   - today (Manila) is one of the entry's playing days, and
 *   - the published start for that day exists.
 *
 * The check is day-level on purpose. The clock is not used to guess when a round starts or ends,
 * and a published scorecard does not switch the tab off, so scoring stays one tap away for the
 * whole playing day. When any of those facts is missing the selector returns null, which keeps
 * Course in the shell and leaves Score out: the safe default.
 */
export function activeRoundFor(entries: readonly PortalEntry[], today: string): ActiveRound | null {
  for (const entry of entries) {
    if (!entry.published || entry.status !== "ok") continue;
    const dates = playingDates(entry);
    const index = dates.indexOf(today);
    if (index < 0) continue;

    const dayNumber = index + 1;
    const starts = entry.starts.length > 0 ? entry.starts : entry.start ? [entry.start] : [];
    // Only a start published for this playing day counts. A legacy payload's single start is
    // mapped as day 1, so it still matches day 1; a later day's start is never borrowed for day 1.
    const start = starts.find((item) => item.dayNumber === dayNumber);
    if (!start) continue;

    return { entry, date: today, dayNumber, start };
  }
  return null;
}

export function hasActiveRound(entries: readonly PortalEntry[], today: string): boolean {
  return activeRoundFor(entries, today) !== null;
}
