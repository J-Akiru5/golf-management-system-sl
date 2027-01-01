import { describe, expect, it } from "vitest";
import {
  clubToday,
  dateRange,
  displayName,
  fmtTime,
  formatIsoDate,
  formatToPar,
  VENUE_LABEL,
} from "./format";

describe("displayName", () => {
  it("uppercases, tidies comma spacing and collapses spaces", () => {
    expect(displayName("Antonio Alcantara")).toBe("ANTONIO ALCANTARA");
    expect(displayName("  Lim ,  Apoy ")).toBe("LIM, APOY");
    expect(displayName("BRAGA,NONOY")).toBe("BRAGA, NONOY");
    expect(displayName("SEGOVIA,   FERNANDO   SIXTO,")).toBe("SEGOVIA, FERNANDO SIXTO");
  });
});

describe("fmtTime", () => {
  it("formats HH:MM and HH:MM:SS as 12-hour time", () => {
    expect(fmtTime("06:30")).toBe("6:30 AM");
    expect(fmtTime("06:42:00")).toBe("6:42 AM");
    expect(fmtTime("12:00")).toBe("12:00 PM");
    expect(fmtTime("00:05")).toBe("12:05 AM");
    expect(fmtTime("13:05")).toBe("1:05 PM");
  });

  it("returns null for missing or invalid clock text instead of guessing", () => {
    expect(fmtTime(null)).toBeNull();
    expect(fmtTime(undefined)).toBeNull();
    expect(fmtTime("")).toBeNull();
    expect(fmtTime("24:00")).toBeNull();
    expect(fmtTime("12:60")).toBeNull();
    expect(fmtTime("noon")).toBeNull();
  });
});

describe("formatIsoDate and dateRange", () => {
  it("formats single dates and ranges", () => {
    expect(formatIsoDate("2026-11-12")).toBe("Nov 12, 2026");
    expect(formatIsoDate("2026-11-12T00:00:00Z")).toBeNull();
    expect(formatIsoDate("2026-02-30")).toBeNull();
    expect(dateRange(["2026-11-12"])).toBe("Nov 12, 2026");
    expect(dateRange(["2026-11-12", "2026-11-15"])).toBe("Nov 12–15, 2026");
    expect(dateRange(["2026-11-30", "2026-12-02"])).toBe("Nov 30 – Dec 2, 2026");
    expect(dateRange(["2025-12-30", "2026-01-02"])).toBe("Dec 30, 2025 – Jan 2, 2026");
  });

  it("never invents dates from empty or malformed input", () => {
    expect(dateRange([])).toBe("Dates to be confirmed");
    expect(dateRange(["not-a-date", "2026-13-40"])).toBe("Dates to be confirmed");
    expect(dateRange(["2026-11-12", "nonsense"])).toBe("Nov 12, 2026");
  });
});

describe("formatToPar", () => {
  it("formats level, over, under and missing values", () => {
    expect(formatToPar(0)).toBe("E");
    expect(formatToPar(4)).toBe("+4");
    expect(formatToPar(-2)).toBe("-2");
    expect(formatToPar(null)).toBe("-");
  });
});

describe("clubToday", () => {
  it("reads the date in the club's time zone (UTC+8)", () => {
    expect(clubToday(new Date("2026-11-12T15:59:59Z"))).toBe("2026-11-12");
    expect(clubToday(new Date("2026-11-12T16:00:00Z"))).toBe("2026-11-13");
    expect(clubToday(new Date("2026-12-31T16:30:00Z"))).toBe("2027-01-01");
  });
});

describe("VENUE_LABEL", () => {
  it("names the club venue, matching the web public pages", () => {
    expect(VENUE_LABEL).toBe("Iloilo Golf and Country Club");
  });
});
