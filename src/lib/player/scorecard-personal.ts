import { PROPOSED_SCORING_RULES } from "@/lib/scoring/defaults";
import { allocateHandicapStrokes } from "@/lib/scoring/handicap";
import { stablefordPoints } from "@/lib/scoring/stableford";
import type { HoleDefinition } from "@/lib/scoring/types";
import type {
  PersonalCardHoleInput,
  PersonalCardStatus,
  SubmitFailureReason,
} from "./scorecard-intake";

/**
 * The personal scorecard's pure state: hole drafts, totals, the offline queue and the stable
 * capture key. No I/O and no React here, so the rules are unit tested without a browser or database.
 *
 * The card is the player's own working copy. It is never official: the desk reviews submissions and
 * the desk-confirmed card stays authoritative. Stableford points and handicap allocation are
 * imported from `src/lib/scoring`, never re-implemented here.
 */

/** UI input guard from the shared proposed limits. The round's own limits stay the RPC's call. */
export const PERSONAL_STROKE_MIN = PROPOSED_SCORING_RULES.strokeLimits.min;
export const PERSONAL_STROKE_MAX = PROPOSED_SCORING_RULES.strokeLimits.max;
export const DEFAULT_HOLE_COUNT = 18;
export const MAX_STORED_ROUNDS = 4;

export interface PersonalHoleDraft {
  strokes: number | null;
  pickedUp: boolean;
}

export type PersonalHoles = Record<number, PersonalHoleDraft>;

export interface QueuedSubmission {
  captureKey: string;
  roundId: string;
  holes: PersonalCardHoleInput[];
  writtenTotal: number | null;
  attempts: number;
  queuedAt: string;
  lastAttemptAt: string | null;
  lastError: SubmitFailureReason | null;
}

export interface PersonalDraftState {
  roundKey: string;
  roundId: string | null;
  dayNumber: number;
  playDate: string;
  holeCount: number;
  holes: PersonalHoles;
  captureKey: string;
  lastSyncedCaptureKey: string | null;
  lastSyncedRevision: number | null;
  lastSyncedAt: string | null;
  updatedAt: string;
  queue: QueuedSubmission[];
}

/** What is written to the phone, one draft per round keyed by the signed-in account. */
export interface CardStorageState {
  version: 1;
  userId: string;
  rounds: Record<string, PersonalDraftState>;
  updatedAt: string;
}

export interface PersonalCardSummary {
  holeCount: number;
  entered: number;
  complete: boolean;
  missing: number[];
  pickups: number;
  gross: number | null;
  frontGross: number | null;
  backGross: number | null;
  net: number | null;
  frontNet: number | null;
  backNet: number | null;
  grossPoints: number | null;
  frontPoints: number | null;
  backPoints: number | null;
  netPoints: number | null;
  hasHoleData: boolean;
  hasHandicap: boolean;
}

export function generateCaptureKey(): string {
  const cryptoObj = globalThis.crypto;
  if (cryptoObj && typeof cryptoObj.randomUUID === "function") {
    return cryptoObj.randomUUID();
  }
  const random = Math.random().toString(36).slice(2, 12);
  return `card-${Date.now().toString(36)}-${random}`.slice(0, 80);
}

export function roundKeyFor(input: {
  tournamentId: string;
  roundId: string | null;
  dayNumber: number;
  playDate: string;
}): string {
  return input.roundId
    ? `round:${input.roundId}`
    : `day:${input.tournamentId}:${input.dayNumber}:${input.playDate}`;
}

export function isValidPersonalStrokes(value: number): boolean {
  return Number.isInteger(value) && value >= PERSONAL_STROKE_MIN && value <= PERSONAL_STROKE_MAX;
}

function normaliseDraftHole(value: unknown): PersonalHoleDraft | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  if (raw.pickedUp === true) return { strokes: null, pickedUp: true };
  if (raw.pickedUp !== false) return null;
  const strokes = raw.strokes;
  if (typeof strokes !== "number" || !isValidPersonalStrokes(strokes)) return null;
  return { strokes, pickedUp: false };
}

export function createPersonalDraftState(input: {
  roundKey: string;
  roundId: string | null;
  dayNumber: number;
  playDate: string;
  holeCount?: number;
  captureKey?: string;
  now: string;
}): PersonalDraftState {
  const holeCount = Math.max(1, Math.trunc(input.holeCount ?? DEFAULT_HOLE_COUNT));
  return {
    roundKey: input.roundKey,
    roundId: input.roundId,
    dayNumber: input.dayNumber,
    playDate: input.playDate,
    holeCount,
    holes: {},
    captureKey: input.captureKey ?? generateCaptureKey(),
    lastSyncedCaptureKey: null,
    lastSyncedRevision: null,
    lastSyncedAt: null,
    updatedAt: input.now,
    queue: [],
  };
}

export function holeNumbers(state: Pick<PersonalDraftState, "holeCount">): number[] {
  return Array.from({ length: state.holeCount }, (_, index) => index + 1);
}

export function holeDraft(
  state: Pick<PersonalDraftState, "holes">,
  hole: number,
): PersonalHoleDraft {
  return state.holes[hole] ?? { strokes: null, pickedUp: false };
}

export function holeHasScore(hole: PersonalHoleDraft | undefined): boolean {
  if (!hole) return false;
  if (hole.pickedUp) return true;
  return typeof hole.strokes === "number" && isValidPersonalStrokes(hole.strokes);
}

/**
 * One tap on the stepper. From an empty hole, plus starts at par when the verified par is known,
 * otherwise at the minimum. Minus below the minimum clears the hole.
 */
export function stepperStroke(
  current: number | null,
  direction: 1 | -1,
  par: number | null,
): number | null {
  if (direction === 1) {
    if (current === null) {
      return typeof par === "number" && isValidPersonalStrokes(par) ? par : PERSONAL_STROKE_MIN;
    }
    return Math.min(PERSONAL_STROKE_MAX, current + 1);
  }
  if (current === null || current <= PERSONAL_STROKE_MIN) return null;
  return current - 1;
}

function queueMatchesCaptureKey(state: PersonalDraftState): QueuedSubmission | null {
  return state.queue.find((item) => item.captureKey === state.captureKey) ?? null;
}

function rotateKeyIfNeeded(
  state: PersonalDraftState,
  newKey?: string,
): { captureKey: string; queue: QueuedSubmission[]; rotated: boolean } {
  const pending = queueMatchesCaptureKey(state);
  const attempted = pending !== null && pending.attempts > 0;
  const alreadySent = state.lastSyncedCaptureKey === state.captureKey;
  if (!attempted && !alreadySent) {
    return { captureKey: state.captureKey, queue: state.queue, rotated: false };
  }
  const nextKey = newKey && newKey !== state.captureKey ? newKey : generateCaptureKey();
  // A card edited after a send or an attempt is a new revision with a new key. Any queued copy of
  // the old key is dropped here; the desk keeps at most one pending row per player and round.
  return {
    captureKey: nextKey,
    queue: state.queue.filter((item) => item.captureKey !== state.captureKey),
    rotated: true,
  };
}

function withHoleChange(
  state: PersonalDraftState,
  hole: number,
  next: PersonalHoleDraft | null,
  now: string,
  newKey?: string,
): PersonalDraftState {
  if (!Number.isInteger(hole) || hole < 1 || hole > state.holeCount) return state;
  const currently = state.holes[hole];
  if (
    (currently === undefined && next === null) ||
    (currently &&
      next &&
      currently.pickedUp === next.pickedUp &&
      currently.strokes === next.strokes)
  ) {
    return state;
  }

  const holes: PersonalHoles = { ...state.holes };
  if (next === null) delete holes[hole];
  else holes[hole] = next;

  const keyChange = rotateKeyIfNeeded(state, newKey);
  let nextState: PersonalDraftState = {
    ...state,
    holes,
    captureKey: keyChange.captureKey,
    queue: keyChange.queue,
    updatedAt: now,
  };

  // A queued submission that has never been attempted follows the draft edits under the same key.
  const pending = nextState.queue.find((item) => item.captureKey === nextState.captureKey);
  if (pending && pending.attempts === 0) {
    const submission = submissionFor(nextState);
    nextState = {
      ...nextState,
      queue: submission
        ? nextState.queue.map((item) =>
            item.captureKey === pending.captureKey
              ? {
                  ...item,
                  holes: submission.holes,
                  writtenTotal: submission.writtenTotal,
                }
              : item,
          )
        : nextState.queue.filter((item) => item.captureKey !== pending.captureKey),
    };
  }
  return nextState;
}

export function setHoleStrokes(
  state: PersonalDraftState,
  hole: number,
  strokes: number | null,
  now: string,
  newKey?: string,
): PersonalDraftState {
  if (strokes === null) return withHoleChange(state, hole, null, now, newKey);
  if (!isValidPersonalStrokes(strokes)) return state;
  return withHoleChange(state, hole, { strokes, pickedUp: false }, now, newKey);
}

export function setHolePickedUp(
  state: PersonalDraftState,
  hole: number,
  pickedUp: boolean,
  now: string,
  newKey?: string,
): PersonalDraftState {
  if (!pickedUp) return withHoleChange(state, hole, null, now, newKey);
  return withHoleChange(state, hole, { strokes: null, pickedUp: true }, now, newKey);
}

export function clearHole(
  state: PersonalDraftState,
  hole: number,
  now: string,
  newKey?: string,
): PersonalDraftState {
  return withHoleChange(state, hole, null, now, newKey);
}

/** The payload for `player_submit_scorecard`, or null while any hole is missing or invalid. */
export function submissionFor(
  state: Pick<PersonalDraftState, "holes" | "holeCount">,
): { holes: PersonalCardHoleInput[]; writtenTotal: number | null } | null {
  const holes: PersonalCardHoleInput[] = [];
  let gross = 0;
  for (let hole = 1; hole <= state.holeCount; hole += 1) {
    const draft = state.holes[hole];
    if (!draft) return null;
    if (draft.pickedUp) {
      holes.push({ hole, strokes: null, pickedUp: true });
      continue;
    }
    if (draft.strokes === null || !isValidPersonalStrokes(draft.strokes)) return null;
    holes.push({ hole, strokes: draft.strokes, pickedUp: false });
    gross += draft.strokes;
  }
  return { holes, writtenTotal: gross > 0 ? gross : null };
}

function validDefinitions(
  definitions: readonly HoleDefinition[] | null | undefined,
  holeCount: number,
): HoleDefinition[] | null {
  if (!definitions || definitions.length !== holeCount) return null;
  const byHole = new Map(definitions.map((hole) => [hole.number, hole]));
  const seenIndex = new Set<number>();
  const ordered: HoleDefinition[] = [];
  for (let number = 1; number <= holeCount; number += 1) {
    const hole = byHole.get(number);
    if (!hole) return null;
    if (!Number.isInteger(hole.par) || hole.par < 1) return null;
    if (
      !Number.isInteger(hole.strokeIndex) ||
      hole.strokeIndex < 1 ||
      hole.strokeIndex > holeCount ||
      seenIndex.has(hole.strokeIndex)
    ) {
      return null;
    }
    seenIndex.add(hole.strokeIndex);
    ordered.push(hole);
  }
  return ordered;
}

/**
 * Front 9, back 9, gross, net and Stableford totals for the personal card. Totals cover the holes
 * entered so far, so a card in progress still shows running figures. Net and Stableford return
 * null when verified hole data (par and stroke index) or the playing handicap is missing.
 */
export function personalCardSummary(
  holes: PersonalHoles,
  holeCount: number,
  definitions: readonly HoleDefinition[] | null | undefined,
  playingHandicap: number | null,
): PersonalCardSummary {
  const orderedDefinitions = validDefinitions(definitions, holeCount);
  const hasHoleData = orderedDefinitions !== null;
  const hasHandicap =
    typeof playingHandicap === "number" && Number.isInteger(playingHandicap) && hasHoleData;
  const allocation =
    orderedDefinitions && hasHandicap
      ? allocateHandicapStrokes(playingHandicap, orderedDefinitions)
      : null;
  const definitionByHole = new Map(
    (orderedDefinitions ?? []).map((hole) => [hole.number, hole] as const),
  );
  const frontTo = Math.min(9, holeCount);

  let entered = 0;
  let enteredFront = 0;
  let enteredBack = 0;
  let pickups = 0;
  let gross = 0;
  let frontGross = 0;
  let backGross = 0;
  let net = 0;
  let frontNet = 0;
  let backNet = 0;
  let grossPoints = 0;
  let frontPoints = 0;
  let backPoints = 0;
  let netPoints = 0;
  const missing: number[] = [];

  for (let number = 1; number <= holeCount; number += 1) {
    const draft = holes[number];
    if (!draft) {
      missing.push(number);
      continue;
    }
    const isFront = number <= frontTo;
    if (draft.pickedUp) {
      entered += 1;
      pickups += 1;
      if (isFront) enteredFront += 1;
      else enteredBack += 1;
      // A pick-up scores 0 points and adds no strokes, matching the scoring engine.
      continue;
    }
    if (draft.strokes === null || !isValidPersonalStrokes(draft.strokes)) {
      missing.push(number);
      continue;
    }
    entered += 1;
    if (isFront) enteredFront += 1;
    else enteredBack += 1;
    gross += draft.strokes;
    if (isFront) frontGross += draft.strokes;
    else backGross += draft.strokes;

    if (orderedDefinitions) {
      const definition = definitionByHole.get(number);
      if (definition) {
        const points = stablefordPoints(definition.par, draft.strokes);
        grossPoints += points;
        if (isFront) frontPoints += points;
        else backPoints += points;
      }
      if (allocation) {
        const received = allocation.get(number) ?? 0;
        const netStrokes = draft.strokes - received;
        net += netStrokes;
        if (isFront) frontNet += netStrokes;
        else backNet += netStrokes;
        if (definition) {
          const points = stablefordPoints(definition.par, netStrokes);
          netPoints += points;
        }
      }
    }
  }

  const hasBack = holeCount > 9;
  const anyEntered = entered > 0;
  const anyNet = hasHoleData && hasHandicap;
  return {
    holeCount,
    entered,
    complete: missing.length === 0,
    missing,
    pickups,
    gross: anyEntered ? gross : null,
    frontGross: enteredFront > 0 ? frontGross : null,
    backGross: hasBack && enteredBack > 0 ? backGross : null,
    net: anyNet && anyEntered ? net : null,
    frontNet: anyNet && enteredFront > 0 ? frontNet : null,
    backNet: anyNet && hasBack && enteredBack > 0 ? backNet : null,
    grossPoints: hasHoleData && anyEntered ? grossPoints : null,
    frontPoints: hasHoleData && enteredFront > 0 ? frontPoints : null,
    backPoints: hasHoleData && hasBack && enteredBack > 0 ? backPoints : null,
    netPoints: anyNet && anyEntered ? netPoints : null,
    hasHoleData,
    hasHandicap,
  };
}

/* ---------------------------------------------------------------------------------------------- */
/* Offline queue: one queued item per capture key, idempotent retry on the same key.              */
/* ---------------------------------------------------------------------------------------------- */

export function pendingSubmission(
  state: Pick<PersonalDraftState, "queue">,
): QueuedSubmission | null {
  return state.queue[0] ?? null;
}

export function isRetryableReason(reason: SubmitFailureReason | null): boolean {
  return reason === null || reason === "network" || reason === "auth" || reason === "unknown";
}

/** Bounded backoff between automatic retries. The key never changes between retries. */
export function nextRetryDelayMs(attempts: number): number {
  const steps = [5000, 15000, 45000, 60000];
  const index = Math.min(Math.max(0, attempts - 1), steps.length - 1);
  return steps[index] ?? 60000;
}

export function shouldAutoFlush(
  state: Pick<PersonalDraftState, "queue">,
  online: boolean,
  nowMs: number,
): boolean {
  if (!online) return false;
  const item = pendingSubmission(state);
  if (!item) return false;
  if (item.lastError !== null && !isRetryableReason(item.lastError)) return false;
  if (item.lastAttemptAt === null) return true;
  const last = Date.parse(item.lastAttemptAt);
  if (!Number.isFinite(last)) return true;
  return nowMs >= last + nextRetryDelayMs(item.attempts);
}

/**
 * Queues the current draft under its capture key. Calling it again on the same key is a no-op,
 * so a double tap or a retry can never create a second queued submission.
 */
export function enqueueSubmission(
  state: PersonalDraftState,
  now: string,
  roundId?: string | null,
): PersonalDraftState {
  const submission = submissionFor(state);
  const effectiveRoundId = roundId ?? state.roundId;
  if (!submission || !effectiveRoundId) return state;
  const existing = state.queue.find((item) => item.captureKey === state.captureKey);
  if (existing) {
    return {
      ...state,
      roundId: effectiveRoundId,
      queue: state.queue.map((item) =>
        item.captureKey === state.captureKey
          ? {
              ...item,
              roundId: effectiveRoundId,
              holes: submission.holes,
              writtenTotal: submission.writtenTotal,
            }
          : item,
      ),
    };
  }
  const item: QueuedSubmission = {
    captureKey: state.captureKey,
    roundId: effectiveRoundId,
    holes: submission.holes,
    writtenTotal: submission.writtenTotal,
    attempts: 0,
    queuedAt: now,
    lastAttemptAt: null,
    lastError: null,
  };
  return {
    ...state,
    roundId: effectiveRoundId,
    queue: [...state.queue.filter((candidate) => candidate.captureKey === state.captureKey), item],
    updatedAt: now,
  };
}

export function markAttempt(
  state: PersonalDraftState,
  captureKey: string,
  now: string,
): PersonalDraftState {
  return {
    ...state,
    updatedAt: now,
    queue: state.queue.map((item) =>
      item.captureKey === captureKey
        ? { ...item, attempts: item.attempts + 1, lastAttemptAt: now }
        : item,
    ),
  };
}

export function acknowledgeSubmission(
  state: PersonalDraftState,
  captureKey: string,
  result: { status: PersonalCardStatus; revision: number | null },
  now: string,
): PersonalDraftState {
  return {
    ...state,
    queue: state.queue.filter((item) => item.captureKey !== captureKey),
    lastSyncedCaptureKey: captureKey,
    lastSyncedRevision: result.revision ?? state.lastSyncedRevision,
    lastSyncedAt: now,
    updatedAt: now,
  };
}

export function failSubmission(
  state: PersonalDraftState,
  captureKey: string,
  reason: SubmitFailureReason,
  now: string,
): PersonalDraftState {
  const recoverable = isRetryableReason(reason) || reason === "not_installed";
  return {
    ...state,
    updatedAt: now,
    queue: recoverable
      ? state.queue.map((item) =>
          item.captureKey === captureKey
            ? { ...item, lastError: reason, lastAttemptAt: now }
            : item,
        )
      : state.queue.filter((item) => item.captureKey !== captureKey),
  };
}

/* ---------------------------------------------------------------------------------------------- */
/* Local storage shape: validated on read so a bad or foreign record is ignored, not half-used.   */
/* ---------------------------------------------------------------------------------------------- */

const FAILURE_REASONS: readonly SubmitFailureReason[] = [
  "not_installed",
  "round_closed",
  "capture_key_reused",
  "auth",
  "invalid",
  "network",
  "unknown",
];

function parseHoleInput(value: unknown): PersonalCardHoleInput | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  if (typeof raw.hole !== "number" || !Number.isInteger(raw.hole) || raw.hole < 1) return null;
  if (raw.pickedUp === true) return { hole: raw.hole, strokes: null, pickedUp: true };
  if (
    typeof raw.strokes !== "number" ||
    !isValidPersonalStrokes(raw.strokes) ||
    raw.pickedUp !== false
  ) {
    return null;
  }
  return { hole: raw.hole, strokes: raw.strokes, pickedUp: false };
}

function parseQueued(value: unknown): QueuedSubmission | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  if (typeof raw.captureKey !== "string" || raw.captureKey.trim() === "") return null;
  if (typeof raw.roundId !== "string" || raw.roundId.trim() === "") return null;
  if (!Array.isArray(raw.holes)) return null;
  const holes = raw.holes
    .map(parseHoleInput)
    .filter((hole): hole is PersonalCardHoleInput => hole !== null);
  if (holes.length !== raw.holes.length || holes.length === 0) return null;
  const writtenTotal =
    typeof raw.writtenTotal === "number" &&
    Number.isInteger(raw.writtenTotal) &&
    raw.writtenTotal > 0
      ? raw.writtenTotal
      : null;
  const attempts =
    typeof raw.attempts === "number" && Number.isInteger(raw.attempts) && raw.attempts >= 0
      ? raw.attempts
      : 0;
  const lastError =
    typeof raw.lastError === "string" &&
    (FAILURE_REASONS as readonly string[]).includes(raw.lastError)
      ? (raw.lastError as SubmitFailureReason)
      : null;
  return {
    captureKey: raw.captureKey,
    roundId: raw.roundId,
    holes,
    writtenTotal,
    attempts,
    queuedAt: typeof raw.queuedAt === "string" ? raw.queuedAt : "",
    lastAttemptAt: typeof raw.lastAttemptAt === "string" ? raw.lastAttemptAt : null,
    lastError,
  };
}

function parseDraft(value: unknown): PersonalDraftState | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  if (typeof raw.roundKey !== "string" || raw.roundKey.trim() === "") return null;
  if (typeof raw.captureKey !== "string" || raw.captureKey.trim() === "") return null;
  const holeCount =
    typeof raw.holeCount === "number" && Number.isInteger(raw.holeCount) && raw.holeCount > 0
      ? raw.holeCount
      : null;
  if (holeCount === null) return null;
  const holes: PersonalHoles = {};
  if (typeof raw.holes === "object" && raw.holes !== null && !Array.isArray(raw.holes)) {
    for (const [key, item] of Object.entries(raw.holes as Record<string, unknown>)) {
      const hole = Number(key);
      if (!Number.isInteger(hole) || hole < 1 || hole > holeCount) continue;
      const parsed = normaliseDraftHole(item);
      if (parsed) holes[hole] = parsed;
    }
  }
  const queue = Array.isArray(raw.queue)
    ? raw.queue.map(parseQueued).filter((item): item is QueuedSubmission => item !== null)
    : [];
  return {
    roundKey: raw.roundKey,
    roundId: typeof raw.roundId === "string" && raw.roundId !== "" ? raw.roundId : null,
    dayNumber:
      typeof raw.dayNumber === "number" && Number.isInteger(raw.dayNumber) && raw.dayNumber > 0
        ? raw.dayNumber
        : 1,
    playDate: typeof raw.playDate === "string" ? raw.playDate : "",
    holeCount,
    holes,
    captureKey: raw.captureKey,
    lastSyncedCaptureKey:
      typeof raw.lastSyncedCaptureKey === "string" ? raw.lastSyncedCaptureKey : null,
    lastSyncedRevision:
      typeof raw.lastSyncedRevision === "number" && Number.isInteger(raw.lastSyncedRevision)
        ? raw.lastSyncedRevision
        : null,
    lastSyncedAt: typeof raw.lastSyncedAt === "string" ? raw.lastSyncedAt : null,
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : "",
    queue,
  };
}

export function parseCardStorage(raw: unknown, userId: string): CardStorageState | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null;
  const value = raw as Record<string, unknown>;
  if (value.version !== 1 || value.userId !== userId) return null;
  const rounds: Record<string, PersonalDraftState> = {};
  if (typeof value.rounds === "object" && value.rounds !== null && !Array.isArray(value.rounds)) {
    for (const [key, item] of Object.entries(value.rounds as Record<string, unknown>)) {
      const parsed = parseDraft(item);
      if (parsed && parsed.roundKey === key) rounds[key] = parsed;
    }
  }
  return {
    version: 1,
    userId,
    rounds,
    updatedAt: typeof value.updatedAt === "string" ? value.updatedAt : "",
  };
}

export function emptyCardStorage(userId: string, now: string): CardStorageState {
  return { version: 1, userId, rounds: {}, updatedAt: now };
}

export function mergeRoundIntoStorage(
  storage: CardStorageState,
  draft: PersonalDraftState,
  now: string,
): CardStorageState {
  const rounds = { ...storage.rounds, [draft.roundKey]: draft };
  const kept = Object.entries(rounds)
    .sort((a, b) => (b[1].updatedAt || "").localeCompare(a[1].updatedAt || ""))
    .slice(0, MAX_STORED_ROUNDS);
  return {
    version: 1,
    userId: storage.userId,
    rounds: Object.fromEntries(kept),
    updatedAt: now,
  };
}
