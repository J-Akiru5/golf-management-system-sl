import { describe, expect, it } from "vitest";
import { parsePublicEvents } from "./events";
import { buildGuestHomeEvent } from "./home";
import { parsePublicProgramme } from "./programme";

const TODAY = "2026-11-12";

describe("buildGuestHomeEvent", () => {
  it("prefers the published programme and lists its playing dates", () => {
    const programme = parsePublicProgramme({
      tournamentId: "t1",
      name: "24th Bamboo Tee",
      venue: "Iloilo Golf and Country Club",
      date: "2026-11-12",
      days: [
        { dayNumber: 1, label: "Day 1", playDate: "2026-11-12", players: [] },
        { dayNumber: 2, label: "Day 2", playDate: "2026-11-13", players: [] },
      ],
      players: [],
    });
    expect(buildGuestHomeEvent({ programme, events: null, today: TODAY })).toEqual({
      tournamentId: "t1",
      name: "24th Bamboo Tee",
      venue: "Iloilo Golf and Country Club",
      dates: ["2026-11-12", "2026-11-13"],
      phase: "live",
      source: "programme",
    });
  });

  it("falls back to the programme's single date when it has no days", () => {
    const programme = parsePublicProgramme({
      tournamentId: "t1",
      name: "Bamboo Tee",
      date: "2026-12-01",
      days: [],
      players: [],
    });
    expect(buildGuestHomeEvent({ programme, events: null, today: TODAY })).toEqual({
      tournamentId: "t1",
      name: "Bamboo Tee",
      venue: null,
      dates: ["2026-12-01"],
      phase: "upcoming",
      source: "programme",
    });
  });

  it("takes dates and venue from a matching announced event when the programme has none", () => {
    const programme = parsePublicProgramme({
      tournamentId: "t1",
      name: "Bamboo Tee",
      days: [],
      players: [],
    });
    const events = parsePublicEvents(
      [
        {
          tournamentId: "t1",
          name: "Bamboo Tee",
          venue: "Matched Event Club",
          dates: ["2026-11-12", "2026-11-13"],
        },
      ],
      TODAY,
    );
    expect(buildGuestHomeEvent({ programme, events, today: TODAY })).toEqual({
      tournamentId: "t1",
      name: "Bamboo Tee",
      venue: "Matched Event Club",
      dates: ["2026-11-12", "2026-11-13"],
      phase: "live",
      source: "programme",
    });
  });

  it("prefers the programme's venue over the matched event's venue", () => {
    const programme = parsePublicProgramme({
      tournamentId: "t1",
      name: "Bamboo Tee",
      venue: "Programme Club",
      date: "2026-11-12",
      days: [],
      players: [],
    });
    const events = parsePublicEvents(
      [
        {
          tournamentId: "t1",
          name: "Bamboo Tee",
          venue: "Event Club",
          dates: ["2026-11-12"],
        },
      ],
      TODAY,
    );
    expect(buildGuestHomeEvent({ programme, events, today: TODAY })?.venue).toBe("Programme Club");
  });

  it("uses the announced public events when nothing is published yet", () => {
    const events = parsePublicEvents(
      [
        {
          tournamentId: "t2",
          name: "Christmas Medal",
          venue: "Christmas Club",
          dates: ["2026-12-20"],
          finished: false,
        },
        {
          tournamentId: "t1",
          name: "Bamboo Tee",
          venue: "Bamboo Golf Club",
          dates: ["2026-11-12", "2026-11-15"],
          finished: false,
        },
      ],
      TODAY,
    );
    expect(buildGuestHomeEvent({ programme: null, events, today: TODAY })).toEqual({
      tournamentId: "t1",
      name: "Bamboo Tee",
      venue: "Bamboo Golf Club",
      dates: ["2026-11-12", "2026-11-15"],
      phase: "live",
      source: "events",
    });
  });

  it("returns null when there is no usable event, or the programme has no name", () => {
    expect(buildGuestHomeEvent({ programme: null, events: [], today: TODAY })).toBeNull();
    expect(buildGuestHomeEvent({ programme: null, events: null, today: TODAY })).toBeNull();
    const nameless = parsePublicProgramme({ tournamentId: "t1", days: [], players: [] });
    expect(buildGuestHomeEvent({ programme: nameless, events: [], today: TODAY })).toBeNull();
  });

  it("keeps a completed event's phase and drops malformed event dates", () => {
    const events = parsePublicEvents(
      [
        {
          tournamentId: "t1",
          name: "Old Medal",
          dates: ["2026-10-01", "2026-10-02"],
          finished: true,
        },
      ],
      TODAY,
    );
    expect(buildGuestHomeEvent({ programme: null, events, today: TODAY })).toEqual({
      tournamentId: "t1",
      name: "Old Medal",
      venue: null,
      dates: ["2026-10-01", "2026-10-02"],
      phase: "completed",
      source: "events",
    });
  });
});
