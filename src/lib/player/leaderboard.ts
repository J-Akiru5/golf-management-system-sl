import type { PublicReleaseState } from "@/lib/data/public";
import {
  buildTeamLeaderboard,
  type PublicTeamLeaderboardData,
  type PublicTeamStanding,
} from "@/lib/data/public-team-leaderboard";
import type { TranslationKey } from "@/lib/i18n/t";
import { sameName } from "@/lib/name-match";
import { buildPlayerScores, buildScoreRows } from "@/lib/public/public-scores";
import type { PortalScorecard } from "./portal";

/**
 * The golfer Leaderboard screen's pure logic: which tabs have real backing, how the existing
 * published standings map to the golfer rows, "your pair"/"your row" matching, the release gate and
 * the hole-stat strip.
 *
 * Every number comes from the frozen published snapshot reads the public leaderboard already uses
 * (`public_team_leaderboard` via the public cache). The tab set is deliberately limited to the two
 * standings the app really publishes:
 *
 * - `team`: the cumulative two-man team table (`buildTeamLeaderboard`).
 * - `individual`: every player's published Stableford totals across the published rounds, using the
 *   same aggregation and ranking rule as All scores (`buildPlayerScores`).
 *
 * An `overall` tab is not offered: there is no standalone overall standings table in the app. The
 * awarding "net overall" and "gross overall" boards are confirmed top-three lanes released
 * separately on `/results`, so repeating them here would either duplicate a tab or invent a board.
 *
 * No I/O, no clock, no React.
 */

/* ---------------------------------------------------------------------------------------------- */
/* Tabs                                                                                            */
/* ---------------------------------------------------------------------------------------------- */

export const LEADERBOARD_TAB_IDS = ["individual", "team"] as const;
export type LeaderboardTabId = (typeof LEADERBOARD_TAB_IDS)[number];

export interface LeaderboardTabDefinition {
  id: LeaderboardTabId;
  labelKey: TranslationKey;
  testId: string;
}

export const LEADERBOARD_TAB_DEFINITIONS: readonly LeaderboardTabDefinition[] = [
  {
    id: "individual",
    labelKey: "golfer.leaderboard.tabIndividual",
    testId: "leaderboard-tab-individual",
  },
  { id: "team", labelKey: "golfer.leaderboard.tabTeam", testId: "leaderboard-tab-team" },
];

/**
 * Only the tabs with real standings rows are returned. An event with solo entries shows Individual
 * only; an event whose published rows have no complete pair shows no Team tab rather than an empty
 * table under a promise of team standings.
 */
export function availableLeaderboardTabs(input: {
  individualCount: number;
  teamCount: number;
}): LeaderboardTabDefinition[] {
  return LEADERBOARD_TAB_DEFINITIONS.filter((tab) =>
    tab.id === "individual" ? input.individualCount > 0 : input.teamCount > 0,
  );
}

/** The tab a keyboard event moves to, wrapping at the ends. Null for any non-tab key. */
export function nextLeaderboardTabId(
  current: LeaderboardTabId,
  key: string,
  available: readonly LeaderboardTabId[] = LEADERBOARD_TAB_IDS,
): LeaderboardTabId | null {
  const list = LEADERBOARD_TAB_IDS.filter((id) => available.includes(id));
  if (list.length === 0) return null;
  const index = Math.max(0, list.indexOf(current));
  if (key === "Home") return list[0] ?? null;
  if (key === "End") return list[list.length - 1] ?? null;
  if (key === "ArrowRight" || key === "ArrowDown") return list[(index + 1) % list.length] ?? null;
  if (key === "ArrowLeft" || key === "ArrowUp") {
    return list[(index - 1 + list.length) % list.length] ?? null;
  }
  return null;
}

/* ---------------------------------------------------------------------------------------------- */
/* Release state and status                                                                        */
/* ---------------------------------------------------------------------------------------------- */

export type LeaderboardStatus = "provisional" | "final";

/**
 * The status of the published board. Only the two states the publication actually stores exist:
 * any provisional published round makes the board provisional; otherwise it is final. There is no
 * "live" state here: the desk's working board is never read on this path.
 */
export function leaderboardStatus(
  rounds: readonly { state: "provisional" | "final" }[],
): LeaderboardStatus | null {
  if (rounds.length === 0) return null;
  return rounds.some((round) => round.state === "provisional") ? "provisional" : "final";
}

export type LeaderboardGate =
  | "held"
  | "unpublished"
  | "unavailable"
  | "empty"
  | "no-cards"
  | "ready";

/**
 * Decides what a released/held leaderboard screen may show, from the release keys and the published
 * read only. A held leaderboard with an event shows the holding screen and no standings; no event
 * is the unpublished state; a missing standings read with an event present is unavailable; rounds
 * without cards and no rounds each have their own honest empty state.
 */
export function leaderboardGate(input: {
  release: Pick<PublicReleaseState, "leaderboard"> | null;
  hasEvent: boolean;
  data: Pick<PublicTeamLeaderboardData, "rounds" | "rows"> | null;
}): LeaderboardGate {
  if (input.release?.leaderboard === false && input.hasEvent) return "held";
  if (!input.data) return input.hasEvent ? "unavailable" : "unpublished";
  if (input.data.rounds.length === 0) return "empty";
  if (input.data.rows.length === 0) return "no-cards";
  return "ready";
}

/* ---------------------------------------------------------------------------------------------- */
/* Individual standings                                                                            */
/* ---------------------------------------------------------------------------------------------- */

export interface IndividualStanding {
  playerId: string;
  name: string;
  className: string | null;
  rounds: number;
  grossPoints: number | null;
  netPoints: number | null;
  grossStrokes: number | null;
  netStrokes: number | null;
  holesCounted: number;
  holesTotal: number;
  rank: number;
  tied: boolean;
}

export interface IndividualBoardRow extends IndividualStanding {
  isYou: boolean;
  /** True for a signed-in player's row added after the top ten at their real rank. */
  separated: boolean;
}

/**
 * Cumulative individual standings over every published round, built with the same player totals
 * and ranking rule All scores and the TV board already use: net Stableford points, then gross
 * points, then the player's name; ties share a rank and both are marked.
 */
export function buildIndividualStandings(data: PublicTeamLeaderboardData): IndividualStanding[] {
  const rows = buildScoreRows(data, {});
  return buildPlayerScores(rows).scores.map((score) => ({
    playerId: score.playerId,
    name: score.name,
    className: score.flightName,
    rounds: score.rounds,
    grossPoints: score.grossPoints,
    netPoints: score.netPoints,
    grossStrokes: score.grossStrokes,
    netStrokes: score.netStrokes,
    holesCounted: score.holesCounted,
    holesTotal: score.holesTotal,
    rank: score.rank,
    tied: score.tied,
  }));
}

export function rankLabel(rank: number, tied: boolean): string {
  return tied ? `T${rank}` : String(rank);
}

export interface LeaderboardPlayer {
  /** Stable player id when known; the name is the documented fallback for older snapshots. */
  id: string | null;
  name: string;
}

/**
 * The signed-in player's own individual row. The id is the proof; an exact full-name match (same
 * words in any order, ignoring case and accents) covers the demo fixtures and old snapshots written
 * before stable ids were minted.
 */
export function findIndividualStanding(
  standings: readonly IndividualStanding[],
  player: LeaderboardPlayer | null,
): IndividualStanding | null {
  if (!player) return null;
  if (player.id) {
    const byId = standings.find((row) => row.playerId === player.id);
    if (byId) return byId;
  }
  const name = player.name.trim();
  if (!name) return null;
  return standings.find((row) => sameName(row.name, name)) ?? null;
}

/** The top rows, plus the signed-in player's own row at its real rank when it falls outside them. */
export function individualBoardRows(
  standings: readonly IndividualStanding[],
  yourRow: IndividualStanding | null,
  limit = 10,
): IndividualBoardRow[] {
  const shown = standings.slice(0, Math.max(0, limit)).map((row) => ({
    ...row,
    isYou: yourRow !== null && row.playerId === yourRow.playerId,
    separated: false,
  }));
  if (yourRow && !shown.some((row) => row.playerId === yourRow.playerId)) {
    shown.push({ ...yourRow, isYou: true, separated: true });
  }
  return shown;
}

/* ---------------------------------------------------------------------------------------------- */
/* Team standings                                                                                  */
/* ---------------------------------------------------------------------------------------------- */

/**
 * The allow-listed team row the golfer screen renders. Only public standings fields cross to the
 * client: names, public ids, class, pair number, points, strokes and holes. No photo, contact,
 * birthdate, NGAP id or private record field exists on this shape.
 */
export interface LeaderboardTeamRow {
  key: string;
  rank: number;
  tied: boolean;
  pairNumber: number | null;
  name: string;
  members: { id: string; name: string; side: "member" | "guest" | null }[];
  className: string | null;
  categories: string[];
  holesCounted: number;
  holesTotal: number;
  netPoints: number | null;
  grossPoints: number | null;
  roundsCounted: number;
}

export interface TeamBoardRow extends LeaderboardTeamRow {
  isYou: boolean;
  separated: boolean;
}

export function toLeaderboardTeamRow(team: PublicTeamStanding): LeaderboardTeamRow {
  return {
    key: team.key,
    rank: team.rank,
    tied: team.tied,
    pairNumber: team.pairNumber,
    name: team.name,
    members: team.members.map((member) => ({
      id: member.playerId,
      name: member.name,
      side: member.side,
    })),
    className: team.flightName,
    categories: [...team.categories],
    holesCounted: team.holesCounted,
    holesTotal: team.holesTotal,
    netPoints: team.netPoints,
    grossPoints: team.grossPoints,
    roundsCounted: team.roundsCounted,
  };
}

/** The pair the signed-in player belongs to, matched by public player id then exact name. */
export function findYourTeam(
  teams: readonly PublicTeamStanding[],
  player: LeaderboardPlayer | null,
): PublicTeamStanding | null {
  if (!player) return null;
  if (player.id) {
    const byId = teams.find((team) => team.playerIds.includes(player.id as string));
    if (byId) return byId;
  }
  const name = player.name.trim();
  if (!name) return null;
  return teams.find((team) => team.playerNames.some((member) => sameName(member, name))) ?? null;
}

/** The top teams, plus the player's own pair at its real rank when it falls outside them. */
export function teamBoardRows(
  teams: readonly PublicTeamStanding[],
  yourTeam: PublicTeamStanding | null,
  limit = 10,
): TeamBoardRow[] {
  const shown = teams.slice(0, Math.max(0, limit)).map((team) => ({
    ...toLeaderboardTeamRow(team),
    isYou: yourTeam !== null && team.key === yourTeam.key,
    separated: false,
  }));
  if (yourTeam && !shown.some((row) => row.key === yourTeam.key)) {
    shown.push({ ...toLeaderboardTeamRow(yourTeam), isYou: true, separated: true });
  }
  return shown;
}

/* ---------------------------------------------------------------------------------------------- */
/* Personal performance and hole stats                                                             */
/* ---------------------------------------------------------------------------------------------- */

export interface HoleStats {
  birdies: number;
  pars: number;
  bogeys: number;
  doublePlus: number;
  holes: number;
}

/**
 * Birdies or better, pars, bogeys and double bogey or worse, counted from the player's own frozen
 * published cards. A pick-up is worse than a double bogey and counts there. A card with no usable
 * hole rows contributes nothing; null means no published hole scores exist yet, never zeros that
 * look like a round of pars.
 */
export function holeStatsFromCards(cards: readonly PortalScorecard[]): HoleStats | null {
  let birdies = 0;
  let pars = 0;
  let bogeys = 0;
  let doublePlus = 0;
  let holes = 0;

  for (const card of cards) {
    for (const hole of card.holes ?? []) {
      const par = hole.par;
      if (!Number.isFinite(par) || par <= 0) continue;
      holes += 1;
      if (hole.pickedUp === true || hole.grossStrokes <= 0) {
        doublePlus += 1;
        continue;
      }
      const diff = hole.grossStrokes - par;
      if (diff <= -1) birdies += 1;
      else if (diff === 0) pars += 1;
      else if (diff === 1) bogeys += 1;
      else doublePlus += 1;
    }
  }

  return holes > 0 ? { birdies, pars, bogeys, doublePlus, holes } : null;
}

/* ---------------------------------------------------------------------------------------------- */
/* The signed-in view model                                                                        */
/* ---------------------------------------------------------------------------------------------- */

export interface GolferLeaderboardView {
  eventName: string | null;
  status: LeaderboardStatus | null;
  tabs: LeaderboardTabDefinition[];
  individual: IndividualBoardRow[];
  fieldSize: number;
  yourIndividual: IndividualStanding | null;
  teams: TeamBoardRow[];
  yourTeam: TeamBoardRow | null;
  stats: HoleStats | null;
  tieBreakProcedure: string | null;
  unpaired: number;
}

/**
 * One mapping from the frozen published payload plus the signed-in player's own published cards to
 * everything the golfer screen renders. Nothing is guessed: a player outside the table gets their
 * real row appended; no row exists for a player without a published card.
 */
export function buildGolferLeaderboardView(input: {
  data: PublicTeamLeaderboardData;
  you?: LeaderboardPlayer | null;
  cards?: readonly PortalScorecard[];
  limit?: number;
}): GolferLeaderboardView {
  const you = input.you ?? null;
  const limit = input.limit ?? 10;
  const individual = buildIndividualStandings(input.data);
  const yourIndividual = findIndividualStanding(individual, you);
  const { teams, unpaired } = buildTeamLeaderboard(input.data);
  const yourTeamStanding = findYourTeam(teams, you);
  const teamRows = teamBoardRows(teams, yourTeamStanding, limit);

  return {
    eventName: input.data.eventName,
    status: leaderboardStatus(input.data.rounds),
    tabs: availableLeaderboardTabs({ individualCount: individual.length, teamCount: teams.length }),
    individual: individualBoardRows(individual, yourIndividual, limit),
    fieldSize: individual.length,
    yourIndividual,
    teams: teamRows,
    yourTeam: teamRows.find((row) => row.isYou) ?? null,
    stats: holeStatsFromCards(input.cards ?? []),
    tieBreakProcedure: input.data.tieBreak?.procedure ?? null,
    unpaired,
  };
}
