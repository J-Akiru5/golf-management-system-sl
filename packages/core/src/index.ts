/**
 * @teeline/core
 *
 * Pure, UI-free parsers and view models shared between the web app and the Expo app. No I/O, no
 * React, no DOM: every function takes the value it needs and returns a plain data shape. Missing,
 * partial or malformed payloads become empty or held states; numbers are never guessed.
 */

export {
  type CourseHole,
  type CourseHoles,
  type CourseHolesConfirmed,
  type CourseHolesUnconfirmed,
  type CourseTotals,
  courseTotals,
  HOLES_ON_A_CARD,
  parseCourseHoles,
  unconfirmedCourseHoles,
} from "./course/holes";

export {
  datePhase,
  type EventPhase,
  eventPhase,
  type PublicEvent,
  parsePublicEvent,
  parsePublicEvents,
  pickGuestEvent,
} from "./public/events";
export { buildGuestHomeEvent, type GuestHomeEvent } from "./public/home";
export {
  buildTeamLeaderboard,
  type LeaderboardGate,
  type LeaderboardStatus,
  leaderboardGate,
  leaderboardStatus,
  type PublicTeamLeaderboard,
  type PublicTeamLeaderboardData,
  type PublicTeamMember,
  type PublicTeamPlayerRow,
  type PublicTeamRound,
  type PublicTeamStanding,
  type PublicTeamState,
  type PublicTieBreak,
  parsePublicTeamLeaderboard,
  rankTeams,
  topTeams,
} from "./public/leaderboard";

export {
  openingPairingDay,
  type PairingDay,
  type PairingDayLike,
  type PairingGroup,
  type PairingPlayer,
  type PublicPairings,
  pairingsForDay,
  parsePublicPairings,
  type StartFormat,
} from "./public/pairings";
export {
  type PublicPlayerProfile,
  type PublicProgramme,
  type PublicTeeTimeDay,
  type PublicTeeTimePlayer,
  parsePublicProgramme,
  programmeDates,
} from "./public/programme";
export {
  heldReleaseSurfaces,
  PUBLIC_RELEASE_SURFACES,
  type PublicReleaseState,
  type PublicReleaseSurface,
  parsePublicReleaseState,
  releaseIsHeld,
} from "./public/release";
export {
  type GuestDataSource,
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
} from "./sample/guest";
export {
  clubToday,
  dateRange,
  displayName,
  fmtTime,
  formatIsoDate,
  formatToPar,
  VENUE_LABEL,
} from "./shared/format";
