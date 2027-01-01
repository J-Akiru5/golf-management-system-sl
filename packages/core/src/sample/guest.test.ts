import { describe, expect, it } from "vitest";
import { courseTotals, parseCourseHoles } from "../course/holes";
import { buildGuestHomeEvent } from "../public/home";
import { leaderboardStatus, parsePublicTeamLeaderboard, topTeams } from "../public/leaderboard";
import { parsePublicPairings } from "../public/pairings";
import { parsePublicProgramme } from "../public/programme";
import {
  resolveGuestDataSource,
  SAMPLE_COURSE_HOLES,
  SAMPLE_COURSE_HOLES_PAYLOAD,
  SAMPLE_COURSE_NAME,
  SAMPLE_DATA_NOTICE,
  SAMPLE_DATA_NOTICE_BODY,
  SAMPLE_DATES,
  SAMPLE_EVENT_NAME,
  SAMPLE_EVENTS_PAYLOAD,
  SAMPLE_LEADERBOARD_PAYLOAD,
  SAMPLE_LEADERBOARD_STATUS,
  SAMPLE_PAIRINGS,
  SAMPLE_PAIRINGS_PAYLOAD,
  SAMPLE_PLAY_DATE,
  SAMPLE_PROGRAMME,
  SAMPLE_PROGRAMME_PAYLOAD,
  SAMPLE_TEAM_LEADERBOARD_DATA,
  SAMPLE_TEAM_STANDINGS,
  SAMPLE_TOURNAMENT_ID,
  SAMPLE_VENUE_NAME,
  sampleGuestHomeEvent,
} from "./guest";

describe("resolveGuestDataSource", () => {
  it("falls back to sample data when no public Supabase config is present", () => {
    expect(resolveGuestDataSource({ demoFlag: undefined, hasPublicConfig: false })).toBe("sample");
    expect(resolveGuestDataSource({ demoFlag: "", hasPublicConfig: false })).toBe("sample");
    expect(resolveGuestDataSource({ demoFlag: "0", hasPublicConfig: false })).toBe("sample");
  });

  it("opts into sample data with EXPO_PUBLIC_DEMO even when live config is present", () => {
    expect(resolveGuestDataSource({ demoFlag: "1", hasPublicConfig: true })).toBe("sample");
    expect(resolveGuestDataSource({ demoFlag: " true ", hasPublicConfig: true })).toBe("sample");
  });

  it("keeps a configured build live-only without the opt-in", () => {
    expect(resolveGuestDataSource({ demoFlag: undefined, hasPublicConfig: true })).toBe("live");
    expect(resolveGuestDataSource({ demoFlag: "0", hasPublicConfig: true })).toBe("live");
    expect(resolveGuestDataSource({ demoFlag: "no", hasPublicConfig: true })).toBe("live");
  });
});

describe("sample guest fixtures", () => {
  it("names the event, venue, course and notice as sample data", () => {
    expect(SAMPLE_EVENT_NAME).toContain("Sample");
    expect(SAMPLE_VENUE_NAME).toContain("Sample");
    expect(SAMPLE_COURSE_HOLES.courseName).toContain("placeholder");
    expect(SAMPLE_DATA_NOTICE).toMatch(/^Sample data\./);
    expect(SAMPLE_DATA_NOTICE).toContain("examples");
    expect(SAMPLE_DATA_NOTICE_BODY).toContain("examples");
    const serialised = JSON.stringify({
      name: SAMPLE_EVENT_NAME,
      venue: SAMPLE_VENUE_NAME,
      course: SAMPLE_COURSE_NAME,
      pairings: SAMPLE_PAIRINGS,
      standings: SAMPLE_TEAM_STANDINGS,
      holes: SAMPLE_COURSE_HOLES,
    });
    expect(serialised).not.toContain("IGCC");
    expect(serialised).not.toContain("Iloilo");
  });

  it("validates the sample programme and event payloads through the public parsers", () => {
    const programme = parsePublicProgramme(SAMPLE_PROGRAMME_PAYLOAD);
    expect(programme).toEqual(SAMPLE_PROGRAMME);
    expect(programme?.tournamentId).toBe(SAMPLE_TOURNAMENT_ID);
    expect(programme?.name).toBe(SAMPLE_EVENT_NAME);
    expect(programme?.venue).toBe(SAMPLE_VENUE_NAME);
    expect(SAMPLE_DATES).toEqual([SAMPLE_PLAY_DATE]);

    const home = sampleGuestHomeEvent("2027-01-01");
    expect(home).toEqual(
      buildGuestHomeEvent({
        programme: SAMPLE_PROGRAMME,
        events: [],
        today: "2027-01-01",
      }),
    );
    expect(home).toMatchObject({
      tournamentId: SAMPLE_TOURNAMENT_ID,
      name: SAMPLE_EVENT_NAME,
      venue: SAMPLE_VENUE_NAME,
      dates: [SAMPLE_PLAY_DATE],
      phase: "upcoming",
      source: "programme",
    });
    expect(sampleGuestHomeEvent(SAMPLE_PLAY_DATE).phase).toBe("live");
    expect(sampleGuestHomeEvent("2027-02-14").phase).toBe("completed");
    expect(SAMPLE_EVENTS_PAYLOAD[0]?.tournamentId).toBe(SAMPLE_TOURNAMENT_ID);
  });

  it("builds one sample pairings day with three two-player groups", () => {
    const parsed = parsePublicPairings(SAMPLE_PAIRINGS_PAYLOAD);
    expect(parsed).toEqual(SAMPLE_PAIRINGS);
    expect(parsed?.tournamentName).toBe(SAMPLE_EVENT_NAME);
    expect(parsed?.startFormat).toBe("two_tee");
    expect(parsed?.skippedRows).toBe(0);
    expect(parsed?.days).toHaveLength(1);
    expect(parsed?.days[0]).toMatchObject({
      dayNumber: 1,
      label: "Day 1",
      playDate: SAMPLE_PLAY_DATE,
    });
    const groups = parsed?.days[0]?.groups ?? [];
    expect(groups).toHaveLength(3);
    expect(groups.map((group) => [group.number, group.startHole, group.time])).toEqual([
      [1, 1, "07:00"],
      [2, 1, "07:08"],
      [3, 10, "07:16"],
    ]);
    const names = groups.flatMap((group) => group.players.map((player) => player.name));
    expect(names).toHaveLength(6);
    for (const name of names) {
      expect(name.startsWith("SAMPLE PLAYER")).toBe(true);
    }
  });

  it("builds a sample team leaderboard through the same view model as live data", () => {
    const parsed = parsePublicTeamLeaderboard(SAMPLE_LEADERBOARD_PAYLOAD);
    expect(parsed).toEqual(SAMPLE_TEAM_LEADERBOARD_DATA);
    expect(leaderboardStatus(parsed?.rounds ?? [])).toBe(SAMPLE_LEADERBOARD_STATUS);
    expect(SAMPLE_LEADERBOARD_STATUS).toBe("final");
    expect(SAMPLE_TEAM_STANDINGS.unpaired).toBe(0);
    expect(SAMPLE_TEAM_STANDINGS.teams).toHaveLength(3);
    expect(topTeams(SAMPLE_TEAM_STANDINGS.teams).map((team) => team.rank)).toEqual([1, 2, 3]);
    expect(topTeams(SAMPLE_TEAM_STANDINGS.teams).map((team) => team.netPoints)).toEqual([
      42, 37, 33,
    ]);
    const team = SAMPLE_TEAM_STANDINGS.teams[0];
    expect(team?.name).toBe("SAMPLE PLAYER A / SAMPLE PLAYER B");
    expect(team?.toPar).toBe("+14");
    expect(team?.roundsCounted).toBe(1);
    expect(team?.holesCounted).toBe(18);
    expect(team?.holesTotal).toBe(18);
    for (const standing of SAMPLE_TEAM_STANDINGS.teams) {
      for (const name of standing.playerNames) {
        expect(name.startsWith("SAMPLE PLAYER")).toBe(true);
      }
    }
    expect(parsed?.tieBreak?.procedure).toContain("Sample");
  });

  it("builds 18 placeholder course holes through the confirmed course parser", () => {
    const parsed = parseCourseHoles(SAMPLE_COURSE_HOLES_PAYLOAD);
    expect(parsed).toEqual(SAMPLE_COURSE_HOLES);
    expect(parsed.status).toBe("confirmed");
    expect(SAMPLE_COURSE_HOLES.courseName).toBe(SAMPLE_COURSE_NAME);
    expect(SAMPLE_COURSE_HOLES.holes).toHaveLength(18);
    expect(SAMPLE_COURSE_HOLES.holes.map((hole) => hole.number)).toEqual(
      Array.from({ length: 18 }, (_, index) => index + 1),
    );
    expect(SAMPLE_COURSE_HOLES.holes.every((hole) => hole.par === 4)).toBe(true);
    expect(SAMPLE_COURSE_HOLES.holes.map((hole) => hole.strokeIndex)).toEqual(
      Array.from({ length: 18 }, (_, index) => index + 1),
    );
    expect(courseTotals(SAMPLE_COURSE_HOLES.holes)).toEqual({ out: 36, in: 36, total: 72 });
  });
});
