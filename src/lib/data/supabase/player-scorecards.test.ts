import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import type { Database } from "@/lib/supabase/types";
import {
  decidePlayerScorecard,
  isPlayerScorecardsUnavailable,
  loadPlayerScorecard,
  loadRoundPlayerScorecards,
  PLAYER_SCORECARDS_MIGRATION,
  PlayerScorecardsUnavailableError,
  playerScorecardErrorMessage,
} from "./player-scorecards";

const ROW = {
  id: "sub-1",
  club_id: "club-1",
  round_id: "round-1",
  registration_id: "reg-1",
  player_id: "player-1",
  revision: 1,
  status: "pending",
  capture_key: "capture-1",
  holes: [{ hole: 1, strokes: 5, pickedUp: false }],
  written_total: 5,
  submitted_at: "2026-12-31T08:00:00.000Z",
  decided_by: null,
  decided_at: null,
  decision_reason: null,
  accepted_scorecard_id: null,
};

describe("loadRoundPlayerScorecards", () => {
  it("reads the round in the caller's club through the staff select and maps rows", async () => {
    const order = vi
      .fn()
      .mockResolvedValue({ data: [ROW, { ...ROW, id: "bad", status: "?" }], error: null });
    const roundScope = vi.fn(() => ({ order }));
    const clubScope = vi.fn(() => ({ eq: roundScope }));
    const select = vi.fn(() => ({ eq: clubScope }));
    const from = vi.fn(() => ({ select }));
    const client = { from } as unknown as SupabaseClient<Database>;

    const rows = await loadRoundPlayerScorecards(client, "club-1", "round-1");

    expect(from).toHaveBeenCalledWith("player_scorecards");
    expect(select).toHaveBeenCalledWith(expect.stringContaining("holes"));
    expect(select).toHaveBeenCalledWith(expect.stringContaining("decision_reason"));
    expect(clubScope).toHaveBeenCalledWith("club_id", "club-1");
    expect(roundScope).toHaveBeenCalledWith("round_id", "round-1");
    expect(order).toHaveBeenCalledWith("submitted_at", { ascending: false });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: "sub-1", playerId: "player-1", status: "pending" });
  });

  it("names the missing migration when the table is absent", async () => {
    const order = vi.fn().mockResolvedValue({
      data: null,
      error: { code: "42P01", message: 'relation "public.player_scorecards" does not exist' },
    });
    const roundScope = vi.fn(() => ({ order }));
    const clubScope = vi.fn(() => ({ eq: roundScope }));
    const select = vi.fn(() => ({ eq: clubScope }));
    const from = vi.fn(() => ({ select }));
    const client = { from } as unknown as SupabaseClient<Database>;

    await expect(loadRoundPlayerScorecards(client, "club-1", "round-1")).rejects.toThrow(
      PLAYER_SCORECARDS_MIGRATION,
    );
    await expect(loadRoundPlayerScorecards(client, "club-1", "round-1")).rejects.toBeInstanceOf(
      PlayerScorecardsUnavailableError,
    );
  });

  it("passes a role refusal through as a clear staff message", async () => {
    const order = vi.fn().mockResolvedValue({
      data: null,
      error: { code: "42501", message: "permission denied" },
    });
    const roundScope = vi.fn(() => ({ order }));
    const clubScope = vi.fn(() => ({ eq: roundScope }));
    const select = vi.fn(() => ({ eq: clubScope }));
    const from = vi.fn(() => ({ select }));
    const client = { from } as unknown as SupabaseClient<Database>;

    await expect(loadRoundPlayerScorecards(client, "club-1", "round-1")).rejects.toThrow(
      /club staff/i,
    );
  });
});

describe("loadPlayerScorecard", () => {
  it("reads one submission by id and maps it", async () => {
    const maybeSingle = vi.fn().mockResolvedValue({ data: ROW, error: null });
    const idScope = vi.fn(() => ({ maybeSingle }));
    const select = vi.fn(() => ({ eq: idScope }));
    const from = vi.fn(() => ({ select }));
    const client = { from } as unknown as SupabaseClient<Database>;

    const row = await loadPlayerScorecard(client, "sub-1");

    expect(from).toHaveBeenCalledWith("player_scorecards");
    expect(idScope).toHaveBeenCalledWith("id", "sub-1");
    expect(row).toMatchObject({ id: "sub-1", revision: 1 });
  });

  it("answers null for a missing or malformed row", async () => {
    const maybeSingle = vi
      .fn()
      .mockResolvedValueOnce({ data: null, error: null })
      .mockResolvedValueOnce({ data: { ...ROW, holes: [] }, error: null });
    const select = vi.fn(() => ({ eq: vi.fn(() => ({ maybeSingle })) }));
    const from = vi.fn(() => ({ select }));
    const client = { from } as unknown as SupabaseClient<Database>;

    expect(await loadPlayerScorecard(client, "missing")).toBeNull();
    expect(await loadPlayerScorecard(client, "malformed")).toBeNull();
  });
});

describe("decidePlayerScorecard", () => {
  it("refuses a rejected decision without a 3-character reason before calling the RPC", async () => {
    const rpc = vi.fn();
    const client = { rpc } as unknown as SupabaseClient<Database>;

    await expect(
      decidePlayerScorecard(client, {
        submissionId: "sub-1",
        decision: "rejected",
        reason: "no",
      }),
    ).rejects.toThrow(/3 characters/i);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("refuses an accepted decision without an approved desk scorecard", async () => {
    const rpc = vi.fn();
    const client = { rpc } as unknown as SupabaseClient<Database>;

    await expect(
      decidePlayerScorecard(client, {
        submissionId: "sub-1",
        decision: "accepted",
        scorecardId: null,
      }),
    ).rejects.toThrow(/approved desk scorecard/i);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("calls decide_player_scorecard with the trimmed rejection reason", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: null });
    const client = { rpc } as unknown as SupabaseClient<Database>;

    await decidePlayerScorecard(client, {
      submissionId: "sub-1",
      decision: "rejected",
      reason: "  wrong card  ",
    });

    expect(rpc).toHaveBeenCalledWith("decide_player_scorecard", {
      p_submission: "sub-1",
      p_decision: "rejected",
      p_reason: "wrong card",
      p_scorecard: null,
    });
  });

  it("calls decide_player_scorecard with the approved scorecard id on accept", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: null });
    const client = { rpc } as unknown as SupabaseClient<Database>;

    await decidePlayerScorecard(client, {
      submissionId: "sub-1",
      decision: "accepted",
      reason: "ignored",
      scorecardId: "card-9",
    });

    expect(rpc).toHaveBeenCalledWith("decide_player_scorecard", {
      p_submission: "sub-1",
      p_decision: "accepted",
      p_reason: null,
      p_scorecard: "card-9",
    });
  });

  it("explains a missing decide function as a missing migration, without leaking the database code", async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: null,
      error: {
        code: "PGRST202",
        message: "Could not find the function public.decide_player_scorecard in the schema cache",
      },
    });
    const client = { rpc } as unknown as SupabaseClient<Database>;

    const error = await decidePlayerScorecard(client, {
      submissionId: "sub-1",
      decision: "rejected",
      reason: "wrong card",
    }).catch((reason: unknown) => reason);

    expect(error).toBeInstanceOf(PlayerScorecardsUnavailableError);
    expect((error as Error).message).toContain(PLAYER_SCORECARDS_MIGRATION);
    expect((error as Error).message).not.toMatch(/PGRST202/);
  });

  it("explains a role refusal and keeps other database errors readable", async () => {
    const roleRpc = vi.fn().mockResolvedValue({
      data: null,
      error: { code: "42501", message: "permission denied" },
    });
    const roleClient = { rpc: roleRpc } as unknown as SupabaseClient<Database>;
    await expect(
      decidePlayerScorecard(roleClient, {
        submissionId: "sub-1",
        decision: "rejected",
        reason: "wrong card",
      }),
    ).rejects.toThrow(/Only club staff/i);

    const otherRpc = vi.fn().mockResolvedValue({
      data: null,
      error: { code: "23514", message: "submission is already decided" },
    });
    const otherClient = { rpc: otherRpc } as unknown as SupabaseClient<Database>;
    await expect(
      decidePlayerScorecard(otherClient, {
        submissionId: "sub-1",
        decision: "rejected",
        reason: "wrong card",
      }),
    ).rejects.toThrow(/already decided/);
  });
});

describe("player scorecard error messages", () => {
  it("recognises missing functions and missing tables", () => {
    expect(isPlayerScorecardsUnavailable({ code: "PGRST202", message: "nope" })).toBe(true);
    expect(isPlayerScorecardsUnavailable({ code: "PGRST205", message: "nope" })).toBe(true);
    expect(isPlayerScorecardsUnavailable({ code: "42P01", message: "nope" })).toBe(true);
    expect(isPlayerScorecardsUnavailable({ code: "42501", message: "permission denied" })).toBe(
      false,
    );
    expect(
      playerScorecardErrorMessage(
        { code: "PGRST205", message: "Could not find the table 'public.player_scorecards'" },
        "load",
      ),
    ).toContain(PLAYER_SCORECARDS_MIGRATION);
    expect(playerScorecardErrorMessage(null, "decide")).toMatch(/could not be decided/i);
  });
});
