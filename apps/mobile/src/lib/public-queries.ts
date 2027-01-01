/**
 * Screen-level public data loaders. Each loader reads only the public/anon RPCs, parses the
 * payload through `@teeline/core` and returns an honest outcome: not connected, unreachable, or
 * the parsed published state. Nothing here invents a number or calls a private endpoint.
 */

import {
  buildGuestHomeEvent,
  buildTeamLeaderboard,
  type CourseHoles,
  clubToday,
  type GuestHomeEvent,
  type LeaderboardGate,
  type LeaderboardStatus,
  leaderboardGate,
  leaderboardStatus,
  type PublicPairings,
  type PublicTeamStanding,
  parseCourseHoles,
  parsePublicEvents,
  parsePublicPairings,
  parsePublicProgramme,
  parsePublicReleaseState,
  parsePublicTeamLeaderboard,
  topTeams,
  unconfirmedCourseHoles,
} from "@teeline/core";
import { callPublicRpc, type RpcOutcome, readPublicSupabaseConfig } from "./public-data";

export type LoadOutcome<T> =
  | { kind: "not-connected" }
  | { kind: "unreachable"; message: string }
  | { kind: "ready"; value: T };

/* ------------------------------------------------------------------------------------------------
 * Home: the public event header
 * ---------------------------------------------------------------------------------------------- */

export interface HomeValue {
  event: GuestHomeEvent | null;
  /** True when a payload arrived but could not be read; the screen says so instead of empty. */
  unreadable: boolean;
}

async function loadPublicEventsPayload(signal?: AbortSignal): Promise<RpcOutcome> {
  const showcase = await callPublicRpc("public_showcase_events", {}, signal);
  if (showcase.ok || showcase.kind !== "missing-function") return showcase;
  const events = await callPublicRpc("public_events", {}, signal);
  if (events.ok || events.kind !== "missing-function") return events;
  return callPublicRpc("public_open_events", {}, signal);
}

export async function loadHomeData(signal?: AbortSignal): Promise<LoadOutcome<HomeValue>> {
  if (!readPublicSupabaseConfig()) return { kind: "not-connected" };
  const today = clubToday();
  const [programmeResult, eventsResult] = await Promise.all([
    callPublicRpc("public_programme", { p_tournament: null }, signal),
    loadPublicEventsPayload(signal),
  ]);

  if (
    (programmeResult.ok === false && programmeResult.kind === "not-configured") ||
    (eventsResult.ok === false && eventsResult.kind === "not-configured")
  ) {
    return { kind: "not-connected" };
  }

  const programmeUnreachable =
    programmeResult.ok === false && programmeResult.kind === "unreachable";
  const eventsUnreachable = eventsResult.ok === false && eventsResult.kind === "unreachable";

  const programme = programmeResult.ok === true ? parsePublicProgramme(programmeResult.data) : null;
  const programmeUnreadable =
    programmeResult.ok === true && programmeResult.data !== null && programme === null;

  const eventsPayload = eventsResult.ok === true ? eventsResult.data : null;
  const eventsUnreadable =
    eventsResult.ok === true && eventsPayload !== null && !Array.isArray(eventsPayload);
  const events =
    eventsResult.ok === true && Array.isArray(eventsPayload)
      ? parsePublicEvents(eventsPayload, today)
      : [];

  const event = buildGuestHomeEvent({ programme, events, today });
  if (event) {
    return { kind: "ready", value: { event, unreadable: false } };
  }
  if (programmeUnreachable && eventsUnreachable) {
    const message =
      (programmeResult.ok === false && programmeResult.kind === "unreachable"
        ? programmeResult.message
        : "") ||
      (eventsResult.ok === false && eventsResult.kind === "unreachable"
        ? eventsResult.message
        : "Could not reach the published event data.");
    return { kind: "unreachable", message };
  }
  if (programmeUnreachable || eventsUnreachable) {
    return {
      kind: "unreachable",
      message: "Could not reach the published event data.",
    };
  }
  return {
    kind: "ready",
    value: { event: null, unreadable: programmeUnreadable || eventsUnreadable },
  };
}

/* ------------------------------------------------------------------------------------------------
 * Schedule: published pairings
 * ---------------------------------------------------------------------------------------------- */

export interface ScheduleValue {
  held: boolean;
  unavailable: boolean;
  pairings: PublicPairings | null;
}

async function loadPairingsPayload(signal?: AbortSignal): Promise<RpcOutcome> {
  const byDay = await callPublicRpc("public_pairings_by_day", { p_tournament: null }, signal);
  if (byDay.ok || byDay.kind !== "missing-function") return byDay;
  // A database without the day columns still serves the older single-day function.
  return callPublicRpc("public_pairings", { p_tournament: null }, signal);
}

export async function loadScheduleData(signal?: AbortSignal): Promise<LoadOutcome<ScheduleValue>> {
  if (!readPublicSupabaseConfig()) return { kind: "not-connected" };
  const [pairingsResult, releaseResult] = await Promise.all([
    loadPairingsPayload(signal),
    callPublicRpc("public_release_state", { p_tournament: null }, signal),
  ]);

  if (pairingsResult.ok === false) {
    if (pairingsResult.kind === "not-configured") return { kind: "not-connected" };
    if (pairingsResult.kind === "unreachable") {
      return { kind: "unreachable", message: pairingsResult.message };
    }
  }

  const release = releaseResult.ok === true ? parsePublicReleaseState(releaseResult.data) : null;
  const released = release?.pairings !== false;
  const pairings =
    pairingsResult.ok === true && released ? parsePublicPairings(pairingsResult.data) : null;
  const unavailable = pairingsResult.ok === false && pairingsResult.kind === "missing-function";

  return {
    kind: "ready",
    value: {
      held: release?.pairings === false,
      unavailable,
      pairings,
    },
  };
}

/* ------------------------------------------------------------------------------------------------
 * Leaderboard: published team standings and release gate
 * ---------------------------------------------------------------------------------------------- */

export interface LeaderboardValue {
  gate: LeaderboardGate;
  eventName: string | null;
  status: LeaderboardStatus | null;
  teams: PublicTeamStanding[];
  totalTeams: number;
  unpaired: number;
  tieBreakProcedure: string | null;
}

export async function loadLeaderboardData(
  signal?: AbortSignal,
): Promise<LoadOutcome<LeaderboardValue>> {
  if (!readPublicSupabaseConfig()) return { kind: "not-connected" };
  const [leaderboardResult, releaseResult, programmeResult] = await Promise.all([
    callPublicRpc("public_team_leaderboard", { p_tournament: null }, signal),
    callPublicRpc("public_release_state", { p_tournament: null }, signal),
    callPublicRpc("public_programme", { p_tournament: null }, signal),
  ]);

  if (leaderboardResult.ok === false) {
    if (leaderboardResult.kind === "not-configured") return { kind: "not-connected" };
    if (leaderboardResult.kind === "unreachable") {
      return { kind: "unreachable", message: leaderboardResult.message };
    }
  }

  const data =
    leaderboardResult.ok === true ? parsePublicTeamLeaderboard(leaderboardResult.data) : null;
  const release = releaseResult.ok === true ? parsePublicReleaseState(releaseResult.data) : null;
  const programme = programmeResult.ok === true ? parsePublicProgramme(programmeResult.data) : null;
  const hasEvent = programme !== null || data !== null;
  const gate = leaderboardGate({ release, hasEvent, data });

  const built = data !== null && gate === "ready" ? buildTeamLeaderboard(data) : null;
  const teams = built ? topTeams(built.teams, 10) : [];
  const status = data && data.rounds.length > 0 ? leaderboardStatus(data.rounds) : null;

  return {
    kind: "ready",
    value: {
      gate,
      eventName: data?.eventName ?? programme?.name ?? null,
      status,
      teams,
      totalTeams: built?.teams.length ?? 0,
      unpaired: built?.unpaired ?? 0,
      tieBreakProcedure: data?.tieBreak?.procedure ?? null,
    },
  };
}

/* ------------------------------------------------------------------------------------------------
 * Course: verified holes (par and stroke index only)
 * ---------------------------------------------------------------------------------------------- */

export async function loadCourseData(signal?: AbortSignal): Promise<LoadOutcome<CourseHoles>> {
  if (!readPublicSupabaseConfig()) return { kind: "not-connected" };
  const result = await callPublicRpc("public_course_holes", { p_tournament: null }, signal);
  if (result.ok === false) {
    if (result.kind === "not-configured") return { kind: "not-connected" };
    if (result.kind === "missing-function") {
      // The additive RPC is not on this database yet: the honest unconfirmed state.
      return { kind: "ready", value: unconfirmedCourseHoles() };
    }
    return { kind: "unreachable", message: result.message };
  }
  return { kind: "ready", value: parseCourseHoles(result.data) };
}
