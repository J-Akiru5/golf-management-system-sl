import { describe, expect, it } from "vitest";
import { courseTotals, HOLES_ON_A_CARD, parseCourseHoles, unconfirmedCourseHoles } from "./holes";

/** Placeholder test holes, deliberately not the club's scorecard. */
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
    expect(HOLES_ON_A_CARD).toBe(18);
    expect(parsed.holes.map((hole) => hole.number)).toEqual(
      Array.from({ length: 18 }, (_, index) => index + 1),
    );
    expect(parsed.holes[17]).toEqual({ number: 18, par: 5, strokeIndex: 18 });
  });

  it("ignores fields the RPC does not return, such as yardages or map markers", () => {
    const holes = placeholderHoles().map((hole) => ({
      ...hole,
      yards: 433,
      latitude: 10.7,
      longitude: 122.5,
    }));
    const parsed = parseCourseHoles(confirmedPayload({ holes }));

    expect(parsed.status).toBe("confirmed");
    expect(parsed.holes[0]).toEqual({ number: 1, par: 4, strokeIndex: 1 });
    const serialised = JSON.stringify(parsed);
    expect(serialised).not.toContain("yards");
    expect(serialised).not.toContain("latitude");
    expect(serialised).not.toContain("longitude");
  });

  it("returns no holes or numbers when the event is not confirmed", () => {
    const parsed = parseCourseHoles(confirmedPayload({ confirmed: false }));

    expect(parsed).toEqual(unconfirmedCourseHoles("t-1"));
    expect(parsed.holes).toEqual([]);
    expect(parsed.courseName).toBeNull();
    const serialised = JSON.stringify(parsed);
    expect(serialised).not.toContain('"par"');
    expect(serialised).not.toContain("strokeIndex");
  });

  it("treats only a literal boolean true as confirmed", () => {
    expect(parseCourseHoles(confirmedPayload({ confirmed: "true" })).status).toBe("unconfirmed");
    expect(parseCourseHoles(confirmedPayload({ confirmed: 1 })).status).toBe("unconfirmed");
    expect(parseCourseHoles(confirmedPayload({ confirmed: null })).status).toBe("unconfirmed");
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

  it("rejects malformed hole rows", () => {
    for (const holes of [
      [null],
      ["hole"],
      [{ number: 1, par: 4 }],
      [{ number: 1, par: 4, strokeIndex: 1 }, ...placeholderHoles().slice(0, 17)],
    ]) {
      const parsed = parseCourseHoles(confirmedPayload({ holes }));
      expect(parsed.status).toBe("unconfirmed");
      expect(parsed.holes).toEqual([]);
    }
  });

  it("requires a non-empty course name for a confirmed payload", () => {
    expect(parseCourseHoles(confirmedPayload({ courseName: null })).status).toBe("unconfirmed");
    expect(parseCourseHoles(confirmedPayload({ courseName: "   " })).status).toBe("unconfirmed");
    expect(parseCourseHoles(confirmedPayload({ holes: null })).status).toBe("unconfirmed");
  });

  it("falls back to unconfirmed for null, arrays, strings, numbers and empty objects", () => {
    for (const value of [null, undefined, [], "confirmed", 42, {}, { confirmed: true }]) {
      const parsed = parseCourseHoles(value);
      expect(parsed.status).toBe("unconfirmed");
      expect(parsed.holes).toEqual([]);
      expect(parsed.courseName).toBeNull();
    }
  });

  it("keeps the tournament id from an unconfirmed payload when present, never a course name", () => {
    const parsed = parseCourseHoles({
      tournamentId: "t-9",
      courseName: "Hidden",
      confirmed: false,
      holes: placeholderHoles(),
    });
    expect(parsed).toEqual(unconfirmedCourseHoles("t-9"));
  });
});

describe("courseTotals", () => {
  it("derives OUT, IN and Total from the verified hole rows", () => {
    const holes = placeholderHoles();
    expect(courseTotals(holes)).toEqual({ out: 36, in: 37, total: 73 });

    const changed = holes.map((hole) => (hole.number === 18 ? { ...hole, par: 3 } : hole));
    expect(courseTotals(changed)).toEqual({ out: 36, in: 35, total: 71 });
  });

  it("uses empty totals for an empty list", () => {
    expect(courseTotals([])).toEqual({ out: 0, in: 0, total: 0 });
  });
});
