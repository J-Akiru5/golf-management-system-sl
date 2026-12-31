/**
 * Player-submitted scorecards: the desk queue's pure helpers.
 *
 * A player's scorecard entry is personal and never official evidence. The desk reads pending rows,
 * compares them with the approved desk card, and decides whether to use or reject them. Nothing
 * here writes scoring evidence or changes an official score.
 */
import type { CardEntry, HoleDefinition, Scorecard } from "@/lib/scoring";
import { type CardValue, cardSignature } from "@/lib/scoring/submission";

export type PlayerScorecardStatus = "pending" | "accepted" | "rejected" | "superseded";

export interface PlayerScorecardHole {
  hole: number;
  strokes: number | null;
  pickedUp?: boolean;
}

export interface PlayerScorecardSubmission {
  id: string;
  clubId: string;
  roundId: string;
  registrationId: string;
  playerId: string;
  revision: number;
  status: PlayerScorecardStatus;
  captureKey: string;
  holes: PlayerScorecardHole[];
  writtenTotal: number | null;
  submittedAt: string;
  decidedBy: string | null;
  decidedAt: string | null;
  decisionReason: string | null;
  acceptedScorecardId: string | null;
}

const STATUSES: readonly PlayerScorecardStatus[] = [
  "pending",
  "accepted",
  "rejected",
  "superseded",
];

const REJECT_REASON_MIN = 3;
export const PLAYER_CARD_HISTORY_LIMIT = 20;

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function nonEmptyString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

function optionalString(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  return typeof value === "string" && value.trim() !== "" ? value : null;
}

function positiveInteger(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value > 0 ? value : null;
}

function readStatus(value: unknown): PlayerScorecardStatus | null {
  return typeof value === "string" && (STATUSES as readonly string[]).includes(value)
    ? (value as PlayerScorecardStatus)
    : null;
}

/** One hole in a player's submission. A pick-up has no stroke count; malformed holes are refused. */
export function parsePlayerScorecardHole(value: unknown): PlayerScorecardHole | null {
  const record = asRecord(value);
  if (!record) return null;
  const hole = positiveInteger(record.hole);
  if (hole === null) return null;

  const pickedUp = record.pickedUp === true;
  if (pickedUp) {
    // A pick-up never carries a stroke count. Anything else is not a shape we guess at.
    if (record.strokes !== null && record.strokes !== undefined) return null;
    return { hole, strokes: null, pickedUp: true };
  }

  if (record.strokes === null || record.strokes === undefined) {
    // A submitted hole with no value is kept blank rather than turned into a score.
    return { hole, strokes: null };
  }
  const strokes = positiveInteger(record.strokes);
  if (strokes === null) return null;
  return { hole, strokes };
}

/** Reads one `player_scorecards` row. A malformed row is dropped, never shown with guessed fields. */
export function parsePlayerScorecardRow(value: unknown): PlayerScorecardSubmission | null {
  const record = asRecord(value);
  if (!record) return null;

  const id = nonEmptyString(record.id);
  const clubId = nonEmptyString(record.club_id);
  const roundId = nonEmptyString(record.round_id);
  const registrationId = nonEmptyString(record.registration_id);
  const playerId = nonEmptyString(record.player_id);
  const revision = positiveInteger(record.revision);
  const status = readStatus(record.status);
  const captureKey = nonEmptyString(record.capture_key);
  const submittedAt = nonEmptyString(record.submitted_at);
  if (
    !id ||
    !clubId ||
    !roundId ||
    !registrationId ||
    !playerId ||
    revision === null ||
    !status ||
    !captureKey ||
    !submittedAt ||
    !Number.isFinite(Date.parse(submittedAt))
  ) {
    return null;
  }

  if (!Array.isArray(record.holes) || record.holes.length === 0) return null;
  const holes: PlayerScorecardHole[] = [];
  const seen = new Set<number>();
  for (const raw of record.holes) {
    const hole = parsePlayerScorecardHole(raw);
    if (!hole || seen.has(hole.hole)) return null;
    seen.add(hole.hole);
    holes.push(hole);
  }

  let writtenTotal: number | null = null;
  if (record.written_total !== null && record.written_total !== undefined) {
    writtenTotal = positiveInteger(record.written_total);
    if (writtenTotal === null) return null;
  }

  return {
    id,
    clubId,
    roundId,
    registrationId,
    playerId,
    revision,
    status,
    captureKey,
    holes,
    writtenTotal,
    submittedAt,
    decidedBy: optionalString(record.decided_by),
    decidedAt: optionalString(record.decided_at),
    decisionReason: optionalString(record.decision_reason),
    acceptedScorecardId: optionalString(record.accepted_scorecard_id),
  };
}

/** The cell text for one submitted hole: "X" for a pick-up, a number, or blank when missing. */
export function playerCardHoleValue(hole: PlayerScorecardHole): string | null {
  if (hole.pickedUp === true) return "X";
  return hole.strokes === null ? null : String(hole.strokes);
}

/**
 * Turns a player's submitted holes into the desk form's cell strings. Every hole in the round is
 * present; a hole the player did not send stays blank rather than getting a guessed score.
 */
export function playerCardStrokesFor(
  holes: readonly HoleDefinition[],
  submitted: readonly PlayerScorecardHole[],
): Record<number, string> {
  const byHole = new Map(submitted.map((hole) => [hole.hole, hole]));
  return Object.fromEntries(
    holes.map((hole) => {
      const entry = byHole.get(hole.number);
      const value = entry ? (playerCardHoleValue(entry) ?? "") : "";
      return [hole.number, value];
    }),
  );
}

export type RejectReasonCheck = { ok: true; reason: string } | { ok: false; message: string };

/** A rejection needs a real reason of at least 3 characters, trimmed. */
export function validatePlayerCardRejectReason(raw: string | null | undefined): RejectReasonCheck {
  const reason = (raw ?? "").trim();
  if (reason.length < REJECT_REASON_MIN) {
    return {
      ok: false,
      message: `A rejection needs a reason of at least ${REJECT_REASON_MIN} characters.`,
    };
  }
  return { ok: true, reason };
}

/** Only a pending row may be accepted or rejected. Decided rows are final and immutable. */
export function canDecidePlayerCard(
  submission: Pick<PlayerScorecardSubmission, "status">,
): boolean {
  return submission.status === "pending";
}

export interface PlayerCardDecisionSummary {
  status: PlayerScorecardStatus;
  canDecide: boolean;
  acceptedScorecardId: string | null;
  reason: string | null;
}

export function summarisePlayerCardDecision(
  row: Pick<PlayerScorecardSubmission, "status" | "decisionReason" | "acceptedScorecardId">,
): PlayerCardDecisionSummary {
  return {
    status: row.status,
    canDecide: row.status === "pending",
    acceptedScorecardId: row.status === "accepted" ? row.acceptedScorecardId : null,
    reason: row.status === "rejected" ? row.decisionReason : null,
  };
}

function queueKey(row: Pick<PlayerScorecardSubmission, "roundId" | "playerId">): string {
  return `${row.roundId}:${row.playerId}`;
}

function submittedTime(row: Pick<PlayerScorecardSubmission, "submittedAt">): number {
  const value = Date.parse(row.submittedAt);
  return Number.isFinite(value) ? value : 0;
}

function decidedTime(row: PlayerScorecardSubmission): number {
  const value = Date.parse(row.decidedAt ?? row.submittedAt);
  return Number.isFinite(value) ? value : submittedTime(row);
}

export interface PlayerCardQueue {
  /** Waiting rows, latest revision per player for the round, oldest first. */
  pending: PlayerScorecardSubmission[];
  /** Latest accepted or rejected row per player for the round, newest decision first. */
  history: PlayerScorecardSubmission[];
}

/**
 * Splits the loaded rows into the pending queue and the read-only history.
 *
 * Superseded rows never appear. A player has at most one pending row (the newest revision), and
 * history keeps only that player's latest decision for the round so a corrected later submission
 * does not leave an older decision beside it.
 */
export function buildPlayerCardQueue(rows: readonly PlayerScorecardSubmission[]): PlayerCardQueue {
  const pendingByPlayer = new Map<string, PlayerScorecardSubmission>();
  const historyByPlayer = new Map<string, PlayerScorecardSubmission>();

  for (const row of rows) {
    const key = queueKey(row);
    if (row.status === "pending") {
      const existing = pendingByPlayer.get(key);
      if (
        !existing ||
        row.revision > existing.revision ||
        (row.revision === existing.revision && submittedTime(row) > submittedTime(existing))
      ) {
        pendingByPlayer.set(key, row);
      }
      continue;
    }
    if (row.status !== "accepted" && row.status !== "rejected") continue;
    const existing = historyByPlayer.get(key);
    if (
      !existing ||
      decidedTime(row) > decidedTime(existing) ||
      (decidedTime(row) === decidedTime(existing) && row.revision > existing.revision)
    ) {
      historyByPlayer.set(key, row);
    }
  }

  const pending = [...pendingByPlayer.values()].sort((left, right) => {
    const time = submittedTime(left) - submittedTime(right);
    if (time !== 0) return time;
    if (left.playerId !== right.playerId) return left.playerId < right.playerId ? -1 : 1;
    return left.revision - right.revision;
  });

  const history = [...historyByPlayer.values()]
    .sort((left, right) => {
      const time = decidedTime(right) - decidedTime(left);
      if (time !== 0) return time;
      return right.revision - left.revision;
    })
    .slice(0, PLAYER_CARD_HISTORY_LIMIT);

  return { pending, history };
}

export type PlayerCardDiffState = "match" | "mismatch" | "no_desk_card";

export interface PlayerCardHoleDiff {
  hole: number;
  submitted: string | null;
  desk: string | null;
  state: PlayerCardDiffState;
}

export interface PlayerCardWrittenTotalDiff {
  submitted: number | null;
  desk: number | null;
  state: "match" | "mismatch" | "unknown";
}

export interface PlayerCardDiff {
  deskCardId: string | null;
  deskCardRevision: number | null;
  holes: PlayerCardHoleDiff[];
  mismatchCount: number;
  writtenTotal: PlayerCardWrittenTotalDiff;
}

/** The newest approved desk card for a player, or null when the desk has not approved one yet. */
export function latestApprovedDeskCard(
  cards: readonly Scorecard[],
  playerId: string,
): Scorecard | null {
  return (
    cards
      .filter((card) => card.playerId === playerId && card.status === "approved")
      .sort((left, right) => right.revision - left.revision)[0] ?? null
  );
}

function deskEntryValue(entry: CardEntry | undefined): string | null {
  if (!entry) return null;
  if (entry.pickedUp === true) return "X";
  return entry.strokes === null ? null : String(entry.strokes);
}

/**
 * Marks every hole of the player's submission against the approved desk card for that player.
 * A mismatch is highlighted for the desk and never resolved here; the desk card stays authoritative.
 */
export function buildPlayerCardDiff(
  submission: Pick<PlayerScorecardSubmission, "holes" | "writtenTotal">,
  cards: readonly Scorecard[],
  playerId: string,
  holeNumbers: readonly number[],
): PlayerCardDiff {
  const deskCard = latestApprovedDeskCard(cards, playerId);
  const submittedByHole = new Map(submission.holes.map((hole) => [hole.hole, hole]));
  const deskByHole = new Map((deskCard?.entries ?? []).map((entry) => [entry.hole, entry]));

  const holes = holeNumbers.map((holeNumber): PlayerCardHoleDiff => {
    const submittedHole = submittedByHole.get(holeNumber);
    const submitted = submittedHole ? playerCardHoleValue(submittedHole) : null;
    if (!deskCard) {
      return { hole: holeNumber, submitted, desk: null, state: "no_desk_card" };
    }
    const desk = deskEntryValue(deskByHole.get(holeNumber));
    return {
      hole: holeNumber,
      submitted,
      desk,
      state: submitted === desk ? "match" : "mismatch",
    };
  });

  const mismatchCount = holes.filter((hole) => hole.state === "mismatch").length;

  let writtenState: PlayerCardWrittenTotalDiff["state"] = "unknown";
  if (
    deskCard &&
    submission.writtenTotal !== null &&
    deskCard.writtenTotal !== null &&
    deskCard.writtenTotal !== undefined
  ) {
    writtenState = submission.writtenTotal === deskCard.writtenTotal ? "match" : "mismatch";
  }

  return {
    deskCardId: deskCard?.id ?? null,
    deskCardRevision: deskCard?.revision ?? null,
    holes,
    mismatchCount,
    writtenTotal: {
      submitted: submission.writtenTotal,
      desk: deskCard?.writtenTotal ?? null,
      state: writtenState,
    },
  };
}

/**
 * The latest approved desk card whose holes are identical to the given entries. Used when the desk
 * confirms a prefill that matches an already approved card, so the submission can be linked to it.
 */
export function findApprovedCardForEntries(
  cards: readonly Scorecard[],
  playerId: string,
  entries: readonly CardValue[],
): Scorecard | null {
  const signature = cardSignature(entries);
  return (
    cards
      .filter(
        (card) =>
          card.playerId === playerId &&
          card.status === "approved" &&
          cardSignature(card.entries) === signature,
      )
      .sort((left, right) => right.revision - left.revision)[0] ?? null
  );
}

/** The submission being carried from the queue into the desk workspace, kept per round. */
export interface PendingPlayerCardLink {
  roundId: string;
  submissionId: string;
  playerId: string;
  revision: number;
}

export function pendingPlayerCardLinkKey(roundId: string): string {
  return `teeline:player-card-link:${roundId}`;
}

export function serializePendingPlayerCardLink(link: PendingPlayerCardLink): string {
  return JSON.stringify({
    roundId: link.roundId,
    submissionId: link.submissionId,
    playerId: link.playerId,
    revision: link.revision,
  });
}

export function parsePendingPlayerCardLink(
  raw: string | null | undefined,
): PendingPlayerCardLink | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    const record = asRecord(parsed);
    if (!record) return null;
    const roundId = nonEmptyString(record.roundId);
    const submissionId = nonEmptyString(record.submissionId);
    const playerId = nonEmptyString(record.playerId);
    const revision = positiveInteger(record.revision);
    if (!roundId || !submissionId || !playerId || revision === null) return null;
    return { roundId, submissionId, playerId, revision };
  } catch {
    return null;
  }
}

/** A local readable time for a submitted or decided timestamp, or null when it cannot be read. */
export function formatPlayerCardTime(value: string | null | undefined): string | null {
  if (!value) return null;
  const time = Date.parse(value);
  if (!Number.isFinite(time)) return null;
  return new Date(time).toLocaleString();
}
