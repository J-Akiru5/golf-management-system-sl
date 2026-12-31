import { describe, expect, it } from "vitest";
import type { CardValue } from "@/lib/scoring/submission";
import type { Scorecard } from "@/lib/scoring/types";
import {
  buildPlayerCardDiff,
  buildPlayerCardQueue,
  canDecidePlayerCard,
  findApprovedCardForEntries,
  formatPlayerCardTime,
  PLAYER_CARD_HISTORY_LIMIT,
  type PlayerScorecardSubmission,
  parsePendingPlayerCardLink,
  parsePlayerScorecardHole,
  parsePlayerScorecardRow,
  pendingPlayerCardLinkKey,
  playerCardHoleValue,
  playerCardStrokesFor,
  serializePendingPlayerCardLink,
  summarisePlayerCardDecision,
  validatePlayerCardRejectReason,
} from "./player-scorecards";

const rawRow = (overrides: Record<string, unknown> = {}) => ({
  id: "sub-1",
  club_id: "club-1",
  round_id: "round-1",
  registration_id: "reg-1",
  player_id: "player-1",
  revision: 1,
  status: "pending",
  capture_key: "capture-1",
  holes: [
    { hole: 1, strokes: 5, pickedUp: false },
    { hole: 2, strokes: null, pickedUp: true },
    { hole: 3, strokes: 4, pickedUp: false },
  ],
  written_total: 9,
  submitted_at: "2026-12-31T08:00:00.000Z",
  decided_by: null,
  decided_at: null,
  decision_reason: null,
  accepted_scorecard_id: null,
  ...overrides,
});

const submission = (
  overrides: Partial<PlayerScorecardSubmission> = {},
): PlayerScorecardSubmission => ({
  id: "sub-1",
  clubId: "club-1",
  roundId: "round-1",
  registrationId: "reg-1",
  playerId: "player-1",
  revision: 1,
  status: "pending",
  captureKey: "capture-1",
  holes: [
    { hole: 1, strokes: 5 },
    { hole: 2, strokes: null, pickedUp: true },
    { hole: 3, strokes: 4 },
  ],
  writtenTotal: 9,
  submittedAt: "2026-12-31T08:00:00.000Z",
  decidedBy: null,
  decidedAt: null,
  decisionReason: null,
  acceptedScorecardId: null,
  ...overrides,
});

const deskCard = (overrides: Partial<Scorecard> = {}): Scorecard => ({
  id: "card-1",
  roundId: "round-1",
  playerId: "player-1",
  scorerId: "player-2",
  source: "manual",
  revision: 1,
  status: "approved",
  entries: [
    { hole: 1, strokes: 5, confidence: null, manuallyConfirmed: true },
    { hole: 2, strokes: null, pickedUp: true, confidence: null, manuallyConfirmed: true },
    { hole: 3, strokes: 4, confidence: null, manuallyConfirmed: true },
  ],
  writtenTotal: 9,
  submittedAt: "2026-12-31T07:30:00.000Z",
  ...overrides,
});

describe("parsePlayerScorecardRow", () => {
  it("maps a valid row and keeps the pick-up hole", () => {
    const row = parsePlayerScorecardRow(rawRow());
    expect(row).not.toBeNull();
    expect(row).toMatchObject({
      id: "sub-1",
      clubId: "club-1",
      roundId: "round-1",
      registrationId: "reg-1",
      playerId: "player-1",
      revision: 1,
      status: "pending",
      captureKey: "capture-1",
      writtenTotal: 9,
      submittedAt: "2026-12-31T08:00:00.000Z",
      decidedBy: null,
      decidedAt: null,
      decisionReason: null,
      acceptedScorecardId: null,
    });
    expect(row?.holes).toEqual([
      { hole: 1, strokes: 5 },
      { hole: 2, strokes: null, pickedUp: true },
      { hole: 3, strokes: 4 },
    ]);
  });

  it("accepts a decided row with its reason and linked card", () => {
    const row = parsePlayerScorecardRow(
      rawRow({
        status: "rejected",
        decided_by: "user-1",
        decided_at: "2026-12-31T09:00:00.000Z",
        decision_reason: "Wrong card",
      }),
    );
    expect(row).toMatchObject({
      status: "rejected",
      decidedBy: "user-1",
      decisionReason: "Wrong card",
      acceptedScorecardId: null,
    });
  });

  it("refuses malformed rows instead of guessing fields", () => {
    expect(parsePlayerScorecardRow(rawRow({ id: "" }))).toBeNull();
    expect(parsePlayerScorecardRow(rawRow({ status: "unknown" }))).toBeNull();
    expect(parsePlayerScorecardRow(rawRow({ revision: 0 }))).toBeNull();
    expect(parsePlayerScorecardRow(rawRow({ revision: 1.5 }))).toBeNull();
    expect(parsePlayerScorecardRow(rawRow({ holes: [] }))).toBeNull();
    expect(parsePlayerScorecardRow(rawRow({ written_total: 0 }))).toBeNull();
    expect(parsePlayerScorecardRow(rawRow({ written_total: "nine" }))).toBeNull();
    expect(parsePlayerScorecardRow(rawRow({ submitted_at: "not a date" }))).toBeNull();
    expect(parsePlayerScorecardRow(null)).toBeNull();
  });

  it("refuses duplicate holes and holes that are not valid", () => {
    expect(
      parsePlayerScorecardRow(
        rawRow({
          holes: [
            { hole: 1, strokes: 5 },
            { hole: 1, strokes: 4 },
          ],
        }),
      ),
    ).toBeNull();
    expect(parsePlayerScorecardRow(rawRow({ holes: [{ hole: 0, strokes: 5 }] }))).toBeNull();
    expect(parsePlayerScorecardRow(rawRow({ holes: [{ hole: 1, strokes: -1 }] }))).toBeNull();
    expect(
      parsePlayerScorecardRow(rawRow({ holes: [{ hole: 1, strokes: 5, pickedUp: true }] })),
    ).toBeNull();
  });
});

describe("parsePlayerScorecardHole", () => {
  it("keeps a blank submitted hole without inventing a score", () => {
    expect(parsePlayerScorecardHole({ hole: 4, strokes: null, pickedUp: false })).toEqual({
      hole: 4,
      strokes: null,
    });
    expect(parsePlayerScorecardHole({ hole: 4, pickedUp: true })).toEqual({
      hole: 4,
      strokes: null,
      pickedUp: true,
    });
  });

  it("rejects a pick-up that carries a stroke count and non-object values", () => {
    expect(parsePlayerScorecardHole({ hole: 4, strokes: 5, pickedUp: true })).toBeNull();
    expect(parsePlayerScorecardHole({ hole: 4, strokes: "5" })).toBeNull();
    expect(parsePlayerScorecardHole("hole 4")).toBeNull();
  });
});

describe("playerCardStrokesFor", () => {
  const holes = [
    { number: 1, par: 4, strokeIndex: 1 },
    { number: 2, par: 3, strokeIndex: 2 },
    { number: 3, par: 5, strokeIndex: 3 },
  ];

  it("converts a pick-up to X and leaves unsent holes blank", () => {
    expect(
      playerCardStrokesFor(holes, [
        { hole: 1, strokes: 5 },
        { hole: 2, strokes: null, pickedUp: true },
      ]),
    ).toEqual({ 1: "5", 2: "X", 3: "" });
  });

  it("reports the cell value for a pick-up, a stroke and a blank hole", () => {
    expect(playerCardHoleValue({ hole: 1, strokes: null, pickedUp: true })).toBe("X");
    expect(playerCardHoleValue({ hole: 1, strokes: 4 })).toBe("4");
    expect(playerCardHoleValue({ hole: 1, strokes: null })).toBeNull();
  });
});

describe("validatePlayerCardRejectReason", () => {
  it("refuses an empty or short reason", () => {
    for (const value of ["", "  ", "no", " ab "]) {
      const result = validatePlayerCardRejectReason(value);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.message).toMatch(/3 characters/i);
    }
  });

  it("accepts a trimmed reason of at least 3 characters", () => {
    expect(validatePlayerCardRejectReason("  wrong card  ")).toEqual({
      ok: true,
      reason: "wrong card",
    });
  });
});

describe("decision state", () => {
  it("allows a decision only while the submission is pending", () => {
    expect(canDecidePlayerCard({ status: "pending" })).toBe(true);
    expect(canDecidePlayerCard({ status: "accepted" })).toBe(false);
    expect(canDecidePlayerCard({ status: "rejected" })).toBe(false);
    expect(canDecidePlayerCard({ status: "superseded" })).toBe(false);
  });

  it("summarises accepted and rejected rows with their final fields", () => {
    expect(
      summarisePlayerCardDecision({
        status: "accepted",
        acceptedScorecardId: "card-9",
        decisionReason: null,
      }),
    ).toEqual({
      status: "accepted",
      canDecide: false,
      acceptedScorecardId: "card-9",
      reason: null,
    });
    expect(
      summarisePlayerCardDecision({
        status: "rejected",
        acceptedScorecardId: null,
        decisionReason: "Wrong card",
      }),
    ).toEqual({
      status: "rejected",
      canDecide: false,
      acceptedScorecardId: null,
      reason: "Wrong card",
    });
    expect(
      summarisePlayerCardDecision({
        status: "pending",
        acceptedScorecardId: null,
        decisionReason: null,
      }).canDecide,
    ).toBe(true);
  });
});

describe("buildPlayerCardQueue", () => {
  it("keeps the latest pending revision per player and hides superseded rows", () => {
    const queue = buildPlayerCardQueue([
      submission({
        id: "old",
        revision: 1,
        submittedAt: "2026-12-31T08:00:00.000Z",
      }),
      submission({
        id: "new",
        revision: 2,
        submittedAt: "2026-12-31T08:05:00.000Z",
      }),
      submission({
        id: "superseded",
        revision: 3,
        status: "superseded",
        playerId: "player-2",
      }),
      submission({
        id: "other",
        revision: 1,
        playerId: "player-2",
        submittedAt: "2026-12-31T07:30:00.000Z",
      }),
    ]);

    expect(queue.pending.map((row) => row.id)).toEqual(["other", "new"]);
    expect(queue.history).toEqual([]);
  });

  it("keeps the latest decision per player and lists newest decisions first", () => {
    const queue = buildPlayerCardQueue([
      submission({
        id: "p1-old",
        status: "rejected",
        decisionReason: "First try",
        decidedAt: "2026-12-31T08:00:00.000Z",
      }),
      submission({
        id: "p1-new",
        revision: 2,
        status: "accepted",
        acceptedScorecardId: "card-2",
        decidedAt: "2026-12-31T10:00:00.000Z",
      }),
      submission({
        id: "p2",
        playerId: "player-2",
        status: "rejected",
        decisionReason: "Wrong card",
        decidedAt: "2026-12-31T09:00:00.000Z",
      }),
      submission({ id: "pending", playerId: "player-3", status: "pending" }),
    ]);

    expect(queue.pending.map((row) => row.id)).toEqual(["pending"]);
    expect(queue.history.map((row) => row.id)).toEqual(["p1-new", "p2"]);
    expect(queue.history[0]?.acceptedScorecardId).toBe("card-2");
    expect(queue.history[1]?.decisionReason).toBe("Wrong card");
  });

  it("caps the history list", () => {
    const rows = Array.from({ length: PLAYER_CARD_HISTORY_LIMIT + 5 }, (_, index) =>
      submission({
        id: `row-${index}`,
        playerId: `player-${index}`,
        status: "accepted",
        acceptedScorecardId: `card-${index}`,
        decidedAt: `2026-12-31T08:${String(index).padStart(2, "0")}:00.000Z`,
      }),
    );
    const queue = buildPlayerCardQueue(rows);
    expect(queue.history).toHaveLength(PLAYER_CARD_HISTORY_LIMIT);
  });
});

describe("buildPlayerCardDiff", () => {
  const holeNumbers = [1, 2, 3, 4];

  it("marks a submission with no approved desk card as having nothing to compare yet", () => {
    const diff = buildPlayerCardDiff(
      submission({ holes: [{ hole: 1, strokes: 5 }], writtenTotal: 5 }),
      [deskCard({ status: "submitted" })],
      "player-1",
      holeNumbers,
    );

    expect(diff.deskCardId).toBeNull();
    expect(diff.deskCardRevision).toBeNull();
    expect(diff.mismatchCount).toBe(0);
    expect(diff.holes.every((hole) => hole.state === "no_desk_card")).toBe(true);
    expect(diff.writtenTotal.state).toBe("unknown");
  });

  it("highlights only the mismatching holes and never resolves them", () => {
    const diff = buildPlayerCardDiff(
      submission({
        holes: [
          { hole: 1, strokes: 5 },
          { hole: 2, strokes: null, pickedUp: true },
          { hole: 3, strokes: 6 },
        ],
        writtenTotal: 10,
      }),
      [deskCard(), deskCard({ id: "card-rejected", status: "rejected", revision: 2, entries: [] })],
      "player-1",
      holeNumbers,
    );

    expect(diff.deskCardId).toBe("card-1");
    expect(diff.deskCardRevision).toBe(1);
    expect(diff.mismatchCount).toBe(1);
    expect(diff.holes).toEqual([
      { hole: 1, submitted: "5", desk: "5", state: "match" },
      { hole: 2, submitted: "X", desk: "X", state: "match" },
      { hole: 3, submitted: "6", desk: "4", state: "mismatch" },
      { hole: 4, submitted: null, desk: null, state: "match" },
    ]);
    expect(diff.writtenTotal).toEqual({ submitted: 10, desk: 9, state: "mismatch" });
  });

  it("uses the latest approved revision and compares the written total when both exist", () => {
    const diff = buildPlayerCardDiff(
      submission({ writtenTotal: 9 }),
      [
        deskCard({ id: "card-1", revision: 1, writtenTotal: 8 }),
        deskCard({ id: "card-2", revision: 3, writtenTotal: 9 }),
      ],
      "player-1",
      holeNumbers,
    );

    expect(diff.deskCardId).toBe("card-2");
    expect(diff.deskCardRevision).toBe(3);
    expect(diff.mismatchCount).toBe(0);
    expect(diff.writtenTotal).toEqual({ submitted: 9, desk: 9, state: "match" });
  });

  it("treats a missing desk entry as a mismatch when the player has a value", () => {
    const diff = buildPlayerCardDiff(
      submission({ holes: [{ hole: 1, strokes: 5 }], writtenTotal: null }),
      [deskCard({ entries: [], writtenTotal: null })],
      "player-1",
      [1],
    );
    expect(diff.holes[0]).toEqual({
      hole: 1,
      submitted: "5",
      desk: null,
      state: "mismatch",
    });
    expect(diff.writtenTotal.state).toBe("unknown");
  });
});

describe("findApprovedCardForEntries", () => {
  const entries: CardValue[] = [
    { hole: 1, strokes: 5 },
    { hole: 2, strokes: null, pickedUp: true },
    { hole: 3, strokes: 4 },
  ];

  it("finds the latest approved card with the same holes", () => {
    const match = findApprovedCardForEntries(
      [
        deskCard({ id: "old", revision: 1 }),
        deskCard({ id: "new", revision: 2 }),
        deskCard({ id: "submitted", status: "submitted", revision: 3 }),
        deskCard({
          id: "different",
          entries: [{ hole: 1, strokes: 6, confidence: null, manuallyConfirmed: true }],
          revision: 4,
        }),
      ],
      "player-1",
      entries,
    );
    expect(match?.id).toBe("new");
  });

  it("returns null when no approved card matches or the player differs", () => {
    expect(
      findApprovedCardForEntries([deskCard({ status: "submitted" })], "player-1", entries),
    ).toBeNull();
    expect(findApprovedCardForEntries([deskCard()], "player-2", entries)).toBeNull();
  });
});

describe("pending player card link", () => {
  it("round-trips through storage and rejects malformed values", () => {
    const link = {
      roundId: "round-1",
      submissionId: "sub-1",
      playerId: "player-1",
      revision: 2,
    };
    const raw = serializePendingPlayerCardLink(link);
    expect(parsePendingPlayerCardLink(raw)).toEqual(link);
    expect(pendingPlayerCardLinkKey("round-1")).toBe("teeline:player-card-link:round-1");
    expect(parsePendingPlayerCardLink(null)).toBeNull();
    expect(parsePendingPlayerCardLink("not json")).toBeNull();
    expect(parsePendingPlayerCardLink(JSON.stringify({ ...link, revision: 0 }))).toBeNull();
    expect(parsePendingPlayerCardLink(JSON.stringify({ ...link, submissionId: "" }))).toBeNull();
  });
});

describe("formatPlayerCardTime", () => {
  it("returns null for an unreadable timestamp and text for a valid one", () => {
    expect(formatPlayerCardTime("not a date")).toBeNull();
    expect(formatPlayerCardTime(null)).toBeNull();
    expect(formatPlayerCardTime("2026-12-31T08:00:00.000Z")).not.toBe("");
  });
});
