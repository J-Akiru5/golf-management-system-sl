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
  clubToday,
  dateRange,
  displayName,
  fmtTime,
  formatIsoDate,
  formatToPar,
  VENUE_LABEL,
} from "./shared/format";
