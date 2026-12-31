import { describe, expect, it } from "vitest";
import type { PublicPairings, PublicPlayerProfile } from "@/lib/data/types";
import { buildCalendarFile } from "./calendar";
import type { PortalEntry, PortalStart } from "./portal";
import {
  contactTournamentHref,
  defaultScheduleDayNumber,
  flightPartners,
  nextScheduleTabId,
  partnerMessageKey,
  SCHEDULE_TABS,
  scheduleCalendarStart,
  scheduleDays,
  scheduleGaps,
  schedulePanelDomId,
  scheduleTabDomId,
  scheduleTabLabelKey,
  toScheduleEntry,
  venueMapUrl,
} from "./schedule";

const start = (over: Partial<PortalStart> = {}): PortalStart => ({
  dayNumber: 1,
  hole: 10,
  wave: null,
  time: "06:30",
  ...over,
});

const portalEntry = (over: Partial<PortalEntry> = {}): PortalEntry => ({
  tournamentId: "11111111-1111-4111-8111-111111111111",
  eventName: "Bamboo Tee",
  eventDate: "2026-11-12",
  dates: ["2026-11-12", "2026-11-13"],
  startFormat: "shotgun",
  firstTeeTime: "06:30",
  state: "published",
  status: "ok",
  reasons: [],
  frozenIndex: 12.4,
  playingHandicap: 13,
  category: "Regular",
  tee: "White",
  flight: "Flight A",
  paymentStatus: "paid",
  published: true,
  start: start(),
  starts: [start()],
  scorecards: [],
  ...over,
});

const pairings = (groups: PublicPairings["groups"]): PublicPairings => ({
  tournamentName: "Bamboo Tee",
  dateLabel: "Thursday, November 12, 2026",
  startFormat: "shotgun",
  firstTeeTime: "06:30",
  groups,
});

describe("schedule tabs", () => {
  it("names My Flight and Tournament Draw with stable ids", () => {
    expect(SCHEDULE_TABS.map((tab) => tab.id)).toEqual(["flight", "draw"]);
    expect(SCHEDULE_TABS.map((tab) => tab.labelKey)).toEqual([
      "golfer.schedule.tabFlight",
      "golfer.schedule.tabDraw",
    ]);
    expect(scheduleTabLabelKey("flight")).toBe("golfer.schedule.tabFlight");
    expect(scheduleTabLabelKey("draw")).toBe("golfer.schedule.tabDraw");
    expect(scheduleTabDomId("flight")).toBe("schedule-tab-flight");
    expect(schedulePanelDomId("draw")).toBe("schedule-panel-draw");
    expect(scheduleTabDomId("draw", "guest")).toBe("guest-tab-draw");
  });

  it("moves between tabs with the arrow keys, Home and End, wrapping at the ends", () => {
    expect(nextScheduleTabId("flight", "ArrowRight")).toBe("draw");
    expect(nextScheduleTabId("draw", "ArrowRight")).toBe("flight");
    expect(nextScheduleTabId("flight", "ArrowLeft")).toBe("draw");
    expect(nextScheduleTabId("draw", "ArrowLeft")).toBe("flight");
    expect(nextScheduleTabId("draw", "Home")).toBe("flight");
    expect(nextScheduleTabId("flight", "End")).toBe("draw");
    expect(nextScheduleTabId("flight", "Enter")).toBeNull();
    expect(nextScheduleTabId("draw", "a")).toBeNull();
  });
});

describe("schedule days and assignment", () => {
  it("keeps only the schedule fields from the portal entry", () => {
    const entry = toScheduleEntry(portalEntry({ scorecards: [] }));
    expect(entry.eventName).toBe("Bamboo Tee");
    expect(entry.flight).toBe("Flight A");
    expect(entry.start).toEqual(start());
    expect(Object.keys(entry).sort()).toEqual(
      [
        "category",
        "dates",
        "eventDate",
        "eventName",
        "firstTeeTime",
        "flight",
        "playingHandicap",
        "published",
        "start",
        "startFormat",
        "starts",
        "tee",
        "tournamentId",
      ].sort(),
    );
  });

  it("shows each dated day honestly and never moves a start to another day", () => {
    const entry = toScheduleEntry(portalEntry());
    const days = scheduleDays(entry, "2026-11-12");
    expect(days).toHaveLength(2);
    expect(days[0]).toMatchObject({
      dayNumber: 1,
      date: "2026-11-12",
      dateText: "Thu, Nov 12",
      isToday: true,
      hasStart: true,
      time: "06:30",
      hole: 10,
      session: "AM",
    });
    expect(days[1]).toMatchObject({
      dayNumber: 2,
      date: "2026-11-13",
      hasStart: false,
      time: null,
      hole: null,
      session: null,
    });
  });

  it("keeps published starts when the event has no dates, without inventing a date", () => {
    const entry = toScheduleEntry(
      portalEntry({
        dates: [],
        eventDate: null,
        start: start({ time: "12:30", hole: null }),
        starts: [start({ time: "12:30", hole: null })],
      }),
    );
    const days = scheduleDays(entry, "2026-11-12");
    expect(days).toHaveLength(1);
    expect(days[0]).toMatchObject({
      dayNumber: 1,
      date: "",
      dateText: "",
      hasStart: true,
      time: "12:30",
      hole: null,
      session: "PM",
    });
  });

  it("opens on today with a start, else the first day with a start, else today, else the first", () => {
    const entry = toScheduleEntry(portalEntry());
    const days = scheduleDays(entry, "2026-11-13");
    expect(defaultScheduleDayNumber(days, "2026-11-13")).toBe(1);
    expect(defaultScheduleDayNumber(days, "2026-11-12")).toBe(1);
    const none = scheduleDays(
      toScheduleEntry(portalEntry({ starts: [], start: null })),
      "2026-11-13",
    );
    expect(defaultScheduleDayNumber(none, "2026-11-13")).toBe(2);
    expect(defaultScheduleDayNumber([], "2026-11-13")).toBeNull();
  });

  it("reports every missing assignment field instead of inventing one", () => {
    const entry = toScheduleEntry(portalEntry());
    const day = scheduleDays(entry, "2026-11-12")[0] ?? null;
    expect(scheduleGaps(entry, day, "IGCC, Santa Barbara, Iloilo")).toEqual({
      teeTime: false,
      hole: false,
      flight: false,
      category: false,
      venue: false,
    });

    const partialDay = { hasStart: true, time: "06:30", hole: null };
    expect(scheduleGaps(entry, partialDay, null)).toEqual({
      teeTime: false,
      hole: true,
      flight: false,
      category: false,
      venue: true,
    });

    const noStart = { hasStart: false, time: null, hole: null };
    expect(scheduleGaps(entry, noStart, "  ")).toEqual({
      teeTime: true,
      hole: true,
      flight: false,
      category: false,
      venue: true,
    });

    const bare = toScheduleEntry(portalEntry({ flight: "", category: null }));
    expect(scheduleGaps(bare, null, null)).toEqual({
      teeTime: true,
      hole: true,
      flight: true,
      category: true,
      venue: true,
    });
    expect(scheduleGaps(null, day, null)).toEqual({
      teeTime: true,
      hole: true,
      flight: true,
      category: true,
      venue: true,
    });
  });
});

describe("flight partners", () => {
  const player = { id: "p1", name: "Antonio Alcantara" };
  const day = { dayNumber: 1, hasStart: true, time: "06:30", hole: 10 };

  it("returns the other players in the matching published group, with only public context", () => {
    const draw = pairings([
      {
        number: 3,
        startHole: 10,
        time: "06:30",
        flight: "Flight A",
        dayNumber: 1,
        players: [
          { id: "p1", name: "ANTONIO ALCANTARA", photoPath: null },
          { id: "p2", name: "BENJAMIN BAUTISTA", photoPath: "club/p2.jpg" },
          { id: null, name: "CARLOS CASTILLO", photoPath: null },
        ],
      },
      {
        number: 4,
        startHole: 10,
        time: "06:30",
        flight: "Flight A",
        dayNumber: 2,
        players: [{ id: "p9", name: "OTHER DAY PLAYER", photoPath: null }],
      },
    ]);
    const publicPlayers: PublicPlayerProfile[] = [
      {
        id: "p2",
        name: "BENJAMIN BAUTISTA",
        homeCourse: null,
        index: 8.7,
        category: "Regular",
        flight: "Flight A",
      },
    ];
    const state = flightPartners({
      pairings: draw,
      player,
      day,
      programmePlayers: publicPlayers,
    });
    expect(state).toEqual({
      status: "ready",
      groupNumber: 3,
      partners: [
        {
          id: "p2",
          name: "BENJAMIN BAUTISTA",
          photoPath: "club/p2.jpg",
          role: null,
          flight: "Flight A",
          index: 8.7,
        },
        {
          id: null,
          name: "CARLOS CASTILLO",
          photoPath: null,
          role: null,
          flight: "Flight A",
          index: null,
        },
      ],
    });
    expect(partnerMessageKey(state)).toBeNull();
  });

  it("matches by name when old snapshots carry no player ids", () => {
    const draw = pairings([
      {
        number: 1,
        startHole: 10,
        time: "06:30",
        flight: "Flight A",
        players: [
          { id: null, name: "ANTONIO ALCANTARA", photoPath: null },
          { id: null, name: "BENJAMIN BAUTISTA", photoPath: null },
        ],
      },
    ]);
    const state = flightPartners({ pairings: draw, player, day });
    expect(state.status).toBe("ready");
    if (state.status === "ready") {
      expect(state.partners.map((partner) => partner.name)).toEqual(["BENJAMIN BAUTISTA"]);
    }
  });

  it("names each empty reason: no entry, no start, no draw, not in draw, or alone", () => {
    const noEntry = flightPartners({ pairings: null, player: null, day: null });
    expect(noEntry).toEqual({ status: "no-entry" });
    expect(partnerMessageKey(noEntry)).toBe("golfer.schedule.partnersNoEntry");

    const noStart = flightPartners({
      pairings: pairings([]),
      player,
      day: { dayNumber: 1, hasStart: true, time: null, hole: 10 },
    });
    expect(noStart).toEqual({ status: "no-start" });
    expect(partnerMessageKey(noStart)).toBe("golfer.schedule.partnersNoStart");

    const noDraw = flightPartners({ pairings: null, player, day });
    expect(noDraw).toEqual({ status: "no-draw" });
    expect(partnerMessageKey(noDraw)).toBe("golfer.schedule.partnersNoDraw");

    const notInDraw = flightPartners({
      pairings: pairings([
        {
          number: 1,
          startHole: 1,
          time: "06:30",
          flight: "Flight A",
          players: [{ id: "x", name: "SOMEONE ELSE", photoPath: null }],
        },
      ]),
      player,
      day,
    });
    expect(notInDraw).toEqual({ status: "not-in-draw" });
    expect(partnerMessageKey(notInDraw)).toBe("golfer.schedule.partnersNotInDraw");

    const alone = flightPartners({
      pairings: pairings([
        {
          number: 1,
          startHole: 10,
          time: "06:30",
          flight: "Flight A",
          players: [{ id: "p1", name: "ANTONIO ALCANTARA", photoPath: null }],
        },
      ]),
      player,
      day,
    });
    expect(alone).toEqual({ status: "alone", groupNumber: 1 });
    expect(partnerMessageKey(alone)).toBe("golfer.schedule.partnersNone");
  });

  it("returns nothing when two groups share the start and neither names the player", () => {
    const draw = pairings([
      {
        number: 1,
        startHole: 10,
        time: "06:30",
        flight: "Flight A",
        players: [{ id: "x", name: "SOMEONE ELSE", photoPath: null }],
      },
      {
        number: 2,
        startHole: 10,
        time: "06:30",
        flight: "Flight A",
        players: [{ id: "y", name: "ANOTHER PLAYER", photoPath: null }],
      },
    ]);
    expect(flightPartners({ pairings: draw, player, day })).toEqual({ status: "not-in-draw" });
  });
});

describe("schedule actions", () => {
  const now = new Date("2026-11-08T22:00:00Z");

  it("builds a calendar file from the real date, time and venue", () => {
    const calendar = scheduleCalendarStart({
      title: "Bamboo Tee",
      date: "2026-11-12",
      time: "06:30",
      venue: "Iloilo Golf & Country Club",
      holeLabel: "Hole 10",
      flight: "Flight A",
      category: "Regular",
    });
    expect(calendar).not.toBeNull();
    const ics = buildCalendarFile(calendar ?? { title: "", date: "", time: "" }, now);
    expect(ics).toContain("DTSTART;TZID=Asia/Manila:20261112T063000");
    expect(ics).toContain("DTEND;TZID=Asia/Manila:20261112T103000");
    expect(ics).toContain("LOCATION:Iloilo Golf & Country Club");
    expect(ics).toContain("DESCRIPTION:Hole 10 · Flight A · Regular");
  });

  it("escapes commas, semicolons and newlines in the title, venue and description", () => {
    const calendar = scheduleCalendarStart({
      title: "Bamboo Tee, Day 1; Final",
      date: "2026-11-12",
      time: "12:30",
      venue: "IGCC, Sta. Barbara; Iloilo\nPhilippines",
      holeLabel: "Hole 10; Tee A",
      flight: "Flight A, B",
      category: null,
    });
    const ics = buildCalendarFile(calendar ?? { title: "", date: "", time: "" }, now);
    expect(ics).toContain("SUMMARY:Bamboo Tee\\, Day 1\\; Final");
    expect(ics).toContain("LOCATION:IGCC\\, Sta. Barbara\\; Iloilo\\nPhilippines");
    expect(ics).toContain("DESCRIPTION:Hole 10\\; Tee A · Flight A\\, B");
  });

  it("falls back to the starting hole when no venue exists, and refuses missing start data", () => {
    const calendar = scheduleCalendarStart({
      title: "Bamboo Tee",
      date: "2026-11-12",
      time: "07:00",
      venue: null,
      holeLabel: "Tee 1",
      flight: null,
      category: null,
    });
    const ics = buildCalendarFile(calendar ?? { title: "", date: "", time: "" }, now);
    expect(ics).toContain("LOCATION:Tee 1");
    expect(ics).toContain("DESCRIPTION:Tee 1");

    const bare = scheduleCalendarStart({
      title: "Bamboo Tee",
      date: "2026-11-12",
      time: "07:00",
    });
    const bareIcs = buildCalendarFile(bare ?? { title: "", date: "", time: "" }, now);
    expect(bareIcs).not.toContain("\r\nLOCATION:");
    expect(bareIcs).not.toContain("\r\nDESCRIPTION:");

    expect(
      scheduleCalendarStart({
        title: "Bamboo Tee",
        date: null,
        time: "06:30",
        venue: "IGCC",
      }),
    ).toBeNull();
    expect(
      scheduleCalendarStart({
        title: "Bamboo Tee",
        date: "2026-11-12",
        time: null,
        venue: "IGCC",
      }),
    ).toBeNull();
    expect(scheduleCalendarStart({ title: " ", date: "2026-11-12", time: "06:30" })).toBeNull();
  });

  it("only builds a map link when a venue or address exists", () => {
    expect(venueMapUrl(null)).toBeNull();
    expect(venueMapUrl("   ")).toBeNull();
    const url = venueMapUrl("Iloilo Golf & Country Club, Sta. Barbara");
    expect(url).toBe(
      "https://www.google.com/maps/search/?api=1&query=Iloilo%20Golf%20%26%20Country%20Club%2C%20Sta.%20Barbara",
    );
  });

  it("opens the existing feedback path with the source page and public event, and falls back", () => {
    expect(
      contactTournamentHref({
        from: "/my/schedule",
        tournamentId: "11111111-1111-4111-8111-111111111111",
      }),
    ).toBe("/feedback?from=%2Fmy%2Fschedule&event=11111111-1111-4111-8111-111111111111");
    expect(contactTournamentHref({ from: "/my/schedule", tournamentId: "demo-event" })).toBe(
      "/feedback?from=%2Fmy%2Fschedule",
    );
    expect(contactTournamentHref({ from: "//evil.example", tournamentId: null })).toBe("/feedback");
    expect(contactTournamentHref()).toBe("/feedback?from=%2Fmy%2Fschedule");
  });
});
