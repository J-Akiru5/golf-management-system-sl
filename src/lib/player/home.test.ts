import { describe, expect, it } from "vitest";
import { t } from "@/lib/i18n/t";
import {
  eventDatesLabel,
  flightPartners,
  greetingLine,
  greetingPeriod,
  HOME_QUICK_LINKS,
  homeEntry,
  manilaHour,
  partnerRoleLabel,
  teeOffCardModel,
} from "./home";
import type { PortalEntry, PortalStart } from "./portal";

const start = (over: Partial<PortalStart> = {}): PortalStart => ({
  dayNumber: 1,
  hole: 10,
  wave: "A",
  time: "06:30",
  ...over,
});

const entry = (over: Partial<PortalEntry> = {}): PortalEntry => {
  const first = start();
  return {
    tournamentId: "event-1",
    eventName: "Bamboo Tee",
    eventDate: "2026-11-12",
    dates: ["2026-11-12", "2026-11-13"],
    startFormat: "shotgun",
    firstTeeTime: "06:30",
    state: "published",
    status: "ok",
    reasons: [],
    frozenIndex: 12.4,
    playingHandicap: 14,
    category: "Regular",
    tee: "White",
    flight: "Flight A",
    paymentStatus: "paid",
    published: true,
    start: first,
    starts: [first],
    scorecards: [],
    ...over,
  };
};

describe("greeting", () => {
  it("reads the hour in Manila time, not the phone's time zone", () => {
    expect(manilaHour(new Date("2026-12-31T23:30:00Z"))).toBe(7);
    expect(manilaHour(new Date("2026-12-31T16:00:00Z"))).toBe(0);
    expect(manilaHour(new Date("2026-12-31T06:30:00Z"))).toBe(14);
  });

  it("splits the day into morning, afternoon and evening", () => {
    expect(greetingPeriod(4)).toBe("evening");
    expect(greetingPeriod(5)).toBe("morning");
    expect(greetingPeriod(11)).toBe("morning");
    expect(greetingPeriod(12)).toBe("afternoon");
    expect(greetingPeriod(17)).toBe("afternoon");
    expect(greetingPeriod(18)).toBe("evening");
    expect(greetingPeriod(0)).toBe("evening");
    expect(greetingPeriod(-1)).toBe("evening");
  });

  it("names the player when known and stays a plain greeting otherwise", () => {
    expect(greetingLine(t, 8, "ANTONIO ALCANTARA")).toBe("Good morning, ANTONIO ALCANTARA");
    expect(greetingLine(t, 14, null)).toBe("Good afternoon");
    expect(greetingLine(t, 20, "  ")).toBe("Good evening");
  });
});

describe("homeEntry", () => {
  it("prefers today, then the next dated event, then the last played", () => {
    const past = entry({ tournamentId: "past", dates: ["2026-11-01"], eventDate: "2026-11-01" });
    const upcoming = entry({
      tournamentId: "next",
      dates: ["2026-11-20"],
      eventDate: "2026-11-20",
    });
    const today = entry({ tournamentId: "today", dates: ["2026-11-12"], eventDate: "2026-11-12" });
    expect(homeEntry({ entries: [past, upcoming, today] }, "2026-11-12")?.tournamentId).toBe(
      "today",
    );
    expect(homeEntry({ entries: [past, upcoming] }, "2026-11-12")?.tournamentId).toBe("next");
    expect(homeEntry({ entries: [past] }, "2026-11-12")?.tournamentId).toBe("past");
  });

  it("keeps an entry with no usable date instead of calling it no entries", () => {
    const undated = entry({
      tournamentId: "undated",
      dates: [],
      eventDate: null,
      start: null,
      starts: [],
      published: false,
    });
    expect(homeEntry({ entries: [undated] }, "2026-11-12")?.tournamentId).toBe("undated");
    expect(homeEntry({ entries: [] }, "2026-11-12")).toBeNull();
  });
});

describe("event dates", () => {
  it("formats a date range and shows the empty state when there are no dates", () => {
    expect(eventDatesLabel(entry(), t)).toBe("Nov 12\u201313, 2026");
    expect(eventDatesLabel(entry({ dates: [], eventDate: null }), t)).toBe("Dates to be confirmed");
  });
});

describe("teeOffCardModel", () => {
  it("shows the real tee time, starting hole, flight and class for a confirmed entry", () => {
    const model = teeOffCardModel(entry(), t);
    expect(model).toMatchObject({
      confirmed: true,
      tone: "ok",
      statusText: "Confirmed",
      timeText: "6:30 AM",
      timeIsEmpty: false,
      timeNote: null,
      startingHoleText: "Hole 10A",
      startingHoleIsEmpty: false,
      flightText: "Flight A",
      flightIsEmpty: false,
      classText: "Regular",
      classIsEmpty: false,
      reasons: [],
    });
  });

  it("never invents a time, hole, flight or class when the start is not published", () => {
    const model = teeOffCardModel(
      entry({
        status: "needs_review",
        published: false,
        start: null,
        starts: [],
        flight: null,
        category: null,
        reasons: ["Payment not recorded yet."],
      }),
      t,
    );
    expect(model).toMatchObject({
      confirmed: false,
      tone: "warn",
      statusText: "Being checked by the club",
      timeText: "Not out yet",
      timeIsEmpty: true,
      timeNote: "The club has not published your start yet.",
      startingHoleText: "Not listed yet",
      startingHoleIsEmpty: true,
      flightText: "Not listed yet",
      flightIsEmpty: true,
      classText: "Not listed yet",
      classIsEmpty: true,
      reasons: ["Payment not recorded yet."],
    });
  });

  it("says the group is not listed when the event is published without a start", () => {
    const model = teeOffCardModel(
      entry({ start: null, starts: [], flight: null, category: null }),
      t,
    );
    expect(model.timeText).toBe("Not listed yet");
    expect(model.timeNote).toBe("Your group is not on the published list. Ask the club.");
    expect(model.confirmed).toBe(true);
  });

  it("uses the two-tee wording and the ineligible status when the club cannot place the entry", () => {
    const model = teeOffCardModel(
      entry({
        startFormat: "two_tee",
        status: "ineligible",
        start: start({ hole: 1, wave: null }),
        reasons: ["No handicap on file."],
      }),
      t,
    );
    expect(model.startingHoleText).toBe("Tee 1");
    expect(model.confirmed).toBe(false);
    expect(model.tone).toBe("bad");
    expect(model.statusText).toBe("Cannot be placed in a group");
    expect(model.reasons).toEqual(["No handicap on file."]);
  });

  it("does not show a wave when the snapshot has none", () => {
    const model = teeOffCardModel(entry({ start: start({ hole: 7, wave: null }) }), t);
    expect(model.startingHoleText).toBe("Hole 7");
  });

  it("renders an empty card with no status badge when the player has no entry", () => {
    const model = teeOffCardModel(null, t);
    expect(model).toMatchObject({
      confirmed: false,
      statusText: null,
      timeText: "Not listed yet",
      timeIsEmpty: true,
      timeNote: null,
      startingHoleText: "Not listed yet",
      startingHoleIsEmpty: true,
      flightText: "Not listed yet",
      flightIsEmpty: true,
      classText: "Not listed yet",
      classIsEmpty: true,
      reasons: [],
    });
  });
});

describe("flightPartners", () => {
  const groups = [
    {
      startHole: 10,
      time: "06:30",
      players: ["Antonio Alcantara", "Benjamin Bautista", "Carlos Castillo"],
      playerIds: ["p1", "p2", "p3"],
    },
    {
      startHole: 10,
      time: "06:40",
      players: ["Someone Else"],
      playerIds: ["p9"],
    },
  ];

  it("lists the other players in the published group, with public photos and no invented role", () => {
    expect(
      flightPartners(
        groups,
        { name: "Antonio Alcantara", time: "06:30", hole: 10, id: "p1" },
        { p2: "club/ben.jpg", p9: "club/other.jpg" },
      ),
    ).toEqual([
      { name: "BENJAMIN BAUTISTA", photoPath: "club/ben.jpg", role: null },
      { name: "CARLOS CASTILLO", photoPath: null, role: null },
    ]);
  });

  it("matches the signed-in player by id even when the name casing differs", () => {
    expect(
      flightPartners(groups, { name: "antonio alcantara", time: "06:30", hole: 10, id: "p3" }),
    ).toEqual([
      { name: "ANTONIO ALCANTARA", photoPath: null, role: null },
      { name: "BENJAMIN BAUTISTA", photoPath: null, role: null },
    ]);
  });

  it("returns an empty list when the start or the group is missing", () => {
    expect(flightPartners(groups, { name: "Antonio Alcantara", time: null, hole: 10 })).toEqual([]);
    expect(
      flightPartners(groups, { name: "Antonio Alcantara", time: "06:30", hole: null }),
    ).toEqual([]);
    expect(flightPartners(groups, { name: "Antonio Alcantara", time: "07:00", hole: 10 })).toEqual(
      [],
    );
    expect(flightPartners([], { name: "Antonio Alcantara", time: "06:30", hole: 10 })).toEqual([]);
  });

  it("falls back to the matching start when the name is not in the snapshot", () => {
    expect(flightPartners(groups, { name: "Someone New", time: "06:40", hole: 10 })).toEqual([
      { name: "SOMEONE ELSE", photoPath: null, role: null },
    ]);
  });

  it("names the role or its empty state", () => {
    expect(partnerRoleLabel(t, "member")).toBe("Member");
    expect(partnerRoleLabel(t, "guest")).toBe("Guest");
    expect(partnerRoleLabel(t, null)).toBe("Member or guest not listed");
  });
});

describe("HOME_QUICK_LINKS", () => {
  it("points at the four golfer Home destinations", () => {
    expect(HOME_QUICK_LINKS.map((link) => link.href)).toEqual([
      "/my/course",
      "/my/score",
      "/my/leaderboard",
      "/my/schedule",
    ]);
  });
});
