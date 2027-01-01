import { describe, expect, it } from "vitest";
import { activeRoundFor, hasActiveRound } from "./active-round";
import type { PortalEntry, PortalStart } from "./portal";

const start = (over: Partial<PortalStart> = {}): PortalStart => ({
  dayNumber: 1,
  hole: 10,
  wave: null,
  time: "06:30",
  ...over,
});

const entry = (over: Partial<PortalEntry> = {}): PortalEntry => {
  const first = start();
  return {
    tournamentId: "event-1",
    eventName: "Event",
    eventDate: "2026-11-12",
    dates: ["2026-11-12"],
    startFormat: "shotgun",
    firstTeeTime: "06:30",
    state: "published",
    status: "ok",
    reasons: [],
    frozenIndex: 12.4,
    playingHandicap: 14,
    category: null,
    tee: null,
    flight: null,
    paymentStatus: "paid",
    published: true,
    start: first,
    starts: [first],
    scorecards: [],
    ...over,
  };
};

describe("activeRoundFor", () => {
  it("finds today's published round and its start", () => {
    const round = activeRoundFor([entry()], "2026-11-12");
    expect(round).toMatchObject({
      date: "2026-11-12",
      dayNumber: 1,
      start: { hole: 10, time: "06:30" },
    });
  });

  it("is null on any other day", () => {
    expect(activeRoundFor([entry()], "2026-11-13")).toBeNull();
    expect(hasActiveRound([entry()], "2026-11-11")).toBe(false);
  });

  it("requires a published, confirmed entry", () => {
    expect(activeRoundFor([entry({ published: false })], "2026-11-12")).toBeNull();
    expect(activeRoundFor([entry({ status: "needs_review" })], "2026-11-12")).toBeNull();
    expect(activeRoundFor([entry({ status: "ineligible" })], "2026-11-12")).toBeNull();
  });

  it("requires a published start for today", () => {
    expect(activeRoundFor([entry({ start: null, starts: [] })], "2026-11-12")).toBeNull();
  });

  it("accepts a legacy payload with only the single start object", () => {
    const first = start();
    const round = activeRoundFor([entry({ start: first, starts: [] })], "2026-11-12");
    expect(round?.dayNumber).toBe(1);
  });

  it("uses the start for the matching day of a multi-day event", () => {
    const dayOne = start({ dayNumber: 1, hole: 10, time: "06:30" });
    const dayTwo = start({ dayNumber: 2, hole: 1, time: "07:00" });
    const multi = entry({
      dates: ["2026-11-12", "2026-11-13"],
      start: dayOne,
      starts: [dayOne, dayTwo],
    });
    expect(activeRoundFor([multi], "2026-11-12")).toMatchObject({
      dayNumber: 1,
      start: { hole: 10 },
    });
    expect(activeRoundFor([multi], "2026-11-13")).toMatchObject({
      dayNumber: 2,
      start: { hole: 1 },
    });
  });

  it("does not borrow day 1's start for a later playing day with no start", () => {
    const onlyDayOne = entry({ dates: ["2026-11-12", "2026-11-13"] });
    expect(activeRoundFor([onlyDayOne], "2026-11-13")).toBeNull();
  });

  it("does not borrow a later day's start for an earlier playing day", () => {
    const dayTwo = start({ dayNumber: 2, hole: 1, time: "07:00" });
    const onlyDayTwo = entry({
      dates: ["2026-11-12", "2026-11-13"],
      start: dayTwo,
      starts: [dayTwo],
    });
    expect(activeRoundFor([onlyDayTwo], "2026-11-12")).toBeNull();
    expect(activeRoundFor([onlyDayTwo], "2026-11-13")).toMatchObject({
      dayNumber: 2,
      start: { hole: 1 },
    });
  });

  it("keeps the round active all playing day, even with a published card", () => {
    const withCard = entry({
      scorecards: [
        {
          roundId: "round-1",
          dayNumber: 1,
          playDate: "2026-11-12",
          state: "final",
          version: 1,
          publishedAt: null,
          playingHandicap: 14,
          courseHandicap: 15,
          grossStrokes: 82,
          netStrokes: 68,
          grossPoints: 30,
          netPoints: 38,
          holesCounted: 18,
          holesTotal: 18,
          holes: [],
        },
      ],
    });
    expect(hasActiveRound([withCard], "2026-11-12")).toBe(true);
  });

  it("skips an unanswered entry and finds another round played today", () => {
    const entries = [
      entry({ tournamentId: "unpublished", published: false }),
      entry({ tournamentId: "today" }),
    ];
    expect(activeRoundFor(entries, "2026-11-12")?.entry.tournamentId).toBe("today");
  });
});
