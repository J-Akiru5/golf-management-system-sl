import { describe, expect, it } from "vitest";
import { t } from "@/lib/i18n/t";
import {
  GUEST_QUICK_LINKS,
  type GuestEventSource,
  guestDatesLabel,
  guestEventFromPairings,
  guestPhaseKey,
  pickGuestEvent,
} from "./guest-home";

const event = (over: Partial<GuestEventSource>): GuestEventSource => ({
  tournamentId: "t1",
  name: "Bamboo Tee",
  dates: ["2026-11-12"],
  phase: "upcoming",
  ...over,
});

describe("pickGuestEvent", () => {
  it("returns null when no event is announced", () => {
    expect(pickGuestEvent([])).toBeNull();
  });

  it("prefers the event being played today", () => {
    const events = [
      event({ tournamentId: "later", dates: ["2026-12-20"], phase: "upcoming" }),
      event({ tournamentId: "live", dates: ["2026-11-12"], phase: "live" }),
      event({ tournamentId: "old", dates: ["2026-10-01"], phase: "completed" }),
    ];
    expect(pickGuestEvent(events)?.tournamentId).toBe("live");
  });

  it("otherwise picks the soonest upcoming event", () => {
    const events = [
      event({ tournamentId: "later", dates: ["2026-12-20"], phase: "upcoming" }),
      event({ tournamentId: "sooner", dates: ["2026-12-02"], phase: "upcoming" }),
      event({ tournamentId: "old", dates: ["2026-10-01"], phase: "completed" }),
    ];
    expect(pickGuestEvent(events)?.tournamentId).toBe("sooner");
  });

  it("falls back to the most recently completed event", () => {
    const events = [
      event({ tournamentId: "older", dates: ["2025-10-01"], phase: "completed" }),
      event({ tournamentId: "recent", dates: ["2026-10-01"], phase: "completed" }),
    ];
    expect(pickGuestEvent(events)?.tournamentId).toBe("recent");
  });
});

describe("guestEventFromPairings", () => {
  it("uses the published pairings header when the archive is unavailable", () => {
    expect(
      guestEventFromPairings({
        name: "Bamboo Tee",
        date: "2026-11-12",
        days: [
          { playDate: "2026-11-13" },
          { playDate: "2026-11-12" },
          { playDate: "2026-11-12" },
          { playDate: "" },
        ],
      }),
    ).toEqual({
      tournamentId: null,
      name: "Bamboo Tee",
      dates: ["2026-11-12", "2026-11-13"],
      phase: null,
    });
  });

  it("falls back to the single date and drops an unusable name or date", () => {
    expect(guestEventFromPairings({ name: "Bamboo Tee", date: "2026-11-12", days: [] })).toEqual({
      tournamentId: null,
      name: "Bamboo Tee",
      dates: ["2026-11-12"],
      phase: null,
    });
    expect(guestEventFromPairings({ name: "   ", date: "2026-11-12" })).toBeNull();
    expect(guestEventFromPairings({ name: "Bamboo Tee", date: "not-a-date" })?.dates).toEqual([]);
    expect(guestEventFromPairings(null)).toBeNull();
  });
});

describe("guest wording", () => {
  it("formats dates and names the phase or its absence", () => {
    expect(guestDatesLabel(["2026-11-12", "2026-11-13"], t)).toBe("Nov 12\u201313, 2026");
    expect(guestDatesLabel([], t)).toBe("Dates to be confirmed");
    expect(guestPhaseKey("live")).toBe("golfer.home.phaseLive");
    expect(guestPhaseKey("upcoming")).toBe("golfer.home.phaseUpcoming");
    expect(guestPhaseKey("completed")).toBe("golfer.home.phaseCompleted");
    expect(guestPhaseKey(null)).toBeNull();
  });

  it("points the four guest quick links at the public pages", () => {
    expect(GUEST_QUICK_LINKS.map((link) => link.href)).toEqual([
      "/pairings",
      "/course-guide",
      "/leaderboard",
      "/events?view=open",
    ]);
  });
});
