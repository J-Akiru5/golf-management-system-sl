import { describe, expect, it } from "vitest";
import {
  buildStartHoleInfo,
  courseTotals,
  EMPTY_START_INFO,
  groupStartsAt,
  parseCourseHoles,
  playerStartsAt,
  unconfirmedCourseHoles,
} from "./course-explorer";

/** Arbitrary placeholder test data, deliberately not the club's scorecard. */
const PLACEHOLDER_PARS = [4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 5];

const placeholderHoles = () =>
  PLACEHOLDER_PARS.map((par, index) => ({
    number: index + 1,
    par,
    strokeIndex: index + 1,
  }));

const confirmedPayload = (overrides: Record<string, unknown> = {}) => ({
  tournamentId: "t-1",
  courseName: "Placeholder Course",
  confirmed: true,
  holes: placeholderHoles(),
  ...overrides,
});

describe("parseCourseHoles", () => {
  it("accepts confirmed 18-hole data and sorts the rows by hole number", () => {
    const holes = placeholderHoles().reverse();
    const parsed = parseCourseHoles(confirmedPayload({ holes }));

    expect(parsed.status).toBe("confirmed");
    expect(parsed.confirmed).toBe(true);
    expect(parsed.courseName).toBe("Placeholder Course");
    expect(parsed.tournamentId).toBe("t-1");
    expect(parsed.holes).toHaveLength(18);
    expect(parsed.holes.map((hole) => hole.number)).toEqual(
      Array.from({ length: 18 }, (_, index) => index + 1),
    );
    expect(parsed.holes[17]).toEqual({ number: 18, par: 5, strokeIndex: 18 });
  });

  it("ignores fields the RPC does not return, such as yardages", () => {
    const holes = placeholderHoles().map((hole) => ({ ...hole, yards: 433 }));
    const parsed = parseCourseHoles(confirmedPayload({ holes }));

    expect(parsed.status).toBe("confirmed");
    expect(parsed.holes[0]).toEqual({ number: 1, par: 4, strokeIndex: 1 });
    expect(JSON.stringify(parsed)).not.toContain("yards");
  });

  it("returns no holes or numbers when the event is not confirmed", () => {
    const parsed = parseCourseHoles(confirmedPayload({ confirmed: false }));

    expect(parsed).toEqual(unconfirmedCourseHoles("t-1"));
    expect(parsed.holes).toEqual([]);
    expect(parsed.courseName).toBeNull();
    expect(JSON.stringify(parsed)).not.toContain('"par"');
    expect(JSON.stringify(parsed)).not.toContain("strokeIndex");
  });

  it("treats only a literal boolean true as confirmed", () => {
    expect(parseCourseHoles(confirmedPayload({ confirmed: "true" })).status).toBe("unconfirmed");
    expect(parseCourseHoles(confirmedPayload({ confirmed: 1 })).status).toBe("unconfirmed");
  });

  it("rejects 17 holes, a missing hole number and a number outside 1 to 18", () => {
    expect(
      parseCourseHoles(confirmedPayload({ holes: placeholderHoles().slice(0, 17) })).status,
    ).toBe("unconfirmed");

    const repeated = placeholderHoles();
    repeated[17] = { ...repeated[17]!, number: 1 };
    expect(parseCourseHoles(confirmedPayload({ holes: repeated })).status).toBe("unconfirmed");

    const shifted = placeholderHoles().map((hole) => ({
      ...hole,
      number: hole.number === 1 ? 19 : hole.number,
    }));
    expect(parseCourseHoles(confirmedPayload({ holes: shifted })).status).toBe("unconfirmed");
  });

  it("rejects a par outside 3 to 6 or not a whole number", () => {
    for (const par of [2, 7, 4.5, "4", null]) {
      const holes = placeholderHoles();
      holes[0] = { ...holes[0]!, par: par as number };
      const parsed = parseCourseHoles(confirmedPayload({ holes }));
      expect(parsed.status, `par ${String(par)}`).toBe("unconfirmed");
      expect(parsed.holes).toEqual([]);
    }
  });

  it("rejects a repeated stroke index, an out-of-range stroke index and a missing one", () => {
    const repeated = placeholderHoles();
    repeated[17] = { ...repeated[17]!, strokeIndex: 17 };
    expect(parseCourseHoles(confirmedPayload({ holes: repeated })).status).toBe("unconfirmed");

    const outOfRange = placeholderHoles();
    outOfRange[0] = { ...outOfRange[0]!, strokeIndex: 19 };
    expect(parseCourseHoles(confirmedPayload({ holes: outOfRange })).status).toBe("unconfirmed");

    const missing = placeholderHoles();
    missing[4] = { ...missing[4]!, strokeIndex: null as unknown as number };
    expect(parseCourseHoles(confirmedPayload({ holes: missing })).status).toBe("unconfirmed");
  });

  it("requires a non-empty course name for a confirmed payload", () => {
    expect(parseCourseHoles(confirmedPayload({ courseName: null })).status).toBe("unconfirmed");
    expect(parseCourseHoles(confirmedPayload({ courseName: "   " })).status).toBe("unconfirmed");
    expect(parseCourseHoles(confirmedPayload({ holes: null })).status).toBe("unconfirmed");
  });

  it("falls back to unconfirmed for null, arrays, strings and empty objects", () => {
    for (const value of [null, undefined, [], "confirmed", 42, {}]) {
      const parsed = parseCourseHoles(value);
      expect(parsed.status).toBe("unconfirmed");
      expect(parsed.holes).toEqual([]);
    }
  });
});

describe("courseTotals", () => {
  it("derives OUT, IN and Total from the hole rows", () => {
    const holes = placeholderHoles();
    expect(courseTotals(holes)).toEqual({ out: 36, in: 37, total: 73 });

    // Totals are computed, never hardcoded: one changed par moves both IN and Total.
    const changed = holes.map((hole) => (hole.number === 18 ? { ...hole, par: 3 } : hole));
    expect(courseTotals(changed)).toEqual({ out: 36, in: 35, total: 71 });
  });

  it("uses empty totals for an empty list", () => {
    expect(courseTotals([])).toEqual({ out: 0, in: 0, total: 0 });
  });
});

describe("buildStartHoleInfo", () => {
  it("is the empty, not-published state with no groups and no player starts", () => {
    expect(buildStartHoleInfo({})).toEqual(EMPTY_START_INFO);
    expect(buildStartHoleInfo({ groups: null, playerStarts: null })).toEqual({
      drawPublished: false,
      startHoles: [],
      playerStarts: [],
    });
  });

  it("counts published groups by start hole and ignores invalid hole numbers", () => {
    const info = buildStartHoleInfo({
      groups: [
        { startHole: 10 },
        { startHole: 1 },
        { startHole: 1 },
        { startHole: 0 },
        { startHole: 19 },
        { startHole: 7.5 },
      ],
    });

    expect(info.drawPublished).toBe(true);
    expect(info.startHoles).toEqual([
      { hole: 1, groups: 2 },
      { hole: 10, groups: 1 },
    ]);
    expect(groupStartsAt(info, 1)).toBe(2);
    expect(groupStartsAt(info, 10)).toBe(1);
    expect(groupStartsAt(info, 2)).toBe(0);
  });

  it("uses the player's own starts only when the entry is published", () => {
    const playerStarts = [
      { hole: 10, dayNumber: 2, time: "12:30" },
      { hole: 1, dayNumber: 1, time: "07:00" },
      { hole: null, dayNumber: 1, time: "08:00" },
      { hole: 20, dayNumber: 1, time: "08:00" },
    ];

    expect(buildStartHoleInfo({ playerStarts }).playerStarts).toEqual([]);
    expect(buildStartHoleInfo({ playerStarts, entryPublished: false }).playerStarts).toEqual([]);

    const published = buildStartHoleInfo({ playerStarts, entryPublished: true });
    expect(published.playerStarts).toEqual([
      { hole: 1, dayNumber: 1, time: "07:00" },
      { hole: 10, dayNumber: 2, time: "12:30" },
    ]);
    expect(playerStartsAt(published, 10)).toEqual([{ hole: 10, dayNumber: 2, time: "12:30" }]);
    expect(playerStartsAt(published, 3)).toEqual([]);
  });

  it("keeps the player's published start when the public draw is not available", () => {
    const info = buildStartHoleInfo({
      groups: null,
      entryPublished: true,
      playerStarts: [{ hole: 10, dayNumber: 1, time: "07:00" }],
    });
    expect(info.drawPublished).toBe(false);
    expect(info.playerStarts).toHaveLength(1);
  });
});
