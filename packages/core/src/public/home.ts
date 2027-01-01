/**
 * The guest Home view model: the event header a signed-out visitor sees, built only from public
 * reads (the published programme, then the announced public events). No player, score or held
 * surface is part of this shape.
 */

import { isIsoDay } from "../shared/guards";
import { datePhase, type EventPhase, eventPhase, type PublicEvent, pickGuestEvent } from "./events";
import { type PublicProgramme, programmeDates } from "./programme";

export interface GuestHomeEvent {
  tournamentId: string | null;
  name: string;
  /** Venue name for display, trimmed, or null when the public data has none. */
  venue: string | null;
  /** Unique valid ISO playing dates. Empty when the public data has none. */
  dates: string[];
  /** Upcoming, live or completed; null only when neither dates nor a finished flag exist. */
  phase: EventPhase | null;
  /** Where the event header came from. */
  source: "programme" | "events";
}

/**
 * Picks the event for guest Home. The published programme wins; an announced event in the public
 * events list is the fallback. A programme or event without a usable name is not shown.
 */
export function buildGuestHomeEvent(input: {
  programme: PublicProgramme | null;
  events: readonly PublicEvent[] | null;
  today: string;
}): GuestHomeEvent | null {
  const events = input.events ?? [];
  const programme = input.programme;
  if (programme?.name) {
    const matched = events.find(
      (event) =>
        (programme.tournamentId !== null && event.tournamentId === programme.tournamentId) ||
        event.name === programme.name,
    );
    const fromProgramme = programmeDates(programme);
    const fromEvents = matched ? matched.dates.filter((date) => isIsoDay(date)).sort() : [];
    const dates = fromProgramme.length > 0 ? fromProgramme : [...new Set(fromEvents)];
    const phase =
      dates.length > 0
        ? datePhase(dates, input.today)
        : matched
          ? eventPhase(matched, input.today)
          : null;
    return {
      tournamentId: programme.tournamentId,
      name: programme.name,
      venue: programme.venue ?? matched?.venue ?? null,
      dates,
      phase,
      source: "programme",
    };
  }

  const picked = pickGuestEvent(events, input.today);
  if (!picked) return null;
  return {
    tournamentId: picked.tournamentId,
    name: picked.name,
    venue: picked.venue,
    dates: picked.dates.filter((date) => isIsoDay(date)).sort(),
    phase: eventPhase(picked, input.today),
    source: "events",
  };
}
