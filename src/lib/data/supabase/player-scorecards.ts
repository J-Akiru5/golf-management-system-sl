/**
 * Supabase reads and decisions for player-submitted scorecards.
 *
 * The `player_scorecards` table and `decide_player_scorecard` function arrive with migration
 * 20261231000000_player_scorecards.sql, which is one step ahead of the handwritten `Database` type.
 * The calls are cast locally, like the other newer scoring functions in `scoring.ts`. Staff reads
 * go through the table's staff RLS policy; there are no direct writes from the browser.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  type PlayerScorecardSubmission,
  parsePlayerScorecardRow,
  validatePlayerCardRejectReason,
} from "@/lib/data/player-scorecards";
import type { Database } from "@/lib/supabase/types";

export const PLAYER_SCORECARDS_MIGRATION = "20261231000000_player_scorecards.sql";

const PLAYER_SCORECARD_COLUMNS =
  "id, club_id, round_id, registration_id, player_id, revision, status, capture_key, holes, written_total, submitted_at, decided_by, decided_at, decision_reason, accepted_scorecard_id";

interface DbError {
  code?: string;
  message?: string;
}

interface QueryResult {
  data: unknown;
  error: DbError | null;
}

interface QueryBuilder {
  eq(column: string, value: string): QueryBuilder;
  order(column: string, options: { ascending: boolean }): PromiseLike<QueryResult>;
  maybeSingle(): PromiseLike<QueryResult>;
}

interface UntypedScorecardsClient {
  from(table: string): {
    select(columns: string): QueryBuilder;
  };
}

/** Raised when the additive player-scorecards migration has not reached the database yet. */
export class PlayerScorecardsUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PlayerScorecardsUnavailableError";
  }
}

export function isMissingFunctionError(error: DbError | null | undefined): boolean {
  if (!error) return false;
  const message = error.message ?? "";
  return (
    error.code === "PGRST202" ||
    /could not find the function|function .* does not exist/i.test(message)
  );
}

export function isMissingTableError(error: DbError | null | undefined): boolean {
  if (!error) return false;
  const message = error.message ?? "";
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    /could not find the table|relation .*player_scorecards.* does not exist|schema cache/i.test(
      message,
    )
  );
}

export function isPlayerScorecardsUnavailable(error: DbError | null | undefined): boolean {
  return isMissingFunctionError(error) || isMissingTableError(error);
}

export function playerScorecardErrorMessage(
  error: DbError | null | undefined,
  action: "load" | "decide",
): string {
  if (isPlayerScorecardsUnavailable(error)) {
    return action === "load"
      ? `Player-submitted cards are not switched on yet. Migration ${PLAYER_SCORECARDS_MIGRATION} has not been applied.`
      : `Player card decisions are not switched on yet. Migration ${PLAYER_SCORECARDS_MIGRATION} has not been applied.`;
  }
  if (error?.code === "42501") {
    return action === "load"
      ? "Only club staff can read player-submitted cards."
      : "Only club staff can decide a player-submitted card.";
  }
  const detail = error?.message?.trim();
  return action === "load"
    ? `The player-submitted cards could not be read: ${detail || "unknown error"}`
    : `The player-submitted card could not be decided: ${detail || "unknown error"}`;
}

function playerScorecardError(error: DbError | null | undefined, action: "load" | "decide"): Error {
  const message = playerScorecardErrorMessage(error, action);
  return isPlayerScorecardsUnavailable(error)
    ? new PlayerScorecardsUnavailableError(message)
    : new Error(message);
}

/** All rows for one round in the caller's club, through the staff RLS select. */
export async function loadRoundPlayerScorecards(
  client: SupabaseClient<Database>,
  clubId: string,
  roundId: string,
): Promise<PlayerScorecardSubmission[]> {
  const db = client as unknown as UntypedScorecardsClient;
  const { data, error } = await db
    .from("player_scorecards")
    .select(PLAYER_SCORECARD_COLUMNS)
    .eq("club_id", clubId)
    .eq("round_id", roundId)
    .order("submitted_at", { ascending: false });
  if (error) throw playerScorecardError(error, "load");
  if (!Array.isArray(data)) return [];
  return data
    .map(parsePlayerScorecardRow)
    .filter((row): row is PlayerScorecardSubmission => row !== null);
}

/** One submission by id, used to prefill the desk workspace from the queue. */
export async function loadPlayerScorecard(
  client: SupabaseClient<Database>,
  submissionId: string,
): Promise<PlayerScorecardSubmission | null> {
  const db = client as unknown as UntypedScorecardsClient;
  const { data, error } = await db
    .from("player_scorecards")
    .select(PLAYER_SCORECARD_COLUMNS)
    .eq("id", submissionId)
    .maybeSingle();
  if (error) throw playerScorecardError(error, "load");
  return parsePlayerScorecardRow(data);
}

export interface DecidePlayerScorecardInput {
  submissionId: string;
  decision: "accepted" | "rejected";
  reason?: string | null;
  scorecardId?: string | null;
}

/**
 * Calls `decide_player_scorecard`. Rejecting requires a reason of at least 3 characters; accepting
 * requires an already approved desk scorecard in the same club, round and player. The function never
 * copies holes into official scoring tables.
 */
export async function decidePlayerScorecard(
  client: SupabaseClient<Database>,
  input: DecidePlayerScorecardInput,
): Promise<void> {
  let reason: string | null = null;
  let scorecardId: string | null = null;

  if (input.decision === "rejected") {
    const checked = validatePlayerCardRejectReason(input.reason);
    if (!checked.ok) throw new Error(checked.message);
    reason = checked.reason;
  } else {
    const card = (input.scorecardId ?? "").trim();
    if (!card) {
      throw new Error("Accepting a player card needs an approved desk scorecard.");
    }
    scorecardId = card;
  }

  const call = client.rpc as unknown as (
    name: string,
    args: Record<string, unknown>,
  ) => PromiseLike<{ data: unknown; error: DbError | null }>;
  const { error } = await call.call(client, "decide_player_scorecard", {
    p_submission: input.submissionId,
    p_decision: input.decision,
    p_reason: reason,
    p_scorecard: scorecardId,
  });
  if (error) throw playerScorecardError(error, "decide");
}
