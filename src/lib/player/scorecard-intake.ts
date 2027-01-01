import type { SupabaseClient } from "@supabase/supabase-js";
import type { TranslationKey } from "@/lib/i18n/t";
import type { HoleDefinition } from "@/lib/scoring/types";
import type { Database } from "@/lib/supabase/types";
import type { ActiveRound } from "./active-round";
import type { PortalScorecard } from "./portal";

/**
 * The player's personal scorecard intake: the RPC calls and the pure mapping around them.
 *
 * The database functions are defined by the additive migration in
 * `docs/tasks/2026-12-31-player-card-intake.md`. A submitted card is a personal source for the desk
 * review queue, never an official card. The desk confirms or rejects it and the desk-confirmed card
 * stays authoritative.
 *
 * The RPC names are not in the generated Supabase types until that migration is applied everywhere,
 * so they go through the same untyped `client.rpc` wrapper the rest of the repository uses
 * (`src/lib/data/supabase/classes.ts`). A database without the migration is reported as
 * `not_installed`, never as a generic failure.
 */

export type PersonalCardStatus = "pending" | "accepted" | "rejected" | "superseded";

export type SubmitFailureReason =
  | "not_installed"
  | "round_closed"
  | "capture_key_reused"
  | "auth"
  | "invalid"
  | "network"
  | "unknown";

export type ReadFailureReason = "not_installed" | "auth" | "network" | "unknown";

/** One hole entry in the shape the intake RPC accepts and stores. */
export interface PersonalCardHoleInput {
  hole: number;
  /** Gross strokes, or null on a pick-up. */
  strokes: number | null;
  pickedUp: boolean;
}

/** One row returned by `player_own_scorecards()`. */
export interface OwnScorecard {
  id: string;
  roundId: string;
  tournamentId: string | null;
  dayNumber: number | null;
  playDate: string | null;
  status: PersonalCardStatus;
  revision: number;
  captureKey: string | null;
  holes: PersonalCardHoleInput[];
  writtenTotal: number | null;
  submittedAt: string | null;
  decidedAt: string | null;
  decisionReason: string | null;
  acceptedScorecardId: string | null;
}

export interface SubmitSuccess {
  id: string | null;
  status: PersonalCardStatus;
  revision: number | null;
}

export type SubmitResult =
  | { ok: true; result: SubmitSuccess }
  | { ok: false; reason: SubmitFailureReason; message: string };

export type OwnScorecardsResult =
  | { ok: true; scorecards: OwnScorecard[] }
  | { ok: false; reason: ReadFailureReason; message: string };

export interface SubmissionStatusView {
  labelKey: TranslationKey;
  tone: "ok" | "warn" | "bad" | "info";
}

interface UnlistedError {
  message?: string;
  code?: string;
}

interface UnlistedResult {
  data: unknown;
  error: UnlistedError | null;
}

function callUnlisted(
  client: SupabaseClient<Database>,
  name: string,
  args: Record<string, unknown>,
): PromiseLike<UnlistedResult> {
  const rpc = client.rpc.bind(client) as unknown as (
    name: string,
    args: Record<string, unknown>,
  ) => PromiseLike<UnlistedResult>;
  return rpc(name, args);
}

const asRecord = (value: unknown): Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

const asArray = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

const asText = (value: unknown): string | null =>
  typeof value === "string" && value.trim() !== "" ? value.trim() : null;

const asWhole = (value: unknown): number | null => {
  if (typeof value === "number" && Number.isInteger(value)) return value;
  if (typeof value === "string" && value.trim() !== "" && Number.isInteger(Number(value))) {
    return Number(value);
  }
  return null;
};

const pick = (raw: Record<string, unknown>, ...keys: string[]): unknown => {
  for (const key of keys) {
    if (Object.hasOwn(raw, key) && raw[key] !== undefined) return raw[key];
  }
  return undefined;
};

export function mapPersonalCardStatus(value: unknown): PersonalCardStatus {
  if (value === "accepted" || value === "rejected" || value === "superseded") return value;
  return "pending";
}

export function mapPersonalCardHole(value: unknown): PersonalCardHoleInput | null {
  const raw = asRecord(value);
  const hole = asWhole(pick(raw, "hole", "holeNumber", "hole_number"));
  if (hole === null || hole < 1) return null;
  const pickedUp = pick(raw, "pickedUp", "picked_up") === true;
  if (pickedUp) return { hole, strokes: null, pickedUp: true };
  const strokes = asWhole(pick(raw, "strokes", "grossStrokes", "gross_strokes"));
  if (strokes === null || strokes < 1) return null;
  return { hole, strokes, pickedUp: false };
}

function mapHoleList(value: unknown): PersonalCardHoleInput[] {
  const seen = new Set<number>();
  return asArray(value)
    .map(mapPersonalCardHole)
    .filter((hole): hole is PersonalCardHoleInput => hole !== null)
    .filter((hole) => {
      if (seen.has(hole.hole)) return false;
      seen.add(hole.hole);
      return true;
    })
    .sort((a, b) => a.hole - b.hole);
}

/** Maps one row returned by `player_own_scorecards()` or `player_submit_scorecard()`. */
export function mapOwnScorecard(value: unknown): OwnScorecard | null {
  const raw = asRecord(value);
  const id = asText(pick(raw, "id", "submissionId", "submission_id"));
  const roundId = asText(pick(raw, "roundId", "round_id"));
  if (!id || !roundId) return null;
  const revision = asWhole(pick(raw, "revision"));
  return {
    id,
    roundId,
    tournamentId: asText(pick(raw, "tournamentId", "tournament_id")),
    dayNumber: asWhole(pick(raw, "dayNumber", "day_number")),
    playDate: asText(pick(raw, "playDate", "play_date")),
    status: mapPersonalCardStatus(pick(raw, "status")),
    revision: revision !== null && revision > 0 ? revision : 1,
    captureKey: asText(pick(raw, "captureKey", "capture_key")),
    holes: mapHoleList(pick(raw, "holes", "entries")),
    writtenTotal: asWhole(pick(raw, "writtenTotal", "written_total")),
    submittedAt: asText(pick(raw, "submittedAt", "submitted_at")),
    decidedAt: asText(pick(raw, "decidedAt", "decided_at")),
    decisionReason: asText(pick(raw, "decisionReason", "decision_reason")),
    acceptedScorecardId: asText(pick(raw, "acceptedScorecardId", "accepted_scorecard_id")),
  };
}

function rawList(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  const root = asRecord(value);
  for (const key of ["scorecards", "submissions", "cards", "rows", "items", "data"]) {
    if (Array.isArray(root[key])) return root[key] as unknown[];
  }
  if (root.data !== undefined) return rawList(root.data);
  const entries = Object.entries(root);
  if (
    entries.length > 0 &&
    entries.every(([, item]) => typeof item === "object" && item !== null)
  ) {
    return entries.map(([key, item]) => ({ roundId: key, ...asRecord(item) }));
  }
  return [];
}

/** The jsonb from `player_own_scorecards()`, mapped defensively; never throws. */
export function mapOwnScorecards(value: unknown): OwnScorecard[] {
  return rawList(value)
    .map(mapOwnScorecard)
    .filter((row): row is OwnScorecard => row !== null);
}

function errorText(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  const message = asRecord(error).message;
  return typeof message === "string" ? message : "";
}

function errorCode(error: unknown): string | null {
  if (typeof error !== "object" || error === null) return null;
  const code = asRecord(error).code;
  return typeof code === "string" && code !== "" ? code : null;
}

export function isMissingFunctionError(error: unknown): boolean {
  const message = errorText(error);
  const code = errorCode(error);
  return (
    code === "PGRST202" ||
    code === "42883" ||
    /could not find the function|function .* does not exist/i.test(message)
  );
}

export function classifyReadError(error: unknown): ReadFailureReason {
  const message = errorText(error);
  const code = errorCode(error);
  if (isMissingFunctionError(error)) return "not_installed";
  if (
    code === "PGRST301" ||
    code === "42501" ||
    /jwt|not authenticated|permission denied/i.test(message)
  ) {
    return "auth";
  }
  if (/failed to fetch|network|timeout|load failed|offline/i.test(message)) return "network";
  return "unknown";
}

export function classifySubmitError(error: unknown): SubmitFailureReason {
  const message = errorText(error);
  const code = errorCode(error);
  if (isMissingFunctionError(error)) return "not_installed";
  if (code === "23505" || /capture_key_reused|capture key/i.test(message)) {
    return "capture_key_reused";
  }
  if (
    code === "42501" ||
    code === "PGRST301" ||
    /jwt|not authenticated|permission denied/i.test(message)
  ) {
    return "auth";
  }
  if (code === "23514" || /round.*closed|closed.*round|not open for/i.test(message)) {
    return "round_closed";
  }
  if (code === "22023" || code === "22P02" || /invalid|stroke|hole/i.test(message)) {
    return "invalid";
  }
  if (/failed to fetch|network|timeout|load failed|offline/i.test(message)) return "network";
  return "unknown";
}

export function submissionStatusView(status: PersonalCardStatus): SubmissionStatusView {
  if (status === "accepted") return { labelKey: "golfer.scorecard.statusAccepted", tone: "ok" };
  if (status === "rejected") return { labelKey: "golfer.scorecard.statusRejected", tone: "bad" };
  if (status === "superseded")
    return { labelKey: "golfer.scorecard.statusSuperseded", tone: "info" };
  return { labelKey: "golfer.scorecard.statusPending", tone: "warn" };
}

export interface PersonalCardSubmitState {
  demo: boolean;
  serverStatus: "ok" | "not_installed" | "error";
  complete: boolean;
  targetRoundId: string | null;
}

/**
 * Why the personal card cannot be sent right now, as the message key the screen shows, or null
 * when it can be sent. A complete card with no round id keeps the honest "not open for card entry
 * yet" message instead of sending to a guessed round.
 */
export function personalCardSubmitBlocker(state: PersonalCardSubmitState): TranslationKey | null {
  if (state.demo) return "golfer.scorecard.submitDisabledDemo";
  if (state.serverStatus === "not_installed") return "golfer.scorecard.statusNotInstalled";
  if (!state.complete) return "golfer.scorecard.submitNeedsAll";
  if (state.targetRoundId === null) return "golfer.scorecard.submitNeedsRound";
  return null;
}

function mapSubmitSuccess(data: unknown): SubmitSuccess | null {
  const root = asRecord(data);
  const nested = asRecord(pick(root, "submission", "scorecard", "result"));
  const row = Object.keys(nested).length > 0 ? nested : root;
  const id = asText(pick(row, "id", "submissionId", "submission_id"));
  const status = mapPersonalCardStatus(pick(row, "status"));
  const revision = asWhole(pick(row, "revision"));
  if (!id && pick(row, "status") === undefined && revision === null) return null;
  return {
    id,
    status,
    revision: revision !== null && revision > 0 ? revision : null,
  };
}

/**
 * Sends the personal card to the desk intake function. Retries with the same `captureKey` are
 * idempotent on the server: the existing row comes back and nothing new is written.
 */
export async function submitPersonalCard(
  client: SupabaseClient<Database>,
  input: {
    roundId: string;
    captureKey: string;
    holes: readonly PersonalCardHoleInput[];
    writtenTotal: number | null;
  },
): Promise<SubmitResult> {
  let data: unknown;
  let error: UnlistedError | null;
  try {
    const response = await callUnlisted(client, "player_submit_scorecard", {
      p_round: input.roundId,
      p_capture_key: input.captureKey,
      p_holes: input.holes,
      p_written_total: input.writtenTotal,
    });
    data = response.data;
    error = response.error;
  } catch (thrown) {
    return { ok: false, reason: classifySubmitError(thrown), message: errorText(thrown) };
  }
  if (error) {
    return { ok: false, reason: classifySubmitError(error), message: errorText(error) };
  }
  const result = mapSubmitSuccess(data);
  if (!result) {
    return { ok: false, reason: "unknown", message: "The desk returned an unexpected response." };
  }
  return { ok: true, result };
}

/** Reads the signed-in player's own submissions. The player id comes from the session only. */
export async function loadOwnScorecards(
  client: SupabaseClient<Database>,
): Promise<OwnScorecardsResult> {
  let data: unknown;
  let error: UnlistedError | null;
  try {
    const response = await callUnlisted(client, "player_own_scorecards", {});
    data = response.data;
    error = response.error;
  } catch (thrown) {
    return { ok: false, reason: classifyReadError(thrown), message: errorText(thrown) };
  }
  if (error) {
    return { ok: false, reason: classifyReadError(error), message: errorText(error) };
  }
  return { ok: true, scorecards: mapOwnScorecards(data) };
}

/* ---------------------------------------------------------------------------------------------- */
/* Active round fallback: the player's own round id for the active event/day via the database RPC. */
/* ---------------------------------------------------------------------------------------------- */

export type ActiveRoundStatus = "open" | "scoring" | "provisional";

/** The narrow payload from `player_active_round(p_tournament, p_day_number)`. */
export interface ActiveRoundRead {
  roundId: string;
  status: ActiveRoundStatus;
  dayNumber: number;
  playDate: string;
}

export type ActiveRoundResult =
  | { ok: true; round: ActiveRoundRead | null }
  | { ok: false; reason: ReadFailureReason; message: string };

function mapActiveRoundStatus(value: unknown): ActiveRoundStatus | null {
  if (value === "open" || value === "scoring" || value === "provisional") return value;
  return null;
}

/**
 * Parses the jsonb from `player_active_round`. A malformed payload, an unknown or non-open
 * status, or a value for another day or date is rejected as null; nothing is guessed or patched
 * into a round id.
 */
export function parseActiveRound(
  value: unknown,
  expected: { dayNumber: number; playDate: string },
): ActiveRoundRead | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  const roundId = asText(pick(raw, "roundId", "round_id"));
  const status = mapActiveRoundStatus(pick(raw, "status"));
  const dayNumber = asWhole(pick(raw, "dayNumber", "day_number"));
  const playDate = asText(pick(raw, "playDate", "play_date"));
  if (!roundId || !status || dayNumber === null || !playDate) return null;
  if (dayNumber !== expected.dayNumber) return null;
  if (playDate !== expected.playDate) return null;
  return { roundId, status, dayNumber, playDate };
}

/**
 * Asks the signed-in player's own active-round function for the round id on one event/day. The
 * player id comes from the session only. A missing function is reported as `not_installed` and
 * never as a guessed round.
 */
export async function loadActiveRound(
  client: SupabaseClient<Database>,
  input: { tournamentId: string; dayNumber: number; playDate: string },
): Promise<ActiveRoundResult> {
  let data: unknown;
  let error: UnlistedError | null;
  try {
    const response = await callUnlisted(client, "player_active_round", {
      p_tournament: input.tournamentId,
      p_day_number: input.dayNumber,
    });
    data = response.data;
    error = response.error;
  } catch (thrown) {
    return { ok: false, reason: classifyReadError(thrown), message: errorText(thrown) };
  }
  if (error) {
    return { ok: false, reason: classifyReadError(error), message: errorText(error) };
  }
  return {
    ok: true,
    round: parseActiveRound(data, { dayNumber: input.dayNumber, playDate: input.playDate }),
  };
}

export type ActiveRoundLookup = (input: {
  tournamentId: string;
  dayNumber: number;
  playDate: string;
}) => Promise<ActiveRoundResult>;

/**
 * The active round id for the screen. The existing player-readable sources (published card,
 * published round, own submission, entry round id) always win. Only when none of them resolves a
 * round id does the lookup ask `player_active_round` for the caller's own round on the active day.
 * A lookup failure, null or malformed payload keeps the honest "not open" state with no id.
 */
export async function resolveActiveRoundId(
  active: ActiveRound,
  own: readonly OwnScorecard[],
  published: readonly PublishedRoundRef[],
  lookup: ActiveRoundLookup,
): Promise<string | null> {
  const known = roundIdForActiveRound(active, own, published);
  if (known) return known;
  let result: ActiveRoundResult;
  try {
    result = await lookup({
      tournamentId: active.entry.tournamentId,
      dayNumber: active.dayNumber,
      playDate: active.date,
    });
  } catch {
    return null;
  }
  if (!result.ok || !result.round) return null;
  return result.round.roundId;
}

/* ---------------------------------------------------------------------------------------------- */
/* Round, hole data and partner helpers. Pure, so the page stays thin and the tests pin the rules. */
/* ---------------------------------------------------------------------------------------------- */

export interface PublishedRoundRef {
  roundId: string;
  tournamentId: string;
  dayNumber: number;
  playDate: string;
}

/**
 * The round id the player's active day belongs to, from the player-readable sources that carry one:
 *
 *   1. an entry-level round id when the portal payload supplies one (`roundId`);
 *   2. the player's own frozen published card for the active day in the portal;
 *   3. a published round for the same event and date, from `public_published_rounds()`;
 *   4. an earlier own submission for the same day that is not known to belong to another event;
 *   5. a published round for the same event and playing day when its reference carries no date.
 *
 * A round that has been opened but has no publication, no card and no earlier submission exposes
 * no round id through those reads: `public_published_rounds()` only lists rounds with a
 * `round_publications` row, `player_portal_entries()` only carries cards from publications, and
 * `competition_rounds` itself is not readable by a player. In that state this returns null and the
 * screen keeps the honest "not open for card entry yet" message instead of inventing an id.
 */
export function roundIdForActiveRound(
  active: ActiveRound,
  own: readonly OwnScorecard[],
  published: readonly PublishedRoundRef[],
): string | null {
  const entryRoundId = asText((active.entry as { roundId?: unknown }).roundId);
  if (entryRoundId) return entryRoundId;

  const cards = active.entry.scorecards;
  const byDate = cards.find((card) => card.playDate === active.date);
  const byDay = cards.find((card) => card.dayNumber === active.dayNumber);
  const card = byDate ?? byDay;
  if (card?.roundId) return card.roundId;

  const eventRounds = published.filter((round) => round.tournamentId === active.entry.tournamentId);
  // An exact date match is the published round for today. Check it before the day-only fallback so
  // a reference without a date can never take precedence over a dated one.
  const publishedByDate = eventRounds.find((round) => round.playDate === active.date);
  if (publishedByDate) return publishedByDate.roundId;

  const publishedByDay = eventRounds.find(
    (round) => round.playDate === "" && round.dayNumber === active.dayNumber,
  );

  // `player_own_scorecards()` does not return the tournament id, so an own row is accepted only
  // when the published list does not place its round in another event.
  const otherEventRoundIds = new Set(
    published
      .filter((round) => round.tournamentId !== active.entry.tournamentId)
      .map((round) => round.roundId),
  );
  const ownForActiveRound = (row: OwnScorecard): boolean => {
    if (row.tournamentId !== null && row.tournamentId !== active.entry.tournamentId) return false;
    if (otherEventRoundIds.has(row.roundId)) return false;
    return row.playDate === active.date;
  };
  const ownDated = own.find(ownForActiveRound);
  if (ownDated) return ownDated.roundId;

  if (publishedByDay) return publishedByDay.roundId;

  const ownByDay = own.find((row) => {
    if (row.playDate !== null) return false;
    if (row.tournamentId !== null && row.tournamentId !== active.entry.tournamentId) return false;
    if (otherEventRoundIds.has(row.roundId)) return false;
    return row.dayNumber !== null && row.dayNumber === active.dayNumber;
  });
  return ownByDay?.roundId ?? null;
}

/**
 * Par and stroke index from verified hole data only. A card whose holes are incomplete, repeated
 * or missing a par or stroke index is refused as a set; the screen then omits par and SI rather
 * than inventing them.
 */
export function verifiedHoleDefinitions(
  card: PortalScorecard | null | undefined,
): HoleDefinition[] | null {
  if (!card || card.holes.length === 0) return null;
  const max = Math.max(...card.holes.map((hole) => hole.hole));
  const total = Math.max(1, card.holesTotal, max);
  if (max < 1 || card.holes.length !== total) return null;
  const byHole = new Map(card.holes.map((hole) => [hole.hole, hole]));
  const definitions: HoleDefinition[] = [];
  const seenIndex = new Set<number>();
  for (let number = 1; number <= total; number += 1) {
    const hole = byHole.get(number);
    if (!hole) return null;
    if (!Number.isInteger(hole.par) || hole.par < 1) return null;
    if (!Number.isInteger(hole.strokeIndex) || hole.strokeIndex < 1 || hole.strokeIndex > total) {
      return null;
    }
    if (seenIndex.has(hole.strokeIndex)) return null;
    seenIndex.add(hole.strokeIndex);
    definitions.push({ number, par: hole.par, strokeIndex: hole.strokeIndex });
  }
  return definitions;
}

/** The verified hole definitions for the active round, from the player's own published card. */
export function holeDefinitionsForActiveRound(
  active: ActiveRound,
  roundId: string | null,
): HoleDefinition[] | null {
  const cards = active.entry.scorecards;
  const match =
    (roundId ? cards.find((card) => card.roundId === roundId) : undefined) ??
    cards.find((card) => card.playDate === active.date && card.dayNumber === active.dayNumber) ??
    cards.find((card) => card.dayNumber === active.dayNumber);
  return verifiedHoleDefinitions(match);
}

export interface ActiveGroupPartner {
  id: string | null;
  name: string;
}

/** The part of a frozen published group this helper reads. Names and ids are parallel arrays. */
export interface PublishedGroupLike {
  startHole: number;
  time: string;
  dayNumber?: number;
  players: readonly string[];
  playerIds?: readonly string[];
}

/**
 * The other players in the player's published group for the active start. Returns nothing when
 * the start or the group does not line up, so a stranger's group is never shown.
 */
export function groupPartnersFor(
  groups: readonly PublishedGroupLike[],
  player: { name: string; time: string | null; hole: number | null; dayNumber: number },
): ActiveGroupPartner[] {
  if (!player.time || player.hole === null) return [];
  const dayGroups = groups.filter(
    (group) => group.dayNumber === undefined || group.dayNumber === player.dayNumber,
  );
  const candidates = dayGroups.filter(
    (group) => group.time === player.time && group.startHole === player.hole,
  );
  const wanted = player.name.trim().toUpperCase();
  const own =
    candidates.find((group) =>
      group.players.some((name) => name.trim().toUpperCase() === wanted),
    ) ?? candidates[0];
  if (!own) return [];
  return own.players
    .map((name, index) => ({ id: own.playerIds?.[index] ?? null, name }))
    .filter((entry) => entry.name.trim().toUpperCase() !== wanted)
    .map((entry) => ({ id: entry.id, name: entry.name }));
}

/** Finds the active round's frozen card in a player's published cards, if there is one. */
export function publishedCardForActiveRound(
  cards: readonly PortalScorecard[],
  active: { roundId: string | null; dayNumber: number; date: string },
): PortalScorecard | null {
  if (active.roundId) {
    const exact = cards.find((card) => card.roundId === active.roundId);
    if (exact) return exact;
  }
  return (
    cards.find((card) => card.playDate === active.date && card.dayNumber === active.dayNumber) ??
    cards.find((card) => card.dayNumber === active.dayNumber) ??
    null
  );
}

/** The latest submission for the active round (or the latest for the day when no id is known). */
export function latestSubmissionForRound(
  scorecards: readonly OwnScorecard[],
  match: { roundId: string | null; dayNumber: number; date: string },
): OwnScorecard | null {
  const scoped = scorecards.filter((row) => {
    if (match.roundId) return row.roundId === match.roundId;
    if (row.playDate !== null) return row.playDate === match.date;
    return row.dayNumber !== null && row.dayNumber === match.dayNumber;
  });
  if (scoped.length === 0) return null;
  return [...scoped].sort((a, b) => {
    if (a.revision !== b.revision) return b.revision - a.revision;
    return (b.submittedAt ?? "").localeCompare(a.submittedAt ?? "");
  })[0] as OwnScorecard;
}
