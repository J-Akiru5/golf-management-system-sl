import { describe, expect, it } from "vitest";
import type {
  PublicTeamLeaderboardData,
  PublicTeamPlayerRow,
  PublicTeamRound,
} from "@/lib/data/public-team-leaderboard";
import { sampleTeamLeaderboardData } from "@/lib/demo/public-leaderboard";
import { SAMPLE_PLAYER } from "./demo-identity";
import {
  availableLeaderboardTabs,
  buildGolferLeaderboardView,
  buildIndividualStandings,
  findIndividualStanding,
  findYourTeam,
  holeStatsFromCards,
  individualBoardRows,
  LEADERBOARD_TAB_DEFINITIONS,
  LEADERBOARD_TAB_IDS,
  leaderboardGate,
  leaderboardStatus,
  nextLeaderboardTabId,
  rankLabel,
  teamBoardRows,
} from "./leaderboard";
import type { PortalScorecard } from "./portal";

const roundOne: PublicTeamRound = {
  roundId: "r1",
  dayNumber: 1,
  playDate: "2026-11-12",
  state: "final",
  version: 1,
  publishedAt: "2026-11-12T10:00:00Z",
};

const roundTwo: PublicTeamRound = {
  roundId: "r2",
  dayNumber: 2,
  playDate: "2026-11-13",
  state: "final",
  version: 1,
  publishedAt: "2026-11-13T10:00:00Z",
};

function playerRow(
  over: Partial<PublicTeamPlayerRow> & { playerId: string; playerName: string; pairKey: string },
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

function leaderboardData(
  rows: PublicTeamPlayerRow[],
  over: Partial<PublicTeamLeaderboardData> = {},
): PublicTeamLeaderboardData {
  return {
    tournamentId: "event-1",
    eventName: "Bamboo Tee",
    tieBreak: {
      name: "IGCC countback",
      procedure: "Net team points on holes 16-18, then lots.",
      version: "1",
    },
    rounds: [roundOne],
    rows,
    ...over,
  };
}

function hole(
  par: number,
  grossStrokes: number,
  over: Partial<PortalScorecard["holes"][number]> = {},
): PortalScorecard["holes"][number] {
  return {
    hole: 1,
    par,
    strokeIndex: 1,
    grossStrokes,
    handicapStrokes: 0,
    netStrokes: grossStrokes,
    grossPoints: 2,
    netPoints: 2,
    ...over,
  };
}

function card(holes: PortalScorecard["holes"]): PortalScorecard {
  return {
    roundId: "r1",
    dayNumber: 1,
    playDate: "2026-11-12",
    state: "final",
    version: 1,
    publishedAt: "2026-11-12T10:00:00Z",
    playingHandicap: 12,
    courseHandicap: 13,
    grossStrokes: 80,
    netStrokes: 68,
    grossPoints: 30,
    netPoints: 38,
    holesCounted: holes.length,
    holesTotal: 18,
    holes,
  };
}

describe("leaderboard tabs", () => {
  it("offers Individual and Team, and never a standalone Overall tab", () => {
    expect(LEADERBOARD_TAB_IDS).toEqual(["individual", "team"]);
    expect(LEADERBOARD_TAB_DEFINITIONS.map((tab) => tab.id)).toEqual(["individual", "team"]);
    expect(LEADERBOARD_TAB_DEFINITIONS.some((tab) => tab.id === ("overall" as never))).toBe(false);
  });

  it("keeps only the tabs that have backing rows", () => {
    expect(
      availableLeaderboardTabs({ individualCount: 12, teamCount: 5 }).map((tab) => tab.id),
    ).toEqual(["individual", "team"]);
    expect(
      availableLeaderboardTabs({ individualCount: 3, teamCount: 0 }).map((tab) => tab.id),
    ).toEqual(["individual"]);
    expect(availableLeaderboardTabs({ individualCount: 0, teamCount: 0 })).toEqual([]);
  });

  it("moves between the available tabs with wrap-around and Home/End", () => {
    expect(nextLeaderboardTabId("individual", "ArrowRight")).toBe("team");
    expect(nextLeaderboardTabId("team", "ArrowRight")).toBe("individual");
    expect(nextLeaderboardTabId("individual", "ArrowLeft")).toBe("team");
    expect(nextLeaderboardTabId("team", "ArrowLeft")).toBe("individual");
    expect(nextLeaderboardTabId("team", "Home")).toBe("individual");
    expect(nextLeaderboardTabId("individual", "End")).toBe("team");
    expect(nextLeaderboardTabId("individual", "ArrowRight", ["individual"])).toBe("individual");
    expect(nextLeaderboardTabId("individual", "Enter")).toBeNull();
  });
});

describe("leaderboard status and release gate", () => {
  it("only reports provisional or final, never live", () => {
    expect(leaderboardStatus([])).toBeNull();
    expect(leaderboardStatus([roundOne])).toBe("final");
    expect(leaderboardStatus([roundOne, { ...roundTwo, state: "provisional" }])).toBe(
      "provisional",
    );
  });

  it("holds the board when the release key is off for an event and shows nothing", () => {
    expect(
      leaderboardGate({
        release: { leaderboard: false },
        hasEvent: true,
        data: null,
      }),
    ).toBe("held");
    // A missing release function (older database) keeps the board released.
    expect(
      leaderboardGate({ release: null, hasEvent: true, data: leaderboardData([], { rounds: [] }) }),
    ).toBe("empty");
  });

  it("separates unpublished, unavailable, empty, no-cards and ready states", () => {
    expect(leaderboardGate({ release: null, hasEvent: false, data: null })).toBe("unpublished");
    expect(leaderboardGate({ release: { leaderboard: true }, hasEvent: true, data: null })).toBe(
      "unavailable",
    );
    expect(
      leaderboardGate({
        release: { leaderboard: true },
        hasEvent: true,
        data: leaderboardData([], { rounds: [] }),
      }),
    ).toBe("empty");
    expect(
      leaderboardGate({
        release: { leaderboard: true },
        hasEvent: true,
        data: leaderboardData([]),
      }),
    ).toBe("no-cards");
    expect(
      leaderboardGate({
        release: { leaderboard: true },
        hasEvent: true,
        data: leaderboardData([playerRow({ playerId: "a", playerName: "Ana", pairKey: "pair:1" })]),
      }),
    ).toBe("ready");
  });
});

describe("individual standings", () => {
  const rows = [
    playerRow({
      playerId: "a",
      playerName: "Ana",
      pairKey: "pair:1",
      netPoints: 30,
      grossPoints: 20,
      grossStrokes: 80,
      netStrokes: 72,
    }),
    playerRow({
      ...roundTwo,
      playerId: "a",
      playerName: "Ana",
      pairKey: "pair:1",
      netPoints: 28,
      grossPoints: 18,
      grossStrokes: 82,
      netStrokes: 74,
    }),
    playerRow({
      playerId: "b",
      playerName: "Ben",
      pairKey: "pair:1",
      netPoints: 56,
      grossPoints: 34,
      grossStrokes: 160,
      netStrokes: 144,
    }),
    playerRow({
      playerId: "c",
      playerName: "Cara",
      pairKey: "solo:c",
      flightName: "Class B",
      netPoints: 40,
      grossPoints: 22,
      grossStrokes: 84,
      netStrokes: 76,
    }),
  ];

  it("adds every published round per player and ranks with the existing rule", () => {
    const standings = buildIndividualStandings(
      leaderboardData(rows, { rounds: [roundOne, roundTwo] }),
    );

    expect(standings.map((row) => [row.playerId, row.rank])).toEqual([
      ["a", 1],
      ["b", 2],
      ["c", 3],
    ]);
    expect(standings[0]).toMatchObject({
      name: "Ana",
      className: "Class A",
      rounds: 2,
      netPoints: 58,
      grossPoints: 38,
      grossStrokes: 162,
      netStrokes: 146,
      holesCounted: 36,
      holesTotal: 36,
      tied: false,
    });
  });

  it("marks tied players on the same rank", () => {
    const standings = buildIndividualStandings(
      leaderboardData([
        playerRow({ playerId: "a", playerName: "Ana", pairKey: "pair:1", netPoints: 36 }),
        playerRow({ playerId: "b", playerName: "Ben", pairKey: "pair:1", netPoints: 36 }),
        playerRow({ playerId: "c", playerName: "Cara", pairKey: "pair:2", netPoints: 30 }),
      ]),
    );

    expect(standings.map((row) => [row.playerId, rankLabel(row.rank, row.tied)])).toEqual([
      ["a", "T1"],
      ["b", "T1"],
      ["c", "3"],
    ]);
  });

  it("finds the signed-in player by id first, then by exact name", () => {
    const standings = buildIndividualStandings(
      leaderboardData(rows, { rounds: [roundOne, roundTwo] }),
    );

    expect(findIndividualStanding(standings, { id: "b", name: "Someone Else" })?.playerId).toBe(
      "b",
    );
    expect(findIndividualStanding(standings, { id: "missing", name: "cara" })?.playerId).toBe("c");
    expect(findIndividualStanding(standings, { id: "missing", name: "No One" })).toBeNull();
    expect(findIndividualStanding(standings, null)).toBeNull();
  });

  it("shows the top ten and appends your own row at its real rank when outside", () => {
    const rows = Array.from({ length: 12 }, (_, index) =>
      playerRow({
        playerId: `p${index + 1}`,
        playerName: `Player ${index + 1}`,
        pairKey: `pair:${index + 1}`,
        netPoints: 60 - index,
      }),
    );
    const standings = buildIndividualStandings(leaderboardData(rows));
    const board = individualBoardRows(standings, standings[10] ?? null, 10);

    expect(board).toHaveLength(11);
    expect(board[10]).toMatchObject({ playerId: "p11", rank: 11, isYou: true, separated: true });
    expect(board[0]?.isYou).toBe(false);
    expect(board.slice(0, 10).every((row) => !row.separated)).toBe(true);
  });

  it("does not duplicate your row when it is already inside the top ten", () => {
    const standings = buildIndividualStandings(
      leaderboardData(rows, { rounds: [roundOne, roundTwo] }),
    );
    const board = individualBoardRows(standings, standings[1] ?? null, 10);

    expect(board.filter((row) => row.isYou)).toHaveLength(1);
    expect(board[1]).toMatchObject({ playerId: "b", isYou: true, separated: false });
  });
});

describe("team standings and your pair", () => {
  const rows = [
    playerRow({
      playerId: "a",
      playerName: "Ana",
      pairKey: "pair:1",
      pairNumber: 1,
      side: "member",
      netPoints: 40,
    }),
    playerRow({
      playerId: "b",
      playerName: "Ben",
      pairKey: "pair:1",
      pairNumber: 1,
      side: "guest",
      netPoints: 38,
    }),
    playerRow({
      playerId: "c",
      playerName: "Cara",
      pairKey: "pair:2",
      pairNumber: 2,
      side: "member",
      netPoints: 30,
    }),
    playerRow({
      playerId: "d",
      playerName: "Dino",
      pairKey: "pair:2",
      pairNumber: 2,
      side: "guest",
      netPoints: 29,
    }),
    playerRow({ playerId: "e", playerName: "Eva", pairKey: "solo:e", pairNumber: null }),
  ];

  it("finds the player's pair by id or exact name", () => {
    const view = buildGolferLeaderboardView({ data: leaderboardData(rows) });
    // Rebuild the team standings shape the mapper consumes through the public view helper.
    const teams = [
      { playerIds: ["a", "b"], playerNames: ["ANA", "BEN"], key: "pair:1" },
      { playerIds: ["c", "d"], playerNames: ["CARA", "DINO"], key: "pair:2" },
    ] as unknown as Parameters<typeof findYourTeam>[0];

    expect(findYourTeam(teams, { id: "b", name: "Someone" })?.key).toBe("pair:1");
    expect(findYourTeam(teams, { id: "missing", name: "dino" })?.key).toBe("pair:2");
    expect(findYourTeam(teams, null)).toBeNull();
    expect(view.tabs.map((tab) => tab.id)).toEqual(["individual", "team"]);
  });

  it("builds team rows with your pair appended when it is outside the top limit", () => {
    const many = Array.from({ length: 12 }, (_, index) => {
      const pairNumber = index + 1;
      return [
        playerRow({
          playerId: `m${pairNumber}`,
          playerName: `Member ${pairNumber}`,
          pairKey: `pair:${pairNumber}`,
          pairNumber,
          side: "member",
          netPoints: 70 - index,
        }),
        playerRow({
          playerId: `g${pairNumber}`,
          playerName: `Guest ${pairNumber}`,
          pairKey: `pair:${pairNumber}`,
          pairNumber,
          side: "guest",
          netPoints: 68 - index,
        }),
      ];
    }).flat();
    const data = leaderboardData(many, { rounds: [roundOne, roundTwo] });
    // Round two is empty, so the team table still uses round one's published rows.
    const view = buildGolferLeaderboardView({
      data,
      you: { id: "m11", name: "Member 11" },
      limit: 10,
    });

    expect(view.teams).toHaveLength(11);
    expect(view.teams[10]).toMatchObject({
      key: "pair:11",
      rank: 11,
      isYou: true,
      separated: true,
    });
    expect(view.yourTeam?.key).toBe("pair:11");
    expect(view.individual).toHaveLength(11);
    expect(view.individual[10]).toMatchObject({ isYou: true, separated: true });
  });

  it("maps only allow-listed public fields into the team row", () => {
    const data = leaderboardData(rows);
    const view = buildGolferLeaderboardView({ data, you: { id: "a", name: "Ana" } });
    const serialised = JSON.stringify(view);

    expect(view.yourTeam?.key).toBe("pair:1");
    expect(view.yourTeam?.members).toEqual([
      { id: "a", name: "Ana", side: "member" },
      { id: "b", name: "Ben", side: "guest" },
    ]);
    for (const forbidden of ["email", "phone", "birthdate", "ngap", "photo", "ngapId"]) {
      expect(serialised.toLowerCase()).not.toContain(forbidden.toLowerCase());
    }
    expect(view.unpaired).toBe(1);
  });

  it("matches the demo sample player to the sample team and individual row despite the demo id", () => {
    const view = buildGolferLeaderboardView({
      data: sampleTeamLeaderboardData(),
      you: { id: SAMPLE_PLAYER.id, name: SAMPLE_PLAYER.name },
    });

    expect(view.yourTeam?.key).toBe("pair:1");
    expect(view.yourIndividual?.name).toBe("Antonio Alcantara");
    expect(view.tabs.map((tab) => tab.id)).toEqual(["individual", "team"]);
    expect(view.status).toBe("final");
  });

  it("omits the Team tab when no complete pair exists", () => {
    const data = leaderboardData([
      playerRow({ playerId: "solo", playerName: "Solo", pairKey: "solo:solo", pairNumber: null }),
    ]);
    const view = buildGolferLeaderboardView({ data });

    expect(view.tabs.map((tab) => tab.id)).toEqual(["individual"]);
    expect(view.teams).toEqual([]);
    expect(view.individual).toHaveLength(1);
  });

  it("keeps an empty board without backing rows", () => {
    const view = buildGolferLeaderboardView({ data: leaderboardData([], { rounds: [] }) });
    expect(view.tabs).toEqual([]);
    expect(view.individual).toEqual([]);
    expect(view.teams).toEqual([]);
    expect(view.status).toBeNull();
  });
});

describe("hole stats", () => {
  it("counts birdies or better, pars, bogeys and double or worse from published holes", () => {
    const stats = holeStatsFromCards([
      card([
        hole(4, 2), // eagle, counts as birdie or better
        hole(3, 2), // birdie
        hole(4, 4), // par
        hole(4, 5), // bogey
        hole(4, 6), // double
        hole(5, 8), // triple
        hole(4, 0, { pickedUp: true, grossStrokes: 0 }), // pick-up
        hole(0, 4), // no usable par, ignored
      ]),
    ]);

    expect(stats).toEqual({ birdies: 2, pars: 1, bogeys: 1, doublePlus: 3, holes: 7 });
  });

  it("returns null when no published holes exist", () => {
    expect(holeStatsFromCards([])).toBeNull();
    expect(holeStatsFromCards([card([])])).toBeNull();
  });
});
