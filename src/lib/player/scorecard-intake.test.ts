import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import type { Database } from "@/lib/supabase/types";
import type { ActiveRound } from "./active-round";
import type { PortalEntry, PortalScorecard } from "./portal";
import {
  type ActiveRoundResult,
  classifyReadError,
  classifySubmitError,
  groupPartnersFor,
  holeDefinitionsForActiveRound,
  latestSubmissionForRound,
  loadActiveRound,
  loadOwnScorecards,
  mapOwnScorecards,
  mapPersonalCardStatus,
  type OwnScorecard,
  type PublishedRoundRef,
  parseActiveRound,
  personalCardSubmitBlocker,
  publishedCardForActiveRound,
  resolveActiveRoundId,
  roundIdForActiveRound,
  submissionStatusView,
  submitPersonalCard,
  verifiedHoleDefinitions,
} from "./scorecard-intake";

function entry(overrides: Partial<PortalEntry> = {}): PortalEntry {
  return {
    tournamentId: "t1",
    eventName: "Bamboo Tee",
    eventDate: "2026-12-31",
    dates: ["2026-12-31"],
    startFormat: "shotgun",
    firstTeeTime: "06:30",
    state: "open",
    status: "ok",
    reasons: [],
    frozenIndex: 10.2,
    playingHandicap: 11,
    category: "Regular",
    tee: "White",
    flight: "Flight A",
    paymentStatus: "paid",
    published: true,
    start: { dayNumber: 1, hole: 10, wave: null, time: "06:30" },
    starts: [{ dayNumber: 1, hole: 10, wave: null, time: "06:30" }],
    scorecards: [],
    ...overrides,
  };
}

function active(overrides: Partial<PortalEntry> = {}): ActiveRound {
  const value = entry(overrides);
  return {
    entry: value,
    date: "2026-12-31",
    dayNumber: 1,
    start: value.start ?? { dayNumber: 1, hole: 10, wave: null, time: "06:30" },
  };
}

function card(overrides: Partial<PortalScorecard> = {}): PortalScorecard {
  return {
    roundId: "r1",
    dayNumber: 1,
    playDate: "2026-12-31",
    state: "final",
    version: 1,
    publishedAt: "2026-12-31T10:00:00Z",
    playingHandicap: 11,
    courseHandicap: 11,
    grossStrokes: 72,
    netStrokes: 61,
    grossPoints: 36,
    netPoints: 47,
    holesCounted: 18,
    holesTotal: 18,
    holes: Array.from({ length: 18 }, (_, index) => ({
      hole: index + 1,
      par: index % 3 === 0 ? 5 : 4,
      strokeIndex: index + 1,
      grossStrokes: 4,
      handicapStrokes: 1,
      netStrokes: 3,
      grossPoints: 2,
      netPoints: 3,
      pickedUp: false,
    })),
    ...overrides,
  };
}

function own(overrides: Partial<OwnScorecard> = {}): OwnScorecard {
  return {
    id: "s1",
    roundId: "r1",
    tournamentId: "t1",
    dayNumber: 1,
    playDate: "2026-12-31",
    status: "pending",
    revision: 1,
    captureKey: "key-1",
    holes: [],
    writtenTotal: 72,
    submittedAt: "2026-12-31T09:00:00Z",
    decidedAt: null,
    decisionReason: null,
    acceptedScorecardId: null,
    ...overrides,
  };
}

describe("personal card status mapping", () => {
  it("maps the four intake states and falls back to pending", () => {
    expect(mapPersonalCardStatus("pending")).toBe("pending");
    expect(mapPersonalCardStatus("accepted")).toBe("accepted");
    expect(mapPersonalCardStatus("rejected")).toBe("rejected");
    expect(mapPersonalCardStatus("superseded")).toBe("superseded");
    expect(mapPersonalCardStatus("??")).toBe("pending");
    expect(mapPersonalCardStatus(null)).toBe("pending");
  });

  it("maps each status to its own label and tone", () => {
    expect(submissionStatusView("pending")).toEqual({
      labelKey: "golfer.scorecard.statusPending",
      tone: "warn",
    });
    expect(submissionStatusView("accepted")).toEqual({
      labelKey: "golfer.scorecard.statusAccepted",
      tone: "ok",
    });
    expect(submissionStatusView("rejected")).toEqual({
      labelKey: "golfer.scorecard.statusRejected",
      tone: "bad",
    });
    expect(submissionStatusView("superseded")).toEqual({
      labelKey: "golfer.scorecard.statusSuperseded",
      tone: "info",
    });
  });
});

describe("player_own_scorecards mapping", () => {
  it("reads camelCase and snake_case rows and keeps valid holes sorted", () => {
    const rows = mapOwnScorecards({
      submissions: [
        {
          id: "s1",
          round_id: "r1",
          day_number: 1,
          play_date: "2026-12-31",
          status: "rejected",
          revision: 2,
          capture_key: "key-2",
          holes: [
            { hole: 2, strokes: 5, picked_up: false },
            { hole: 1, strokes: null, picked_up: true },
            { hole: 1, strokes: 4, pickedUp: false },
            { hole: 0, strokes: 4, pickedUp: false },
          ],
          written_total: 77,
          decision_reason: "Total does not match",
        },
      ],
    });

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      id: "s1",
      roundId: "r1",
      dayNumber: 1,
      playDate: "2026-12-31",
      status: "rejected",
      revision: 2,
      captureKey: "key-2",
      writtenTotal: 77,
      decisionReason: "Total does not match",
    });
    expect(rows[0]?.holes).toEqual([
      { hole: 1, strokes: null, pickedUp: true },
      { hole: 2, strokes: 5, pickedUp: false },
    ]);
  });

  it("accepts an array payload and drops rows without an id or round", () => {
    const rows = mapOwnScorecards([
      { id: "s1", roundId: "r1", status: "accepted" },
      { roundId: "r1" },
      { id: "s2" },
    ]);
    expect(rows.map((row) => row.id)).toEqual(["s1"]);
    expect(mapOwnScorecards(null)).toEqual([]);
  });
});

describe("error classification", () => {
  it("recognises a missing function, closed round, reused key and auth", () => {
    expect(classifySubmitError({ code: "PGRST202", message: "Could not find the function" })).toBe(
      "not_installed",
    );
    expect(classifyReadError({ code: "PGRST202", message: "Could not find the function" })).toBe(
      "not_installed",
    );
    expect(classifySubmitError({ code: "23505", message: "capture_key_reused" })).toBe(
      "capture_key_reused",
    );
    expect(classifySubmitError({ code: "23514", message: "round is closed" })).toBe("round_closed");
    expect(classifySubmitError({ code: "42501", message: "permission denied" })).toBe("auth");
    expect(classifySubmitError({ message: "Failed to fetch" })).toBe("network");
    expect(classifyReadError(new Error("JWT expired"))).toBe("auth");
    expect(classifySubmitError({ code: "22023", message: "invalid stroke" })).toBe("invalid");
  });
});

describe("RPC calls", () => {
  it("sends the intake contract arguments and maps the returned row", async () => {
    const calls: Array<{ name: string; args: Record<string, unknown> }> = [];
    const client = {
      rpc: (name: string, args: Record<string, unknown>) => {
        calls.push({ name, args });
        return Promise.resolve({
          data: { id: "s1", status: "pending", revision: 2 },
          error: null,
        });
      },
    } as unknown as SupabaseClient<Database>;

    const result = await submitPersonalCard(client, {
      roundId: "r1",
      captureKey: "key-a",
      holes: [{ hole: 1, strokes: 4, pickedUp: false }],
      writtenTotal: 4,
    });
    expect(result).toEqual({
      ok: true,
      result: { id: "s1", status: "pending", revision: 2 },
    });
    expect(calls).toEqual([
      {
        name: "player_submit_scorecard",
        args: {
          p_round: "r1",
          p_capture_key: "key-a",
          p_holes: [{ hole: 1, strokes: 4, pickedUp: false }],
          p_written_total: 4,
        },
      },
    ]);
  });

  it("reports a missing function instead of throwing, and keeps a reused key distinct", async () => {
    const missing = {
      rpc: () =>
        Promise.resolve({
          data: null,
          error: {
            code: "PGRST202",
            message: "Could not find the function public.player_own_scorecards",
          },
        }),
    } as unknown as SupabaseClient<Database>;
    expect(await loadOwnScorecards(missing)).toMatchObject({
      ok: false,
      reason: "not_installed",
    });
    expect(
      await submitPersonalCard(missing, {
        roundId: "r1",
        captureKey: "key-a",
        holes: [],
        writtenTotal: null,
      }),
    ).toMatchObject({ ok: false, reason: "not_installed" });

    const reused = {
      rpc: () =>
        Promise.resolve({
          data: null,
          error: { code: "23505", message: "capture_key_reused" },
        }),
    } as unknown as SupabaseClient<Database>;
    expect(
      await submitPersonalCard(reused, {
        roundId: "r1",
        captureKey: "key-a",
        holes: [],
        writtenTotal: null,
      }),
    ).toMatchObject({ ok: false, reason: "capture_key_reused" });
  });

  it("maps the own submissions array", async () => {
    const client = {
      rpc: () =>
        Promise.resolve({
          data: [{ id: "s1", roundId: "r1", status: "accepted", revision: 1 }],
          error: null,
        }),
    } as unknown as SupabaseClient<Database>;
    const result = await loadOwnScorecards(client);
    expect(result).toMatchObject({ ok: true });
    if (result.ok) {
      expect(result.scorecards.map((row) => row.status)).toEqual(["accepted"]);
    }
  });
});

describe("player_active_round RPC and first-time fallback", () => {
  const expected = { dayNumber: 1, playDate: "2026-12-31" };
  const activeRoundPayload = {
    roundId: "r-active",
    status: "open" as const,
    dayNumber: 1,
    playDate: "2026-12-31",
  };

  it("parses only a well-formed open, scoring or provisional payload for the expected day and date", () => {
    expect(parseActiveRound(activeRoundPayload, expected)).toEqual(activeRoundPayload);
    expect(parseActiveRound({ ...activeRoundPayload, status: "scoring" }, expected)?.status).toBe(
      "scoring",
    );
    expect(
      parseActiveRound({ ...activeRoundPayload, status: "provisional" }, expected)?.status,
    ).toBe("provisional");
    expect(
      parseActiveRound(
        {
          round_id: "r-snake",
          status: "open",
          day_number: 1,
          play_date: "2026-12-31",
        },
        expected,
      ),
    ).toEqual({
      roundId: "r-snake",
      status: "open",
      dayNumber: 1,
      playDate: "2026-12-31",
    });
    // Extra keys never cross into the typed value.
    expect(parseActiveRound({ ...activeRoundPayload, email: "a@b.c" }, expected)).toEqual(
      activeRoundPayload,
    );
  });

  it("rejects malformed payloads, unknown statuses and other days or dates", () => {
    expect(parseActiveRound(null, expected)).toBeNull();
    expect(parseActiveRound(undefined, expected)).toBeNull();
    expect(parseActiveRound("r-active", expected)).toBeNull();
    expect(parseActiveRound([activeRoundPayload], expected)).toBeNull();
    expect(parseActiveRound({ ...activeRoundPayload, roundId: "" }, expected)).toBeNull();
    expect(parseActiveRound({ ...activeRoundPayload, roundId: null }, expected)).toBeNull();
    expect(parseActiveRound({ ...activeRoundPayload, status: "draft" }, expected)).toBeNull();
    expect(parseActiveRound({ ...activeRoundPayload, status: "final" }, expected)).toBeNull();
    expect(parseActiveRound({ ...activeRoundPayload, status: "??" }, expected)).toBeNull();
    expect(parseActiveRound({ ...activeRoundPayload, dayNumber: 2 }, expected)).toBeNull();
    expect(parseActiveRound({ ...activeRoundPayload, dayNumber: "two" }, expected)).toBeNull();
    expect(
      parseActiveRound({ ...activeRoundPayload, playDate: "2027-01-01" }, expected),
    ).toBeNull();
    expect(parseActiveRound({ ...activeRoundPayload, playDate: null }, expected)).toBeNull();
    expect(
      parseActiveRound({ status: "open", dayNumber: 1, playDate: "2026-12-31" }, expected),
    ).toBeNull();
  });

  it("calls player_active_round with the event and day and maps the returned round", async () => {
    const calls: Array<{ name: string; args: Record<string, unknown> }> = [];
    const client = {
      rpc: (name: string, args: Record<string, unknown>) => {
        calls.push({ name, args });
        return Promise.resolve({ data: activeRoundPayload, error: null });
      },
    } as unknown as SupabaseClient<Database>;

    const result = await loadActiveRound(client, {
      tournamentId: "t1",
      dayNumber: 1,
      playDate: "2026-12-31",
    });

    expect(result).toEqual({ ok: true, round: activeRoundPayload });
    expect(calls).toEqual([
      {
        name: "player_active_round",
        args: { p_tournament: "t1", p_day_number: 1 },
      },
    ]);
  });

  it("returns no round for a null or malformed RPC payload and classifies RPC errors", async () => {
    const nullClient = {
      rpc: () => Promise.resolve({ data: null, error: null }),
    } as unknown as SupabaseClient<Database>;
    expect(
      await loadActiveRound(nullClient, {
        tournamentId: "t1",
        dayNumber: 1,
        playDate: "2026-12-31",
      }),
    ).toEqual({ ok: true, round: null });

    const malformedClient = {
      rpc: () => Promise.resolve({ data: { roundId: "r1", status: "final" }, error: null }),
    } as unknown as SupabaseClient<Database>;
    expect(
      await loadActiveRound(malformedClient, {
        tournamentId: "t1",
        dayNumber: 1,
        playDate: "2026-12-31",
      }),
    ).toEqual({ ok: true, round: null });

    const otherDayClient = {
      rpc: () => Promise.resolve({ data: { ...activeRoundPayload, dayNumber: 2 }, error: null }),
    } as unknown as SupabaseClient<Database>;
    expect(
      await loadActiveRound(otherDayClient, {
        tournamentId: "t1",
        dayNumber: 1,
        playDate: "2026-12-31",
      }),
    ).toEqual({ ok: true, round: null });

    const missingClient = {
      rpc: () =>
        Promise.resolve({
          data: null,
          error: { code: "PGRST202", message: "Could not find the function" },
        }),
    } as unknown as SupabaseClient<Database>;
    expect(
      await loadActiveRound(missingClient, {
        tournamentId: "t1",
        dayNumber: 1,
        playDate: "2026-12-31",
      }),
    ).toMatchObject({ ok: false, reason: "not_installed" });

    const networkClient = {
      rpc: () => Promise.reject(new Error("Failed to fetch")),
    } as unknown as SupabaseClient<Database>;
    expect(
      await loadActiveRound(networkClient, {
        tournamentId: "t1",
        dayNumber: 1,
        playDate: "2026-12-31",
      }),
    ).toMatchObject({ ok: false, reason: "network" });
  });

  it("resolves a first-time player through the RPC and keeps the existing sources first", async () => {
    const lookups: unknown[] = [];
    const success = async (): Promise<ActiveRoundResult> => ({
      ok: true,
      round: activeRoundPayload,
    });
    const lookup = async (input: unknown) => {
      lookups.push(input);
      return success();
    };

    // Existing published card wins; the RPC is not called.
    expect(
      await resolveActiveRoundId(
        active({ scorecards: [card({ roundId: "r-card" })] }),
        [],
        [],
        lookup,
      ),
    ).toBe("r-card");
    // Existing published round wins; the RPC is not called.
    expect(
      await resolveActiveRoundId(
        active(),
        [],
        [{ roundId: "r-pub", tournamentId: "t1", dayNumber: 1, playDate: "2026-12-31" }],
        lookup,
      ),
    ).toBe("r-pub");
    expect(lookups).toEqual([]);

    // First-time player with no readable round id: the RPC resolves the active day's round.
    expect(await resolveActiveRoundId(active(), [], [], lookup)).toBe("r-active");
    expect(lookups).toEqual([{ tournamentId: "t1", dayNumber: 1, playDate: "2026-12-31" }]);
  });

  it("keeps the honest no-round blocker when the RPC returns nothing or fails", async () => {
    const nullLookup = async (): Promise<ActiveRoundResult> => ({ ok: true, round: null });
    expect(await resolveActiveRoundId(active(), [], [], nullLookup)).toBeNull();
    const errorLookup = async (): Promise<ActiveRoundResult> => ({
      ok: false,
      reason: "not_installed",
      message: "Could not find the function",
    });
    expect(await resolveActiveRoundId(active(), [], [], errorLookup)).toBeNull();
    const throwingLookup = async (): Promise<ActiveRoundResult> => {
      throw new Error("Failed to fetch");
    };
    expect(await resolveActiveRoundId(active(), [], [], throwingLookup)).toBeNull();

    const unresolved = await resolveActiveRoundId(active(), [], [], nullLookup);
    expect(
      personalCardSubmitBlocker({
        demo: false,
        serverStatus: "ok",
        complete: true,
        targetRoundId: unresolved,
      }),
    ).toBe("golfer.scorecard.submitNeedsRound");
  });
});

describe("active round and hole data resolution", () => {
  it("takes the round id from the entry, a published card, own submissions, then public rounds", () => {
    expect(roundIdForActiveRound(active({ roundId: "r-entry" }), [], [])).toBe("r-entry");
    expect(
      roundIdForActiveRound(active({ scorecards: [card({ roundId: "r-card" })] }), [], []),
    ).toBe("r-card");
    expect(roundIdForActiveRound(active(), [own({ roundId: "r-own" })], [])).toBe("r-own");
    expect(
      roundIdForActiveRound(
        active(),
        [],
        [
          {
            roundId: "r-pub",
            tournamentId: "t1",
            dayNumber: 1,
            playDate: "2026-12-31",
          },
        ],
      ),
    ).toBe("r-pub");
    expect(
      roundIdForActiveRound(
        active(),
        [],
        [{ roundId: "r-other", tournamentId: "t2", dayNumber: 1, playDate: "2026-12-31" }],
      ),
    ).toBeNull();
  });

  it("resolves a first-time player's active round from the published round", () => {
    const published: PublishedRoundRef[] = [
      { roundId: "r-pub", tournamentId: "t1", dayNumber: 1, playDate: "2026-12-31" },
    ];
    expect(roundIdForActiveRound(active(), [], published)).toBe("r-pub");
  });

  it("submits a first-time player's card to the resolved published round", async () => {
    const calls: Array<{ name: string; args: Record<string, unknown> }> = [];
    const client = {
      rpc: (name: string, args: Record<string, unknown>) => {
        calls.push({ name, args });
        return Promise.resolve({
          data: { id: "s1", status: "pending", revision: 1 },
          error: null,
        });
      },
    } as unknown as SupabaseClient<Database>;
    const roundId = roundIdForActiveRound(
      active(),
      [],
      [{ roundId: "r-pub", tournamentId: "t1", dayNumber: 1, playDate: "2026-12-31" }],
    );
    expect(roundId).toBe("r-pub");

    const result = await submitPersonalCard(client, {
      roundId: roundId ?? "",
      captureKey: "first-key",
      holes: [{ hole: 1, strokes: 5, pickedUp: false }],
      writtenTotal: 5,
    });
    expect(result).toEqual({
      ok: true,
      result: { id: "s1", status: "pending", revision: 1 },
    });
    expect(calls).toEqual([
      {
        name: "player_submit_scorecard",
        args: {
          p_round: "r-pub",
          p_capture_key: "first-key",
          p_holes: [{ hole: 1, strokes: 5, pickedUp: false }],
          p_written_total: 5,
        },
      },
    ]);
  });

  it("stays null when the published rounds lack the active event or day", () => {
    expect(roundIdForActiveRound(active(), [], [])).toBeNull();
    expect(
      roundIdForActiveRound(
        active(),
        [],
        [
          { roundId: "r-other-event", tournamentId: "t2", dayNumber: 1, playDate: "2026-12-31" },
          { roundId: "r-other-day", tournamentId: "t1", dayNumber: 2, playDate: "2027-01-01" },
        ],
      ),
    ).toBeNull();
  });

  it("prefers a dated published round over a day-only reference", () => {
    expect(
      roundIdForActiveRound(
        active(),
        [],
        [
          { roundId: "r-undated", tournamentId: "t1", dayNumber: 1, playDate: "" },
          { roundId: "r-dated", tournamentId: "t1", dayNumber: 1, playDate: "2026-12-31" },
        ],
      ),
    ).toBe("r-dated");
    expect(
      roundIdForActiveRound(
        active(),
        [],
        [{ roundId: "r-undated", tournamentId: "t1", dayNumber: 1, playDate: "" }],
      ),
    ).toBe("r-undated");
  });

  it("keeps an earlier own submission for the day but never one from another event", () => {
    expect(roundIdForActiveRound(active(), [own({ roundId: "r-own" })], [])).toBe("r-own");
    expect(
      roundIdForActiveRound(
        active(),
        [own({ roundId: "r-other-event-own" })],
        [
          {
            roundId: "r-other-event-own",
            tournamentId: "t2",
            dayNumber: 1,
            playDate: "2026-12-31",
          },
        ],
      ),
    ).toBeNull();
    expect(
      roundIdForActiveRound(
        active(),
        [own({ roundId: "r-other-event-own" }), own({ id: "s2", roundId: "r-mine" })],
        [
          {
            roundId: "r-other-event-own",
            tournamentId: "t2",
            dayNumber: 1,
            playDate: "2026-12-31",
          },
        ],
      ),
    ).toBe("r-mine");
  });

  it("keeps the honest not-open message for a complete card with no round id", () => {
    expect(
      personalCardSubmitBlocker({
        demo: false,
        serverStatus: "ok",
        complete: true,
        targetRoundId: null,
      }),
    ).toBe("golfer.scorecard.submitNeedsRound");
    expect(
      personalCardSubmitBlocker({
        demo: false,
        serverStatus: "ok",
        complete: true,
        targetRoundId: "r-pub",
      }),
    ).toBeNull();
    expect(
      personalCardSubmitBlocker({
        demo: false,
        serverStatus: "ok",
        complete: false,
        targetRoundId: null,
      }),
    ).toBe("golfer.scorecard.submitNeedsAll");
  });

  it("accepts only complete, unique verified hole definitions", () => {
    expect(verifiedHoleDefinitions(card())).toHaveLength(18);
    const incomplete = card({
      holes: card().holes.slice(0, 17),
      holesTotal: 18,
    });
    expect(verifiedHoleDefinitions(incomplete)).toBeNull();
    const repeated = card({
      holes: card().holes.map((hole) => ({ ...hole, strokeIndex: 1 })),
    });
    expect(verifiedHoleDefinitions(repeated)).toBeNull();
  });

  it("reads hole definitions only from the matching active round", () => {
    const match = active({ scorecards: [card({ roundId: "r1" })] });
    expect(holeDefinitionsForActiveRound(match, "r1")).toHaveLength(18);
    const other = active({
      scorecards: [card({ roundId: "old", dayNumber: 2, playDate: "2026-12-30" })],
    });
    expect(holeDefinitionsForActiveRound(other, "r1")).toBeNull();
  });

  it("finds group partners from the published group, never another group", () => {
    const groups = [
      {
        startHole: 10,
        time: "06:30",
        dayNumber: 1,
        players: ["Ana Reyes", "Ben Cruz", "Carlo Lim"],
        playerIds: ["p1", "p2", "p3"],
      },
      {
        startHole: 1,
        time: "06:30",
        dayNumber: 1,
        players: ["Other Person"],
        playerIds: ["p9"],
      },
    ];
    expect(
      groupPartnersFor(groups, {
        name: "Ana Reyes",
        time: "06:30",
        hole: 10,
        dayNumber: 1,
      }),
    ).toEqual([
      { id: "p2", name: "Ben Cruz" },
      { id: "p3", name: "Carlo Lim" },
    ]);
    expect(
      groupPartnersFor(groups, { name: "Ana Reyes", time: "07:00", hole: 10, dayNumber: 1 }),
    ).toEqual([]);
  });

  it("picks the frozen partner card for the active round only", () => {
    const cards = [card({ roundId: "r-old", dayNumber: 2, playDate: "2026-12-30" })];
    expect(
      publishedCardForActiveRound(cards, {
        roundId: "r1",
        dayNumber: 1,
        date: "2026-12-31",
      }),
    ).toBeNull();
    const current = card({ roundId: "r1" });
    expect(
      publishedCardForActiveRound([current], {
        roundId: "r1",
        dayNumber: 1,
        date: "2026-12-31",
      }),
    ).toBe(current);
  });

  it("keeps the latest revision for the active round", () => {
    const latest = latestSubmissionForRound(
      [
        own({ id: "a", revision: 1, roundId: "r1" }),
        own({ id: "b", revision: 3, roundId: "r1" }),
        own({ id: "c", revision: 9, roundId: "r2" }),
      ],
      { roundId: "r1", dayNumber: 1, date: "2026-12-31" },
    );
    expect(latest?.id).toBe("b");
    expect(
      latestSubmissionForRound([own({ id: "x", roundId: "r2" })], {
        roundId: "r1",
        dayNumber: 1,
        date: "2026-12-31",
      }),
    ).toBeNull();
  });
});
