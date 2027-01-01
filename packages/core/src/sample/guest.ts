/**
 * Bundled sample data for the mobile guest preview. Every value here is fictional and is only
 * shown behind the persistent sample-data notice: the event, venue, course, players, tee times,
 * standings and hole values are examples, not IGCC data.
 *
 * The raw payloads are shaped like the public RPC responses and are parsed through the same
 * parsers and view-model builders the live screens use, so the sample screens cannot drift into
 * shapes the real parsers would reject.
 */

import { type CourseHolesConfirmed, parseCourseHoles } from "../course/holes";
import { parsePublicEvents } from "../public/events";
import { buildGuestHomeEvent, type GuestHomeEvent } from "../public/home";
import {
  buildTeamLeaderboard,
  type LeaderboardStatus,
  leaderboardStatus,
  type PublicTeamLeaderboard,
  type PublicTeamLeaderboardData,
  parsePublicTeamLeaderboard,
} from "../public/leaderboard";
import { type PublicPairings, parsePublicPairings } from "../public/pairings";
import { type PublicProgramme, parsePublicProgramme } from "../public/programme";

export const SAMPLE_DATA_NOTICE =
  "Sample data. This build is not connected to the club; the event, players and numbers shown are examples.";

/** The notice body shown next to the "Sample data" status badge. */
export const SAMPLE_DATA_NOTICE_BODY =
  "This build is not connected to the club; the event, players and numbers shown are examples.";

export const SAMPLE_TOURNAMENT_ID = "sample-club-championship";
export const SAMPLE_EVENT_NAME = "Sample Club Championship";
export const SAMPLE_VENUE_NAME = "Sample Golf Club";
/** The sample event's single playing day. Fixed so the preview is stable on every load. */
export const SAMPLE_PLAY_DATE = "2027-02-13";
export const SAMPLE_DATES = [SAMPLE_PLAY_DATE] as const;
export const SAMPLE_COURSE_NAME = "Sample Course (placeholder values)";

const SAMPLE_PLAYERS = [
  "Sample Player A",
  "Sample Player B",
  "Sample Player C",
  "Sample Player D",
  "Sample Player E",
  "Sample Player F",
] as const;

const SAMPLE_FLIGHT_OF_PAIR = ["Class A", "Class A", "Class B"] as const;

export const SAMPLE_PROGRAMME_PAYLOAD = {
  tournamentId: SAMPLE_TOURNAMENT_ID,
  name: SAMPLE_EVENT_NAME,
  venue: SAMPLE_VENUE_NAME,
  date: SAMPLE_PLAY_DATE,
  days: [
    {
      dayNumber: 1,
      label: "Day 1",
      playDate: SAMPLE_PLAY_DATE,
      startTime: "07:00:00",
      players: [
        { name: "Sample Player A", teeTime: "07:00:00", startHole: 1, confirmed: true },
        { name: "Sample Player B", teeTime: "07:00:00", startHole: 1, confirmed: true },
        { name: "Sample Player C", teeTime: "07:08:00", startHole: 1, confirmed: true },
        { name: "Sample Player D", teeTime: "07:08:00", startHole: 1, confirmed: true },
        { name: "Sample Player E", teeTime: "07:16:00", startHole: 10, confirmed: true },
        { name: "Sample Player F", teeTime: "07:16:00", startHole: 10, confirmed: true },
      ],
    },
  ],
  players: [
    {
      id: "sample-p1",
      name: "Sample Player A",
      homeCourse: SAMPLE_VENUE_NAME,
      index: null,
      category: "Sample",
      flight: "Class A",
    },
    {
      id: "sample-p2",
      name: "Sample Player B",
      homeCourse: SAMPLE_VENUE_NAME,
      index: null,
      category: "Sample",
      flight: "Class A",
    },
  ],
  rulesOfPlay: "Sample rules of play for the preview only.",
} as const;

export const SAMPLE_EVENTS_PAYLOAD = [
  {
    tournamentId: SAMPLE_TOURNAMENT_ID,
    name: SAMPLE_EVENT_NAME,
    venue: SAMPLE_VENUE_NAME,
    dates: [SAMPLE_PLAY_DATE],
    startFormat: "two_tee",
    firstTeeTime: "07:00",
    cutOffDate: "2027-02-06",
    entered: 6,
    entriesOpen: true,
    featured: true,
    finished: false,
    hasRules: true,
  },
] as const;

const pairingHeader = {
  tournament_id: SAMPLE_TOURNAMENT_ID,
  tournament_name: SAMPLE_EVENT_NAME,
  play_date: SAMPLE_PLAY_DATE,
  start_format: "two_tee",
  first_tee_time: "07:00:00",
  published_at: "2027-02-10T09:00:00Z",
  version: 1,
  day_number: 1,
  day_label: "Day 1",
  wave: null,
} as const;

const samplePairing = (input: {
  group: number;
  startHole: number;
  teeTime: string;
  flight: string;
  playerId: string;
  playerName: string;
}) => ({
  ...pairingHeader,
  group_number: input.group,
  start_hole: input.startHole,
  tee_time: input.teeTime,
  flight_name: input.flight,
  player_id: input.playerId,
  player_name: input.playerName,
  photo_path: null,
});

export const SAMPLE_PAIRINGS_PAYLOAD = [
  samplePairing({
    group: 1,
    startHole: 1,
    teeTime: "07:00:00",
    flight: SAMPLE_FLIGHT_OF_PAIR[0],
    playerId: "sample-p1",
    playerName: SAMPLE_PLAYERS[0],
  }),
  samplePairing({
    group: 1,
    startHole: 1,
    teeTime: "07:00:00",
    flight: SAMPLE_FLIGHT_OF_PAIR[0],
    playerId: "sample-p2",
    playerName: SAMPLE_PLAYERS[1],
  }),
  samplePairing({
    group: 2,
    startHole: 1,
    teeTime: "07:08:00",
    flight: SAMPLE_FLIGHT_OF_PAIR[1],
    playerId: "sample-p3",
    playerName: SAMPLE_PLAYERS[2],
  }),
  samplePairing({
    group: 2,
    startHole: 1,
    teeTime: "07:08:00",
    flight: SAMPLE_FLIGHT_OF_PAIR[1],
    playerId: "sample-p4",
    playerName: SAMPLE_PLAYERS[3],
  }),
  samplePairing({
    group: 3,
    startHole: 10,
    teeTime: "07:16:00",
    flight: SAMPLE_FLIGHT_OF_PAIR[2],
    playerId: "sample-p5",
    playerName: SAMPLE_PLAYERS[4],
  }),
  samplePairing({
    group: 3,
    startHole: 10,
    teeTime: "07:16:00",
    flight: SAMPLE_FLIGHT_OF_PAIR[2],
    playerId: "sample-p6",
    playerName: SAMPLE_PLAYERS[5],
  }),
];

const sampleRound = {
  roundId: "sample-round-1",
  dayNumber: 1,
  playDate: SAMPLE_PLAY_DATE,
  state: "final",
  version: 1,
  publishedAt: "2027-02-13T13:00:00Z",
} as const;

const sampleLeaderboardRow = (input: {
  playerId: string;
  playerName: string;
  side: "member" | "guest";
  flightName: string;
  pairNumber: number;
  pairKey: string;
  grossStrokes: number;
  netStrokes: number;
  grossPoints: number;
  netPoints: number;
}) => ({
  ...sampleRound,
  ...input,
  categoryName: "Sample",
  holesCounted: 18,
  holesTotal: 18,
  parTotal: 72,
});

export const SAMPLE_LEADERBOARD_PAYLOAD = {
  tournamentId: SAMPLE_TOURNAMENT_ID,
  eventName: SAMPLE_EVENT_NAME,
  tieBreak: {
    name: "Sample tie-break",
    procedure: "Sample countback on the last nine holes.",
    version: "1",
  },
  rounds: [sampleRound],
  rows: [
    sampleLeaderboardRow({
      playerId: "sample-p1",
      playerName: SAMPLE_PLAYERS[0],
      side: "member",
      flightName: SAMPLE_FLIGHT_OF_PAIR[0],
      pairNumber: 1,
      pairKey: "sample-pair-1",
      grossStrokes: 78,
      netStrokes: 70,
      grossPoints: 16,
      netPoints: 22,
    }),
    sampleLeaderboardRow({
      playerId: "sample-p2",
      playerName: SAMPLE_PLAYERS[1],
      side: "guest",
      flightName: SAMPLE_FLIGHT_OF_PAIR[0],
      pairNumber: 1,
      pairKey: "sample-pair-1",
      grossStrokes: 80,
      netStrokes: 72,
      grossPoints: 14,
      netPoints: 20,
    }),
    sampleLeaderboardRow({
      playerId: "sample-p3",
      playerName: SAMPLE_PLAYERS[2],
      side: "member",
      flightName: SAMPLE_FLIGHT_OF_PAIR[1],
      pairNumber: 2,
      pairKey: "sample-pair-2",
      grossStrokes: 82,
      netStrokes: 72,
      grossPoints: 12,
      netPoints: 19,
    }),
    sampleLeaderboardRow({
      playerId: "sample-p4",
      playerName: SAMPLE_PLAYERS[3],
      side: "guest",
      flightName: SAMPLE_FLIGHT_OF_PAIR[1],
      pairNumber: 2,
      pairKey: "sample-pair-2",
      grossStrokes: 84,
      netStrokes: 74,
      grossPoints: 11,
      netPoints: 18,
    }),
    sampleLeaderboardRow({
      playerId: "sample-p5",
      playerName: SAMPLE_PLAYERS[4],
      side: "member",
      flightName: SAMPLE_FLIGHT_OF_PAIR[2],
      pairNumber: 3,
      pairKey: "sample-pair-3",
      grossStrokes: 86,
      netStrokes: 74,
      grossPoints: 9,
      netPoints: 17,
    }),
    sampleLeaderboardRow({
      playerId: "sample-p6",
      playerName: SAMPLE_PLAYERS[5],
      side: "guest",
      flightName: SAMPLE_FLIGHT_OF_PAIR[2],
      pairNumber: 3,
      pairKey: "sample-pair-3",
      grossStrokes: 85,
      netStrokes: 73,
      grossPoints: 10,
      netPoints: 16,
    }),
  ],
};

/** 18 placeholder holes: every par 4 and stroke index equal to the hole number. */
export const SAMPLE_COURSE_HOLES_PAYLOAD = {
  tournamentId: SAMPLE_TOURNAMENT_ID,
  courseName: SAMPLE_COURSE_NAME,
  confirmed: true,
  holes: Array.from({ length: 18 }, (_, index) => ({
    number: index + 1,
    par: 4,
    strokeIndex: index + 1,
  })),
};

function must<T>(value: T | null, label: string): T {
  if (value === null) {
    throw new Error(`Sample fixture ${label} did not parse.`);
  }
  return value;
}

export const SAMPLE_PROGRAMME: PublicProgramme = must(
  parsePublicProgramme(SAMPLE_PROGRAMME_PAYLOAD),
  "programme",
);

export const SAMPLE_PAIRINGS: PublicPairings = must(
  parsePublicPairings(SAMPLE_PAIRINGS_PAYLOAD),
  "pairings",
);

export const SAMPLE_TEAM_LEADERBOARD_DATA: PublicTeamLeaderboardData = must(
  parsePublicTeamLeaderboard(SAMPLE_LEADERBOARD_PAYLOAD),
  "team leaderboard",
);

export const SAMPLE_TEAM_STANDINGS: PublicTeamLeaderboard = buildTeamLeaderboard(
  SAMPLE_TEAM_LEADERBOARD_DATA,
);

export const SAMPLE_LEADERBOARD_STATUS: LeaderboardStatus = must(
  leaderboardStatus(SAMPLE_TEAM_LEADERBOARD_DATA.rounds),
  "leaderboard status",
);

const parsedSampleCourse = parseCourseHoles(SAMPLE_COURSE_HOLES_PAYLOAD);
if (parsedSampleCourse.status !== "confirmed") {
  throw new Error("Sample fixture course holes did not parse.");
}

export const SAMPLE_COURSE_HOLES: CourseHolesConfirmed = parsedSampleCourse;

/** The sample guest Home header, with its phase derived from `today` like the live data. */
export function sampleGuestHomeEvent(today: string): GuestHomeEvent {
  return must(
    buildGuestHomeEvent({
      programme: SAMPLE_PROGRAMME,
      events: parsePublicEvents(SAMPLE_EVENTS_PAYLOAD, today),
      today,
    }),
    "guest home event",
  );
}

export type GuestDataSource = "sample" | "live";

/**
 * Chooses the guest data source. An explicit EXPO_PUBLIC_DEMO=1 (or "true") opt-in shows the
 * sample preview even when live settings are present; otherwise a build without a valid public
 * Supabase config falls back to the sample preview, and a configured build is live-only. Live
 * request failures never reach this function, so they never fall back to sample data.
 */
export function resolveGuestDataSource(input: {
  demoFlag: string | null | undefined;
  hasPublicConfig: boolean;
}): GuestDataSource {
  const flag = input.demoFlag?.trim().toLowerCase();
  if (flag === "1" || flag === "true") return "sample";
  if (!input.hasPublicConfig) return "sample";
  return "live";
}
