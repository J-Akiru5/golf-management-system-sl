import { describe, expect, it } from "vitest";
import {
  datePhase,
  eventPhase,
  parsePublicEvent,
  parsePublicEvents,
  pickGuestEvent,
} from "./events";

const good = {
  tournamentId: "t1",
  name: "24th Bamboo Tee",
  venue: "Sample Golf Club",
  dates: ["2026-11-12", "2026-11-13"],
  startFormat: "shotgun",
  firstTeeTime: "06:30",
  cutOffDate: "2026-11-01",
  entered: 87,
  entriesOpen: false,
};

const TODAY = "2026-11-14";

describe("parsePublicEvent", () => {
  it("keeps a good row and marks it finished from the dates when today is passed", () => {
    expect(parsePublicEvent(good, TODAY)).toEqual({
      ...good,
      finished: true,
      featured: false,
      hasRules: false,
    });
  });

  it("drops a row with no id or no name", () => {
    expect(parsePublicEvent({ ...good, tournamentId: "" })).toBeNull();
    expect(parsePublicEvent({ ...good, tournamentId: undefined })).toBeNull();
    expect(parsePublicEvent({ ...good, name: "" })).toBeNull();
    expect(parsePublicEvent({ ...good, name: "   " })).toBeNull();
  });

  it("drops anything that is not an object", () => {
    expect(parsePublicEvent(null)).toBeNull();
    expect(parsePublicEvent("a string")).toBeNull();
    expect(parsePublicEvent(42)).toBeNull();
    expect(parsePublicEvent([])).toBeNull();
  });

  it("keeps the event when a lesser field is missing, rather than hiding it", () => {
    expect(parsePublicEvent({ tournamentId: "t1", name: "Monthly Medal" })).toEqual({
      tournamentId: "t1",
      name: "Monthly Medal",
      venue: null,
      dates: [],
      startFormat: "",
      firstTeeTime: "",
      cutOffDate: "",
      entered: 0,
      entriesOpen: true,
      featured: false,
      finished: false,
      hasRules: false,
    });
  });

  it("keeps a trimmed venue string and treats missing, blank or non-string venues as null", () => {
    expect(parsePublicEvent({ ...good, venue: "  Sample Golf Club  " })?.venue).toBe(
      "Sample Golf Club",
    );
    expect(parsePublicEvent({ ...good, venue: "   " })?.venue).toBeNull();
    expect(parsePublicEvent({ ...good, venue: 42 })?.venue).toBeNull();
    expect(parsePublicEvent({ ...good, venue: true })?.venue).toBeNull();
    expect(parsePublicEvent({ ...good, venue: { name: "Club" } })?.venue).toBeNull();
    expect(parsePublicEvent({ ...good, venue: ["Club"] })?.venue).toBeNull();
    expect(parsePublicEvent({ ...good, venue: null })?.venue).toBeNull();
    const { venue: _dropped, ...older } = good;
    expect(parsePublicEvent(older)?.venue).toBeNull();
  });

  it("never lets a negative or fractional entry count reach the page", () => {
    expect(parsePublicEvent({ ...good, entered: -5 })?.entered).toBe(0);
    expect(parsePublicEvent({ ...good, entered: 12.7 })?.entered).toBe(12);
    expect(parsePublicEvent({ ...good, entered: "19" })?.entered).toBe(19);
    expect(parsePublicEvent({ ...good, entered: "many" })?.entered).toBe(0);
  });

  it("keeps a closed event and defaults entriesOpen to true only when absent", () => {
    expect(parsePublicEvent({ ...good, entriesOpen: false })?.entriesOpen).toBe(false);
    expect(parsePublicEvent({ ...good, entriesOpen: true })?.entriesOpen).toBe(true);
    const { entriesOpen: _dropped, ...legacy } = good;
    expect(parsePublicEvent(legacy)?.entriesOpen).toBe(true);
  });

  it("uses the showcase finished flag when present and derives it only when absent", () => {
    expect(parsePublicEvent({ ...good, finished: true }, "2026-01-01")?.finished).toBe(true);
    expect(parsePublicEvent({ ...good, finished: false }, "2026-12-31")?.finished).toBe(false);
    expect(parsePublicEvent(good, "2026-11-13")?.finished).toBe(false);
    expect(parsePublicEvent(good, "2026-11-14")?.finished).toBe(true);
    expect(parsePublicEvent(good)?.finished).toBe(false);
    expect(parsePublicEvent({ ...good, dates: [] }, "2026-11-14")?.finished).toBe(false);
    expect(parsePublicEvent({ ...good, dates: ["nope"] }, "2026-11-14")?.finished).toBe(false);
  });

  it("reads the organizer's feature and rules flags only from explicit true", () => {
    expect(parsePublicEvent({ ...good, featured: true })?.featured).toBe(true);
    expect(parsePublicEvent({ ...good, featured: false })?.featured).toBe(false);
    expect(parsePublicEvent({ ...good, featured: "true" })?.featured).toBe(false);
    expect(parsePublicEvent(good)?.featured).toBe(false);
    expect(parsePublicEvent({ ...good, hasRules: true })?.hasRules).toBe(true);
    expect(parsePublicEvent({ ...good, hasRules: "true" })?.hasRules).toBe(false);
  });

  it("filters dates to strings and ignores unexpected fields", () => {
    expect(
      parsePublicEvent({ ...good, dates: ["2026-11-12", null, 7, "2026-11-13"] })?.dates,
    ).toEqual(["2026-11-12", "2026-11-13"]);
    expect(parsePublicEvent({ ...good, dates: "2026-11-12" })?.dates).toEqual([]);
    const withExtras = {
      ...good,
      email: "a@b.c",
      players: ["x"],
    };
    const parsed = parsePublicEvent(withExtras);
    expect(Object.keys(parsed ?? {}).sort()).toEqual([
      "cutOffDate",
      "dates",
      "entered",
      "entriesOpen",
      "featured",
      "finished",
      "firstTeeTime",
      "hasRules",
      "name",
      "startFormat",
      "tournamentId",
      "venue",
    ]);
  });
});

describe("parsePublicEvents", () => {
  it("parses arrays, dropping malformed rows, and returns [] for a malformed payload", () => {
    const events = parsePublicEvents([{ ...good, tournamentId: "" }, good], TODAY);
    expect(events).toHaveLength(1);
    expect(events[0]?.tournamentId).toBe("t1");
    expect(parsePublicEvents(null)).toEqual([]);
    expect(parsePublicEvents({})).toEqual([]);
    expect(parsePublicEvents("[]")).toEqual([]);
  });
});

describe("event phases", () => {
  it("derives upcoming, live and completed from valid dates", () => {
    const dates = ["2026-11-12", "2026-11-15"];
    expect(datePhase(dates, "2026-11-11")).toBe("upcoming");
    expect(datePhase(dates, "2026-11-12")).toBe("live");
    expect(datePhase(dates, "2026-11-15")).toBe("live");
    expect(datePhase(dates, "2026-11-16")).toBe("completed");
    expect(datePhase([], "2026-11-12")).toBeNull();
    expect(datePhase(["bad"], "2026-11-12")).toBeNull();
    expect(datePhase(dates, "not-a-day")).toBeNull();
  });

  it("falls back to the finished flag only when no usable dates exist", () => {
    expect(eventPhase({ dates: ["2026-11-12"], finished: true }, "2026-11-01")).toBe("upcoming");
    expect(eventPhase({ dates: [], finished: true }, "2026-11-01")).toBe("completed");
    expect(eventPhase({ dates: [], finished: false }, "2026-11-01")).toBe("upcoming");
  });

  it("picks live first, then the soonest upcoming, then the most recent completed", () => {
    const event = (over: Partial<ReturnType<typeof parsePublicEvent>>) =>
      parsePublicEvent({
        tournamentId: "t",
        name: "Event",
        dates: ["2026-11-12"],
        ...over,
      })!;
    const today = "2026-11-12";
    const live = event({ tournamentId: "live", dates: ["2026-11-12"] });
    const later = event({ tournamentId: "later", dates: ["2026-12-20"] });
    const sooner = event({ tournamentId: "sooner", dates: ["2026-12-02"] });
    const old = event({ tournamentId: "old", dates: ["2026-10-01"] });
    const recent = event({ tournamentId: "recent", dates: ["2026-11-01"] });

    expect(pickGuestEvent([later, live, old], today)?.tournamentId).toBe("live");
    expect(pickGuestEvent([later, sooner, old], today)?.tournamentId).toBe("sooner");
    expect(pickGuestEvent([old, recent], today)?.tournamentId).toBe("recent");
    expect(pickGuestEvent([], today)).toBeNull();
  });
});
