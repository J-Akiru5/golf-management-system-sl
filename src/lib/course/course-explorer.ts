import {
  cardPar,
  HOLES_ON_A_CARD,
  holesComplete,
  parProblem,
  strokeIndexProblem,
} from "@/lib/data/course-data";
import type { Hole } from "@/lib/data/types";

/**
 * Course Explorer's pure view model.
 *
 * The only verified hole source is `public_course_holes(p_tournament)`, which returns par and
 * stroke index only when the event's course data is confirmed and all 18 holes are valid. This
 * module re-checks that gate with the same helpers the desk uses (`holesComplete`, `parProblem`,
 * `strokeIndexProblem`) so a malformed, partial or older payload can never render numbers. An
 * unconfirmed result carries no holes, par or stroke index at all.
 *
 * Nothing here stores or derives yardages, GPS coordinates or map positions.
 */

export const COURSE_HOLES_MIGRATION = "20261231000100_public_course_holes.sql";

export interface CourseHole {
  number: number;
  par: number;
  strokeIndex: number;
}

export interface CourseHolesConfirmed {
  status: "confirmed";
  confirmed: true;
  tournamentId: string | null;
  courseName: string;
  holes: readonly CourseHole[];
}

export interface CourseHolesUnconfirmed {
  status: "unconfirmed";
  confirmed: false;
  tournamentId: string | null;
  courseName: null;
  holes: readonly [];
}

export type CourseHoles = CourseHolesConfirmed | CourseHolesUnconfirmed;

export function unconfirmedCourseHoles(tournamentId: string | null = null): CourseHolesUnconfirmed {
  return {
    status: "unconfirmed",
    confirmed: false,
    tournamentId,
    courseName: null,
    holes: [],
  };
}

const asRecord = (value: unknown): Record<string, unknown> | null =>
  typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;

const asWholeNumber = (value: unknown): number | null =>
  typeof value === "number" && Number.isInteger(value) ? value : null;

function toHole(hole: CourseHole): Hole {
  return {
    id: `course-${hole.number}`,
    courseId: "course",
    number: hole.number,
    par: hole.par,
    strokeIndex: hole.strokeIndex,
  };
}

/**
 * Maps the `public_course_holes` jsonb to the explorer's state. Any missing, malformed or
 * incomplete payload falls back to the unconfirmed state with no par or stroke index.
 */
export function parseCourseHoles(value: unknown): CourseHoles {
  const raw = asRecord(value);
  if (!raw) return unconfirmedCourseHoles();

  const tournamentId =
    typeof raw.tournamentId === "string" && raw.tournamentId.trim() !== ""
      ? raw.tournamentId
      : null;

  if (raw.confirmed !== true) return unconfirmedCourseHoles(tournamentId);

  const courseName =
    typeof raw.courseName === "string" && raw.courseName.trim() !== ""
      ? raw.courseName.trim()
      : null;
  if (courseName === null) return unconfirmedCourseHoles(tournamentId);
  if (!Array.isArray(raw.holes)) return unconfirmedCourseHoles(tournamentId);

  const holes: CourseHole[] = [];
  for (const item of raw.holes) {
    const record = asRecord(item);
    if (!record) return unconfirmedCourseHoles(tournamentId);
    const number = asWholeNumber(record.number);
    const par = asWholeNumber(record.par);
    const strokeIndex = asWholeNumber(record.strokeIndex);
    if (number === null || par === null || strokeIndex === null) {
      return unconfirmedCourseHoles(tournamentId);
    }
    holes.push({ number, par, strokeIndex });
  }

  holes.sort((a, b) => a.number - b.number);
  const asHoles = holes.map(toHole);
  const numbers = new Set(holes.map((hole) => hole.number));
  const numbersValid =
    numbers.size === HOLES_ON_A_CARD &&
    holes.every((hole) => hole.number >= 1 && hole.number <= HOLES_ON_A_CARD);

  const valid =
    holes.length === HOLES_ON_A_CARD &&
    numbersValid &&
    holesComplete(asHoles) &&
    parProblem(asHoles) === null &&
    strokeIndexProblem(asHoles) === null;

  if (!valid) return unconfirmedCourseHoles(tournamentId);

  return {
    status: "confirmed",
    confirmed: true,
    tournamentId,
    courseName,
    holes,
  };
}

export interface CourseTotals {
  out: number;
  in: number;
  total: number;
}

/** Par totals derived from the hole rows only: front nine OUT, back nine IN, then Total. */
export function courseTotals(holes: readonly CourseHole[]): CourseTotals {
  const out = cardPar(holes.filter((hole) => hole.number <= 9).map(toHole));
  const inn = cardPar(holes.filter((hole) => hole.number >= 10).map(toHole));
  return { out, in: inn, total: out + inn };
}

/** A published group only needs its starting hole for the explorer's start-hole summary. */
export interface StartGroupLike {
  startHole: number;
}

/** The player's own published start, shaped like the portal's `starts` entries. */
export interface PlayerStartLike {
  hole: number | null;
  dayNumber?: number | null;
  time?: string | null;
}

export interface PlayerStart {
  hole: number;
  dayNumber: number | null;
  time: string | null;
}

export interface HoleStartCount {
  hole: number;
  groups: number;
}

export interface StartHoleInfo {
  /** True when the frozen published pairings carry at least one group. */
  drawPublished: boolean;
  /** Published groups by starting hole, ordered by hole. */
  startHoles: HoleStartCount[];
  /** The signed-in player's own published starts, only while their entry is published. */
  playerStarts: PlayerStart[];
}

export const EMPTY_START_INFO: StartHoleInfo = {
  drawPublished: false,
  startHoles: [],
  playerStarts: [],
};

const validHole = (value: number | null | undefined): number | null =>
  typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= HOLES_ON_A_CARD
    ? value
    : null;

/**
 * Builds the start-hole facts from published data only: the frozen published pairings for public
 * start holes, and the player's own published portal starts when their entry is published. The
 * live desk board is never an input.
 */
export function buildStartHoleInfo(input: {
  groups?: readonly StartGroupLike[] | null;
  entryPublished?: boolean;
  playerStarts?: readonly PlayerStartLike[] | null;
}): StartHoleInfo {
  const counts = new Map<number, number>();
  for (const group of input.groups ?? []) {
    const hole = validHole(group.startHole);
    if (hole === null) continue;
    counts.set(hole, (counts.get(hole) ?? 0) + 1);
  }
  const startHoles = [...counts.entries()]
    .map(([hole, groups]) => ({ hole, groups }))
    .sort((a, b) => a.hole - b.hole);

  const playerStarts: PlayerStart[] = [];
  if (input.entryPublished === true) {
    for (const start of input.playerStarts ?? []) {
      const hole = validHole(start.hole);
      if (hole === null) continue;
      const dayNumber =
        typeof start.dayNumber === "number" &&
        Number.isInteger(start.dayNumber) &&
        start.dayNumber > 0
          ? start.dayNumber
          : null;
      const time =
        typeof start.time === "string" && start.time.trim() !== "" ? start.time.trim() : null;
      playerStarts.push({ hole, dayNumber, time });
    }
    playerStarts.sort((a, b) => (a.dayNumber ?? 0) - (b.dayNumber ?? 0) || a.hole - b.hole);
  }

  return {
    drawPublished: startHoles.length > 0,
    startHoles,
    playerStarts,
  };
}

/** How many published groups start on one hole. */
export function groupStartsAt(info: StartHoleInfo, hole: number): number {
  return info.startHoles.find((entry) => entry.hole === hole)?.groups ?? 0;
}

/** The player's own published starts on one hole. */
export function playerStartsAt(info: StartHoleInfo, hole: number): PlayerStart[] {
  return info.playerStarts.filter((start) => start.hole === hole);
}
