import { describe, expect, it } from "vitest";
import {
  buildTeamLeaderboard,
  leaderboardGate,
  leaderboardStatus,
  type PublicTeamLeaderboardData,
  type PublicTeamPlayerRow,
  type PublicTeamStanding,
  parsePublicTeamLeaderboard,
  rankTeams,
  topTeams,
} from "./leaderboard";
import { parsePublicReleaseState } from "./release";

const roundOne = {
  roundId: "r1",
  dayNumber: 1,
  playDate: "2026-11-12",
  state: "final" as const,
  version: 1,
  publishedAt: "2026-11-12T10:00:00Z",
};

const roundTwo = {
  roundId: "r2",
  dayNumber: 2,
  playDate: "2026-11-13",
  state: "final" as const,
  version: 1,
  publishedAt: "2026-11-13T10:00:00Z",
};

function row(
  over: Partial<PublicTeamPlayerRow> & {
    playerId: string;
    playerName: string;
    pairKey: string;
  },
): PublicTeamPlayerRow {
  return {
    ...roundOne,
    side: null,
    flightName: "Class A",
    categoryName: "Regular",
    pairNumber: 1,
    grossStrokes: 80,
    netStrokes: 72,
    grossPoints: 30,
    netPoints: 38,
    holesCounted: 18,
    holesTotal: 18,
    parTotal: 72,
    ...over,
  };
}

function data(rows: PublicTeamPlayerRow[] = []): PublicTeamLeaderboardData {
  return {
    tournamentId: "t1",
    eventName: "Bamboo Tee",
    tieBreak: {
      name: "IGCC countback",
      procedure: "Net team points on holes 16-18, then 13-15, then lots.",
      version: "1",
    },
    rounds: [roundOne, roundTwo],
    rows,
  };
}

describe("parsePublicTeamLeaderboard", () => {
  it("keeps the published rows and rounds, sorted and normalised", () => {
    const parsed = parsePublicTeamLeaderboard({
      tournamentId: "t1",
      eventName: "Bamboo Tee",
      tieBreak: { name: "IGCC", procedure: "Holes 16-18", version: "1" },
      rounds: [roundTwo, roundOne],
      rows: [
        row({ ...roundTwo, playerId: "b", playerName: "Bea", pairKey: "pair:1" }),
        row({ playerId: "a", playerName: "Ana", pairKey: "pair:1" }),
      ],
    });

    expect(parsed?.rounds.map((item) => item.dayNumber)).toEqual([1, 2]);
    expect(parsed?.rows).toHaveLength(2);
    expect(parsed?.rows[0]?.playerName).toBe("ANA");
    expect(parsed?.rows[1]?.playerName).toBe("BEA");
    expect(parsed?.tieBreak?.procedure).toBe("Holes 16-18");
  });

  it("returns null for a missing or malformed payload", () => {
    expect(parsePublicTeamLeaderboard(null)).toBeNull();
    expect(parsePublicTeamLeaderboard(undefined)).toBeNull();
    expect(parsePublicTeamLeaderboard([])).toBeNull();
    expect(parsePublicTeamLeaderboard("held")).toBeNull();
    expect(parsePublicTeamLeaderboard({ rounds: [], rows: "nope" })).toBeNull();
    expect(parsePublicTeamLeaderboard({ rounds: "nope", rows: [] })).toBeNull();
  });

  it("drops malformed rows and rounds instead of guessing numbers", () => {
    const parsed = parsePublicTeamLeaderboard({
      tournamentId: "t1",
      eventName: "Bamboo Tee",
      tieBreak: { name: "IGCC" },
      rounds: [{}, roundOne, { ...roundTwo, state: "live" }],
      rows: [
        {},
        row({ playerId: "a", playerName: "Ana", pairKey: "pair:1", grossPoints: null }),
        row({ playerId: "", playerName: "No Id", pairKey: "pair:1" }),
        row({ playerId: "c", playerName: "No Pair", pairKey: "" }),
      ],
    });
    expect(parsed).toEqual({
      tournamentId: "t1",
      eventName: "Bamboo Tee",
      tieBreak: null,
      rounds: [roundOne],
      rows: [
        expect.objectContaining({
          playerId: "a",
          playerName: "ANA",
          grossPoints: null,
          netPoints: 38,
        }),
      ],
    });
    expect(parsed?.rows).toHaveLength(1);
    expect(parsePublicTeamLeaderboard({ rounds: [{}], rows: [] })).toEqual({
      tournamentId: null,
      eventName: null,
      tieBreak: null,
      rounds: [],
      rows: [],
    });
  });
});

describe("buildTeamLeaderboard", () => {
  it("adds both partners across every published round", () => {
    const rows = [
      row({ playerId: "a", playerName: "Ana", pairKey: "pair:1" }),
      row({ playerId: "b", playerName: "Ben", pairKey: "pair:1" }),
      row({ ...roundTwo, playerId: "a", playerName: "Ana", pairKey: "pair:1" }),
      row({ ...roundTwo, playerId: "b", playerName: "Ben", pairKey: "pair:1" }),
    ];
    const { teams, unpaired } = buildTeamLeaderboard(data(rows));

    expect(unpaired).toBe(0);
    expect(teams).toHaveLength(1);
    expect(teams[0]).toMatchObject({
      name: "Ana / Ben",
      pairNumber: 1,
      holesCounted: 36,
      holesTotal: 36,
      grossStrokes: 320,
      netStrokes: 288,
      grossPoints: 120,
      netPoints: 152,
      roundsCounted: 2,
      rank: 1,
      tied: false,
    });
    expect(teams[0]?.toPar).toBe("+32");
  });

  it("puts the member before the guest when the rows carry a side", () => {
    const rows = [
      row({ playerId: "b", playerName: "Ben", pairKey: "pair:1", side: "guest" }),
      row({ playerId: "a", playerName: "Ana", pairKey: "pair:1", side: "member" }),
    ];
    const team = buildTeamLeaderboard(data(rows)).teams[0];

    expect(team?.memberName).toBe("Ana");
    expect(team?.guestName).toBe("Ben");
    expect(team?.playerNames).toEqual(["Ana", "Ben"]);
  });

  it("keeps each partner's own points and still totals the team when a partner picked up", () => {
    const rows = [
      row({
        playerId: "a",
        playerName: "Ana",
        pairKey: "pair:1",
        side: "member",
        grossStrokes: null,
        netStrokes: null,
        grossPoints: 20,
        netPoints: 31,
      }),
      row({
        ...roundTwo,
        playerId: "a",
        playerName: "Ana",
        pairKey: "pair:1",
        side: "member",
        grossPoints: 22,
        netPoints: 30,
      }),
      row({
        playerId: "b",
        playerName: "Ben",
        pairKey: "pair:1",
        side: "guest",
        grossPoints: 11,
        netPoints: 33,
      }),
      row({
        ...roundTwo,
        playerId: "b",
        playerName: "Ben",
        pairKey: "pair:1",
        side: "guest",
        grossPoints: 9,
        netPoints: 29,
      }),
    ];
    const team = buildTeamLeaderboard(data(rows)).teams[0];

    expect(team?.members).toEqual([
      { playerId: "a", name: "Ana", side: "member", grossPoints: 42, netPoints: 61 },
      { playerId: "b", name: "Ben", side: "guest", grossPoints: 20, netPoints: 62 },
    ]);
    expect(team?.grossPoints).toBe(62);
    expect(team?.netPoints).toBe(123);
    expect(team?.grossStrokes).toBeNull();
  });

  it("counts a player without a complete pair and does not rank them", () => {
    const rows = [row({ playerId: "solo", playerName: "Sol", pairKey: "solo:solo" })];
    const { teams, unpaired } = buildTeamLeaderboard(data(rows));

    expect(teams).toEqual([]);
    expect(unpaired).toBe(1);
  });

  it("keeps a team's class and both categories", () => {
    const rows = [
      row({
        playerId: "a",
        playerName: "Ana",
        pairKey: "pair:1",
        categoryName: "Ladies",
        flightName: "Class A",
      }),
      row({
        playerId: "b",
        playerName: "Ben",
        pairKey: "pair:1",
        categoryName: "Senior",
        flightName: "Class A",
      }),
    ];
    const { teams } = buildTeamLeaderboard(data(rows));

    expect(teams[0]?.flightName).toBe("Class A");
    expect(teams[0]?.categories).toEqual(["Ladies", "Senior"]);
  });

  it("does not invent totals when a published value is missing", () => {
    const rows = [
      row({ playerId: "a", playerName: "Ana", pairKey: "pair:1", netPoints: null }),
      row({ playerId: "b", playerName: "Ben", pairKey: "pair:1", netPoints: 38 }),
    ];
    const team = buildTeamLeaderboard(data(rows)).teams[0];
    expect(team?.netPoints).toBeNull();
    expect(team?.grossPoints).toBe(60);
    expect(team?.members[0]?.netPoints).toBeNull();
  });
});

describe("ranking and limits", () => {
  function standing(over: Partial<PublicTeamStanding> & { key: string; name: string }) {
    return {
      pairNumber: 1,
      playerNames: [over.name],
      playerIds: [over.key],
      memberName: over.name,
      guestName: null,
      members: [],
      flightName: "Class A",
      categories: ["Regular"],
      holesCounted: 18,
      holesTotal: 18,
      grossStrokes: 80,
      netStrokes: 72,
      parTotal: 72,
      grossPoints: 30,
      netPoints: 38,
      toPar: "+8",
      roundsCounted: 1,
      rank: 0,
      tied: false,
      ...over,
    } satisfies PublicTeamStanding;
  }

  it("shares a rank on equal net and gross points, then skips the next rank", () => {
    const ranked = rankTeams([
      standing({ key: "a", name: "A", netPoints: 40 }),
      standing({ key: "b", name: "B", netPoints: 40 }),
      standing({ key: "c", name: "C", netPoints: 36 }),
    ]);

    expect(ranked.map((team) => [team.name, team.rank, team.tied])).toEqual([
      ["A", 1, true],
      ["B", 1, true],
      ["C", 3, false],
    ]);
  });

  it("puts a missing net score last", () => {
    const ranked = rankTeams([
      standing({ key: "a", name: "A", netPoints: null }),
      standing({ key: "b", name: "B", netPoints: 20 }),
    ]);
    expect(ranked.map((team) => team.name)).toEqual(["B", "A"]);
  });

  it("stops the table at ten teams by default", () => {
    const teams = Array.from({ length: 14 }, (_, index) =>
      standing({ key: `p${index}`, name: `Team ${index}` }),
    );
    expect(topTeams(teams)).toHaveLength(10);
    expect(topTeams(teams, 3)).toHaveLength(3);
    expect(topTeams(teams, 0)).toHaveLength(0);
  });
});

describe("status and gate", () => {
  it("reports provisional when any published round is provisional, else final", () => {
    expect(leaderboardStatus([])).toBeNull();
    expect(leaderboardStatus([{ state: "final" }])).toBe("final");
    expect(leaderboardStatus([{ state: "final" }, { state: "provisional" }])).toBe("provisional");
  });

  it("decides held, unpublished, unavailable, empty, no-cards or ready from release and data", () => {
    const held = parsePublicReleaseState({ tournamentId: "t1", leaderboard: false })!;
    const released = parsePublicReleaseState({ tournamentId: "t1", leaderboard: true })!;
    const withRows = {
      rounds: [roundOne],
      rows: [row({ playerId: "a", playerName: "A", pairKey: "pair:1" })],
    };

    expect(leaderboardGate({ release: held, hasEvent: true, data: withRows })).toBe("held");
    expect(leaderboardGate({ release: held, hasEvent: true, data: null })).toBe("held");
    expect(leaderboardGate({ release: held, hasEvent: false, data: null })).toBe("unpublished");
    expect(leaderboardGate({ release: released, hasEvent: false, data: null })).toBe("unpublished");
    expect(leaderboardGate({ release: null, hasEvent: false, data: null })).toBe("unpublished");
    expect(leaderboardGate({ release: released, hasEvent: true, data: null })).toBe("unavailable");
    expect(leaderboardGate({ release: null, hasEvent: true, data: null })).toBe("unavailable");
    expect(
      leaderboardGate({ release: released, hasEvent: true, data: { rounds: [], rows: [] } }),
    ).toBe("empty");
    expect(
      leaderboardGate({
        release: released,
        hasEvent: true,
        data: { rounds: [roundOne], rows: [] },
      }),
    ).toBe("no-cards");
    expect(leaderboardGate({ release: released, hasEvent: true, data: withRows })).toBe("ready");
    expect(leaderboardGate({ release: null, hasEvent: true, data: withRows })).toBe("ready");
  });

  it("never returns a held board's rows as ready when the release holds it", () => {
    const held = parsePublicReleaseState({ tournamentId: "t1", leaderboard: false })!;
    expect(
      leaderboardGate({
        release: held,
        hasEvent: true,
        data: { rounds: [roundOne], rows: [] },
      }),
    ).toBe("held");
  });
});
