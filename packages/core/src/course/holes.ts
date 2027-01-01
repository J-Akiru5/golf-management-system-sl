/**
 * Verified course holes for Course Explorer: the `public_course_holes(p_tournament)` payload.
 * Ported from the web's `src/lib/course/course-explorer.ts` (parser and par totals) so web and
 * mobile apply the same gate. Only hole number, par and stroke index exist in the model; there
 * are no yardages, GPS coordinates, maps or tee ratings, and nothing is derived or guessed.
 *
 * The database returns holes only while the event confirms its course data and all 18 holes are
 * valid; this parser re-checks the same rules on the client so a malformed, partial or older
 * payload can never render numbers.
 */

export const HOLES_ON_A_CARD = 18;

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

  const numbers = new Set(holes.map((hole) => hole.number));
  const numbersValid =
    numbers.size === HOLES_ON_A_CARD &&
    holes.every((hole) => hole.number >= 1 && hole.number <= HOLES_ON_A_CARD);
  const parsValid =
    holes.length === HOLES_ON_A_CARD && holes.every((hole) => hole.par >= 3 && hole.par <= 6);
  const strokeIndexes = new Set(holes.map((hole) => hole.strokeIndex));
  const strokeIndexesValid =
    strokeIndexes.size === HOLES_ON_A_CARD &&
    holes.every((hole) => hole.strokeIndex >= 1 && hole.strokeIndex <= HOLES_ON_A_CARD);

  if (!(numbersValid && parsValid && strokeIndexesValid)) {
    return unconfirmedCourseHoles(tournamentId);
  }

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

/** Par totals derived from the verified hole rows only: front nine OUT, back nine IN, Total. */
export function courseTotals(holes: readonly CourseHole[]): CourseTotals {
  let out = 0;
  let inn = 0;
  for (const hole of holes) {
    if (hole.number <= 9) out += hole.par;
    else if (hole.number >= 10) inn += hole.par;
  }
  return { out, in: inn, total: out + inn };
}
