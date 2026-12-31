import { describe, expect, it } from "vitest";
import type { Tee } from "@/lib/routing";
import {
  buildLeaderboardSheet,
  formatPoints,
  type LeaderboardCell,
  type LeaderboardPair,
  type LeaderboardPlayer,
  orderPairs,
  pairTotal,
  playerTotal,
} from "./leaderboard-sheet";

/** The owner's example: index 30 works out to 34 on this tee, and plays off 30 under the cap. */
const BLUE: Tee = { id: "blue", name: "Men's Blue", courseRating: 69.6, slope: 130, par: 70 };

const cell = (points: number | null, session: "AM" | "PM" | null = null): LeaderboardCell => ({
  points,
  session,
});

function player(
  name: string,
  side: "member" | "guest",
  cells: LeaderboardCell[],
  index: number | null = 12.4,
  tee: Tee | null = BLUE,
): LeaderboardPlayer {
  return { playerId: name, name, side, index, tee, cells };
}

function pair(
  pairNumber: number,
  memberCells: LeaderboardCell[],
  guestCells: LeaderboardCell[],
): LeaderboardPair {
  return {
    pairNumber,
    className: "Class D",
    member: player("Member", "member", memberCells),
    guest: player("Guest", "guest", guestCells, 16.4),
  };
}

const ONE_DAY = [{ dayNumber: 1, label: "Day 1", dateLabel: "Nov 12" }];

function sheetFor(players: { member: LeaderboardPlayer; guest: LeaderboardPlayer }) {
  return buildLeaderboardSheet({
    eventName: "24th Bamboo Tee",
    asOf: "15 Nov 2026, 10:32 AM",
    maxIndex: 30,
    days: ONE_DAY,
    pairs: [{ pairNumber: 1, className: null, ...players }],
  });
}

describe("playerTotal", () => {
  it("adds only the days with a result", () => {
    expect(playerTotal([cell(32, "AM"), cell(null), cell(28, "PM")])).toBe(60);
  });

  it("keeps a zero as a real result", () => {
    expect(playerTotal([cell(0, "AM"), cell(4, "PM")])).toBe(4);
  });

  it("returns null when no day has a result", () => {
    expect(playerTotal([cell(null), cell(null)])).toBeNull();
  });
});

describe("pairTotal", () => {
  it("adds both partners", () => {
    expect(
      pairTotal({
        ...pair(1, [cell(30)], [cell(24)]),
        member: { ...pair(1, [], []).member, total: 30 },
        guest: { ...pair(1, [], []).guest, total: 24 },
      }),
    ).toBe(54);
  });

  it("counts one partner with a result and returns null when neither has one", () => {
    expect(
      pairTotal({
        ...pair(1, [], []),
        member: { ...pair(1, [], []).member, total: 30 },
        guest: { ...pair(1, [], []).guest, total: null },
      }),
    ).toBe(30);
    expect(
      pairTotal({
        ...pair(1, [], []),
        member: { ...pair(1, [], []).member, total: null },
        guest: { ...pair(1, [], []).guest, total: null },
      }),
    ).toBeNull();
  });
});

describe("orderPairs", () => {
  it("puts the highest team total first and the pair with no result last", () => {
    const low = { ...pair(3, [], []), teamTotal: 41 };
    const high = { ...pair(7, [], []), teamTotal: 68 };
    const none = { ...pair(2, [], []), teamTotal: null };
    expect(orderPairs([low, none, high]).map((item) => item.pairNumber)).toEqual([7, 3, 2]);
  });

  it("breaks equal totals by pair number", () => {
    const first = { ...pair(9, [], []), teamTotal: 60 };
    const second = { ...pair(4, [], []), teamTotal: 60 };
    expect(orderPairs([first, second]).map((item) => item.pairNumber)).toEqual([4, 9]);
  });
});

describe("buildLeaderboardSheet", () => {
  it("adds the player and team totals and orders the pairs", () => {
    const sheet = buildLeaderboardSheet({
      eventName: "24th Bamboo Tee",
      asOf: "15 Nov 2026, 10:32 AM",
      maxIndex: 30,
      days: [
        { dayNumber: 1, label: "Day 1", dateLabel: "Nov 12" },
        { dayNumber: 2, label: "Day 2", dateLabel: "Nov 13" },
      ],
      pairs: [
        pair(2, [cell(30, "AM"), cell(28, "PM")], [cell(20, "AM"), cell(22, "PM")]),
        pair(8, [cell(38, "AM"), cell(35, "AM")], [cell(30, "AM"), cell(31, "AM")]),
      ],
    });
    expect(sheet.pairs.map((item) => item.pairNumber)).toEqual([8, 2]);
    expect(sheet.pairs[0]?.teamTotal).toBe(134);
    expect(sheet.pairs[0]?.member.total).toBe(73);
    expect(sheet.pairs[0]?.guest.total).toBe(61);
    // 12.4 on the Blue tee is 14, and 16.4 is 18: nothing is capped at these indexes.
    expect(sheet.pairs[0]?.member.courseHandicap).toBe(14);
    expect(sheet.pairs[0]?.guest.courseHandicap).toBe(18);
  });
});

describe("the course handicap column", () => {
  it("is the tee's figure for a capped player, not the number the event scores with", () => {
    const sheet = sheetFor({
      member: player("Capped", "member", [cell(30)], 30),
      guest: player("Partner", "guest", [cell(24)], 12.4),
    });
    // Index 30 on Blue is 34 in the club's table; the playing handicap is held to 30.
    expect(sheet.pairs[0]?.member.courseHandicap).toBe(34);
    expect(sheet.pairs[0]?.guest.courseHandicap).toBe(14);
  });

  it("caps the index at the event maximum before converting, never the result", () => {
    const sheet = sheetFor({
      member: player("Over", "member", [cell(30)], 40),
      guest: player("Partner", "guest", [cell(24)], 12.4),
    });
    expect(sheet.pairs[0]?.member.courseHandicap).toBe(34);
  });

  it("prints a dash when the index or tee is missing, never a guess", () => {
    const sheet = sheetFor({
      member: player("No index", "member", [cell(30)], null),
      guest: player("No tee", "guest", [cell(24)], 12.4, null),
    });
    expect(sheet.pairs[0]?.member.courseHandicap).toBeNull();
    expect(sheet.pairs[0]?.guest.courseHandicap).toBeNull();
  });

  it("prints a dash when the event has not loaded a maximum", () => {
    const sheet = buildLeaderboardSheet({
      eventName: "24th Bamboo Tee",
      asOf: "15 Nov 2026, 10:32 AM",
      maxIndex: null,
      days: ONE_DAY,
      pairs: [
        {
          pairNumber: 1,
          className: null,
          member: player("Member", "member", [cell(30)], 12.4),
          guest: player("Guest", "guest", [cell(24)], 16.4),
        },
      ],
    });
    expect(sheet.pairs[0]?.member.courseHandicap).toBeNull();
  });
});

describe("formatPoints", () => {
  it("prints a dash for no result and keeps zero", () => {
    expect(formatPoints(null)).toBe("—");
    expect(formatPoints(0)).toBe("0");
    expect(formatPoints(32)).toBe("32");
  });
});
