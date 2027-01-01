import type { PublicEvent } from "./highlights";

/**
 * The two views of the public events listing (`/events`).
 *
 * "open" is the default because a visitor usually comes to find a tournament they can still enter.
 * "all" is the club's full archive, including events whose entries have closed and events already
 * played. The view lives in the URL so the page works without JavaScript and a link from the golfer
 * app can land straight on open tournaments.
 */
export type EventListView = "open" | "all";

export const EVENT_LIST_VIEWS: readonly EventListView[] = ["open", "all"];
export const DEFAULT_EVENT_LIST_VIEW: EventListView = "open";

/** Unknown or missing values fall back to the open view rather than an empty list. */
export function parseEventListView(value: string | string[] | undefined): EventListView {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw === "all" ? "all" : DEFAULT_EVENT_LIST_VIEW;
}

export function eventViewHref(view: EventListView): string {
  return `/events?view=${view}`;
}

/**
 * Filters an archive for the selected view using only the event's real `entriesOpen` flag. The open
 * view never guesses from dates, phase or name; everything else stays in the full archive.
 */
export function eventsForView<T extends Pick<PublicEvent, "entriesOpen">>(
  events: readonly T[],
  view: EventListView,
): T[] {
  if (view === "all") return [...events];
  return events.filter((event) => event.entriesOpen === true);
}
