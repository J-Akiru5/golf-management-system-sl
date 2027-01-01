import { describe, expect, it } from "vitest";
import {
  DEFAULT_EVENT_LIST_VIEW,
  EVENT_LIST_VIEWS,
  eventsForView,
  eventViewHref,
  parseEventListView,
} from "./event-listing";

const event = (tournamentId: string, entriesOpen: boolean) => ({ tournamentId, entriesOpen });

describe("parseEventListView", () => {
  it("defaults to the open view for missing, empty or unknown values", () => {
    expect(DEFAULT_EVENT_LIST_VIEW).toBe("open");
    expect(EVENT_LIST_VIEWS).toEqual(["open", "all"]);
    expect(parseEventListView(undefined)).toBe("open");
    expect(parseEventListView("")).toBe("open");
    expect(parseEventListView("open")).toBe("open");
    expect(parseEventListView("closed")).toBe("open");
    expect(parseEventListView(["bogus"])).toBe("open");
  });

  it("accepts the all view and the first of a repeated query value", () => {
    expect(parseEventListView("all")).toBe("all");
    expect(parseEventListView(["all", "open"])).toBe("all");
    expect(parseEventListView(["open", "all"])).toBe("open");
  });
});

describe("eventsForView", () => {
  const events = [event("open-1", true), event("closed-1", false), event("open-2", true)];

  it("keeps only entriesOpen events in the open view", () => {
    expect(eventsForView(events, "open").map((item) => item.tournamentId)).toEqual([
      "open-1",
      "open-2",
    ]);
  });

  it("keeps every archived event, including closed ones, in the all view", () => {
    expect(eventsForView(events, "all").map((item) => item.tournamentId)).toEqual([
      "open-1",
      "closed-1",
      "open-2",
    ]);
  });

  it("answers an empty list when no event is open and does not mutate the source", () => {
    expect(eventsForView([event("closed-1", false)], "open")).toEqual([]);
    const all = eventsForView(events, "all");
    all.reverse();
    expect(events.map((item) => item.tournamentId)).toEqual(["open-1", "closed-1", "open-2"]);
  });
});

describe("eventViewHref", () => {
  it("links each view with an explicit query value", () => {
    expect(eventViewHref("open")).toBe("/events?view=open");
    expect(eventViewHref("all")).toBe("/events?view=all");
  });
});
