import { describe, expect, it } from "vitest";
import type { HoleDefinition } from "@/lib/scoring/types";
import {
  acknowledgeSubmission,
  clearHole,
  createPersonalDraftState,
  emptyCardStorage,
  enqueueSubmission,
  failSubmission,
  isRetryableReason,
  markAttempt,
  mergeRoundIntoStorage,
  nextRetryDelayMs,
  parseCardStorage,
  personalCardSummary,
  roundKeyFor,
  setHolePickedUp,
  setHoleStrokes,
  shouldAutoFlush,
  stepperStroke,
  submissionFor,
} from "./scorecard-personal";

const PAR4_HOLES: HoleDefinition[] = Array.from({ length: 18 }, (_, index) => ({
  number: index + 1,
  par: 4,
  strokeIndex: index + 1,
}));

function draft(
  holeCount = 18,
  overrides: Partial<Parameters<typeof createPersonalDraftState>[0]> = {},
) {
  return createPersonalDraftState({
    roundKey: roundKeyFor({
      tournamentId: "t1",
      roundId: "r1",
      dayNumber: 1,
      playDate: "2026-12-31",
    }),
    roundId: "r1",
    dayNumber: 1,
    playDate: "2026-12-31",
    holeCount,
    captureKey: "key-a",
    now: "2026-12-31T08:00:00.000Z",
    ...overrides,
  });
}

function filled(state: ReturnType<typeof draft>, strokes = 4) {
  let next = state;
  for (let hole = 1; hole <= state.holeCount; hole += 1) {
    next = setHoleStrokes(
      next,
      hole,
      strokes,
      `2026-12-31T08:${String(hole).padStart(2, "0")}:00.000Z`,
    );
  }
  return next;
}

describe("personal card summary", () => {
  it("totals gross, front/back, net and Stableford from verified hole data", () => {
    const state = filled(draft(), 4);
    const summary = personalCardSummary(state.holes, 18, PAR4_HOLES, 18);
    expect(summary).toMatchObject({
      entered: 18,
      complete: true,
      missing: [],
      pickups: 0,
      gross: 72,
      frontGross: 36,
      backGross: 36,
      net: 54,
      frontNet: 27,
      backNet: 27,
      grossPoints: 36,
      frontPoints: 18,
      backPoints: 18,
      netPoints: 54,
      hasHoleData: true,
      hasHandicap: true,
    });
  });

  it("shows running totals while holes are still missing", () => {
    let state = draft(18);
    for (let hole = 1; hole <= 9; hole += 1) {
      state = setHoleStrokes(state, hole, 4, "2026-12-31T09:00:00.000Z");
    }
    const summary = personalCardSummary(state.holes, 18, PAR4_HOLES, 18);
    expect(summary).toMatchObject({
      entered: 9,
      complete: false,
      gross: 36,
      frontGross: 36,
      backGross: null,
      net: 27,
      frontNet: 27,
      backNet: null,
      grossPoints: 18,
      frontPoints: 18,
      backPoints: null,
      netPoints: 27,
    });
    expect(summary.missing).toEqual([10, 11, 12, 13, 14, 15, 16, 17, 18]);
  });

  it("counts a pick-up as a hole with no strokes and 0 points", () => {
    let state = filled(draft(), 4);
    state = setHolePickedUp(state, 1, true, "2026-12-31T09:00:00.000Z");
    const summary = personalCardSummary(state.holes, 18, PAR4_HOLES, 18);
    expect(summary).toMatchObject({
      entered: 18,
      complete: true,
      pickups: 1,
      gross: 68,
      frontGross: 32,
      grossPoints: 34,
      net: 51,
      frontNet: 24,
      netPoints: 51,
    });
  });

  it("omits net and Stableford when hole data or handicap is missing", () => {
    const state = filled(draft(9), 4);
    const withoutHoles = personalCardSummary(state.holes, 9, null, 9);
    expect(withoutHoles).toMatchObject({
      gross: 36,
      net: null,
      grossPoints: null,
      netPoints: null,
      hasHoleData: false,
    });
    const withoutHandicap = personalCardSummary(state.holes, 9, PAR4_HOLES.slice(0, 9), null);
    expect(withoutHandicap).toMatchObject({
      gross: 36,
      grossPoints: 18,
      net: null,
      netPoints: null,
      hasHoleData: true,
      hasHandicap: false,
    });
  });

  it("treats incomplete or repeated stroke indexes as unverified", () => {
    const broken = PAR4_HOLES.slice(0, 9).map((hole) => ({ ...hole, strokeIndex: 1 }));
    expect(personalCardSummary(filled(draft(9), 4).holes, 9, broken, 9).hasHoleData).toBe(false);
    expect(
      personalCardSummary(filled(draft(9), 4).holes, 9, PAR4_HOLES.slice(0, 8), 9).net,
    ).toBeNull();
  });
});

describe("stepper and draft editing", () => {
  it("starts from verified par when empty and clears below the minimum", () => {
    expect(stepperStroke(null, 1, 4)).toBe(4);
    expect(stepperStroke(null, 1, null)).toBe(1);
    expect(stepperStroke(4, 1, 4)).toBe(5);
    expect(stepperStroke(20, 1, 4)).toBe(20);
    expect(stepperStroke(2, -1, 4)).toBe(1);
    expect(stepperStroke(1, -1, 4)).toBeNull();
    expect(stepperStroke(null, -1, 4)).toBeNull();
  });

  it("builds a complete submission with pick-ups and a written gross total", () => {
    let state = filled(draft(9), 4);
    state = setHolePickedUp(state, 3, true, "2026-12-31T09:01:00.000Z");
    expect(submissionFor(state)).toEqual({
      holes: [
        { hole: 1, strokes: 4, pickedUp: false },
        { hole: 2, strokes: 4, pickedUp: false },
        { hole: 3, strokes: null, pickedUp: true },
        { hole: 4, strokes: 4, pickedUp: false },
        { hole: 5, strokes: 4, pickedUp: false },
        { hole: 6, strokes: 4, pickedUp: false },
        { hole: 7, strokes: 4, pickedUp: false },
        { hole: 8, strokes: 4, pickedUp: false },
        { hole: 9, strokes: 4, pickedUp: false },
      ],
      writtenTotal: 32,
    });
    expect(submissionFor(draft(9))).toBeNull();
    let allPickups = draft(9);
    for (let hole = 1; hole <= 9; hole += 1) {
      allPickups = setHolePickedUp(allPickups, hole, true, "2026-12-31T09:00:00.000Z");
    }
    expect(submissionFor(allPickups)?.writtenTotal).toBeNull();
  });

  it("clears a hole and rejects out-of-range values", () => {
    let state = setHoleStrokes(draft(9), 1, 5, "2026-12-31T09:00:00.000Z");
    expect(setHoleStrokes(state, 1, 0, "2026-12-31T09:00:00.000Z")).toBe(state);
    expect(setHoleStrokes(state, 1, 21, "2026-12-31T09:00:00.000Z")).toBe(state);
    state = clearHole(state, 1, "2026-12-31T09:01:00.000Z");
    expect(state.holes[1]).toBeUndefined();
  });
});

describe("capture key stability", () => {
  it("keeps the same key across edits and retries before a sync", () => {
    let state = draft(9);
    expect(state.captureKey).toBe("key-a");
    state = setHoleStrokes(state, 1, 4, "2026-12-31T09:00:00.000Z");
    expect(state.captureKey).toBe("key-a");
    state = filled(state, 4);
    state = enqueueSubmission(state, "2026-12-31T09:10:00.000Z");
    expect(state.queue).toHaveLength(1);
    expect(state.queue[0]?.captureKey).toBe("key-a");
    state = markAttempt(state, "key-a", "2026-12-31T09:11:00.000Z");
    state = failSubmission(state, "key-a", "network", "2026-12-31T09:11:01.000Z");
    expect(state.captureKey).toBe("key-a");
    expect(state.queue[0]).toMatchObject({
      captureKey: "key-a",
      attempts: 1,
      lastError: "network",
    });
    // Retrying the same key does not add a second queue entry.
    state = enqueueSubmission(state, "2026-12-31T09:12:00.000Z");
    expect(state.queue).toHaveLength(1);
    expect(state.queue[0]?.attempts).toBe(1);
  });

  it("rotates the key after a sync and starts a new submission", () => {
    let state = filled(draft(9), 4);
    state = enqueueSubmission(state, "2026-12-31T09:10:00.000Z");
    state = markAttempt(state, "key-a", "2026-12-31T09:11:00.000Z");
    state = acknowledgeSubmission(
      state,
      "key-a",
      { status: "pending", revision: 1 },
      "2026-12-31T09:11:02.000Z",
    );
    expect(state.queue).toEqual([]);
    expect(state.lastSyncedCaptureKey).toBe("key-a");
    expect(state.lastSyncedRevision).toBe(1);

    state = setHoleStrokes(state, 2, 5, "2026-12-31T09:20:00.000Z", "key-b");
    expect(state.captureKey).toBe("key-b");
    expect(state.lastSyncedCaptureKey).toBe("key-a");
    expect(state.holes[2]?.strokes).toBe(5);
    expect(submissionFor(state)?.writtenTotal).toBe(37);

    // A second edit before sending keeps the new key.
    state = setHoleStrokes(state, 3, 5, "2026-12-31T09:21:00.000Z", "key-c");
    expect(state.captureKey).toBe("key-b");
  });

  it("updates an unattempted queued card in place, and rotates after an attempt", () => {
    let state = filled(draft(9), 4);
    state = enqueueSubmission(state, "2026-12-31T09:10:00.000Z");
    state = setHoleStrokes(state, 1, 5, "2026-12-31T09:11:00.000Z");
    expect(state.captureKey).toBe("key-a");
    expect(state.queue[0]?.holes[0]).toEqual({ hole: 1, strokes: 5, pickedUp: false });
    expect(state.queue[0]?.writtenTotal).toBe(37);

    state = markAttempt(state, "key-a", "2026-12-31T09:12:00.000Z");
    state = setHoleStrokes(state, 1, 6, "2026-12-31T09:13:00.000Z", "key-b");
    expect(state.captureKey).toBe("key-b");
    expect(state.queue).toEqual([]);
    expect(submissionFor(state)?.writtenTotal).toBe(38);
  });

  it("drops a queued copy when an edit leaves the draft incomplete", () => {
    let state = filled(draft(9), 4);
    state = enqueueSubmission(state, "2026-12-31T09:10:00.000Z");
    state = clearHole(state, 9, "2026-12-31T09:11:00.000Z");
    expect(state.captureKey).toBe("key-a");
    expect(state.queue).toEqual([]);
    expect(state.holes[9]).toBeUndefined();
  });
});

describe("sync queue idempotency and retry", () => {
  it("queues nothing while incomplete, and never duplicates the same key", () => {
    let state = draft(9);
    expect(enqueueSubmission(state, "2026-12-31T09:00:00.000Z")).toBe(state);
    state = filled(state, 4);
    state = enqueueSubmission(state, "2026-12-31T09:10:00.000Z");
    const queued = enqueueSubmission(state, "2026-12-31T09:10:05.000Z");
    expect(queued.queue).toHaveLength(1);
    expect(queued.queue[0]?.captureKey).toBe("key-a");
    expect(queued.queue[0]?.attempts).toBe(0);
    expect(queued.queue[0]?.holes).toHaveLength(9);
  });

  it("keeps retryable failures queued and clears final failures without losing the draft", () => {
    let state = filled(draft(9), 4);
    state = enqueueSubmission(state, "2026-12-31T09:10:00.000Z");
    state = markAttempt(state, "key-a", "2026-12-31T09:11:00.000Z");
    const network = failSubmission(state, "key-a", "network", "2026-12-31T09:11:01.000Z");
    expect(network.queue[0]).toMatchObject({ captureKey: "key-a", lastError: "network" });
    expect(network.holes).toEqual(state.holes);

    const closed = failSubmission(state, "key-a", "round_closed", "2026-12-31T09:11:01.000Z");
    expect(closed.queue).toEqual([]);
    expect(closed.holes).toEqual(state.holes);
    expect(submissionFor(closed)).not.toBeNull();
  });

  it("retries on the same key with bounded backoff", () => {
    expect(nextRetryDelayMs(1)).toBe(5000);
    expect(nextRetryDelayMs(2)).toBe(15000);
    expect(nextRetryDelayMs(3)).toBe(45000);
    expect(nextRetryDelayMs(4)).toBe(60000);
    expect(nextRetryDelayMs(99)).toBe(60000);
    expect(isRetryableReason(null)).toBe(true);
    expect(isRetryableReason("network")).toBe(true);
    expect(isRetryableReason("auth")).toBe(true);
    expect(isRetryableReason("round_closed")).toBe(false);
    expect(isRetryableReason("not_installed")).toBe(false);

    let state = filled(draft(9), 4);
    state = enqueueSubmission(state, "2026-12-31T09:10:00.000Z");
    expect(shouldAutoFlush(state, false, Date.parse("2026-12-31T09:10:01Z"))).toBe(false);
    expect(shouldAutoFlush(state, true, Date.parse("2026-12-31T09:10:01Z"))).toBe(true);
    state = markAttempt(state, "key-a", "2026-12-31T09:11:00.000Z");
    state = failSubmission(state, "key-a", "network", "2026-12-31T09:11:00.000Z");
    expect(shouldAutoFlush(state, true, Date.parse("2026-12-31T09:11:03Z"))).toBe(false);
    expect(shouldAutoFlush(state, true, Date.parse("2026-12-31T09:11:05Z"))).toBe(true);
  });
});

describe("local storage shape", () => {
  it("round-trips a draft, rejects another account, and caps stored rounds", () => {
    let storage = emptyCardStorage("user-1", "2026-12-31T08:00:00.000Z");
    const first = filled(draft(9), 4);
    storage = mergeRoundIntoStorage(storage, first, "2026-12-31T08:00:00.000Z");
    const parsed = parseCardStorage(JSON.parse(JSON.stringify(storage)), "user-1");
    expect(parsed?.userId).toBe("user-1");
    expect(parsed?.rounds[first.roundKey]?.captureKey).toBe("key-a");
    expect(parsed?.rounds[first.roundKey]?.holes[1]).toEqual({ strokes: 4, pickedUp: false });
    expect(parseCardStorage(storage, "user-2")).toBeNull();
    expect(parseCardStorage({ ...storage, version: 2 }, "user-1")).toBeNull();

    for (let index = 0; index < 6; index += 1) {
      const extra = createPersonalDraftState({
        roundKey: `round:r-${index}`,
        roundId: `r-${index}`,
        dayNumber: index + 1,
        playDate: "2027-01-01",
        holeCount: 18,
        captureKey: `key-${index}`,
        now: `2027-01-0${index + 1}T08:00:00.000Z`,
      });
      storage = mergeRoundIntoStorage(storage, extra, `2027-01-0${index + 1}T08:00:00.000Z`);
    }
    expect(Object.keys(storage.rounds)).toHaveLength(4);
  });

  it("ignores a bad stored hole but keeps the rest of the draft", () => {
    const storage = mergeRoundIntoStorage(
      emptyCardStorage("user-1", "2026-12-31T08:00:00.000Z"),
      filled(draft(9), 4),
      "2026-12-31T08:00:00.000Z",
    );
    const raw = JSON.parse(JSON.stringify(storage));
    raw.rounds[draft(9).roundKey].holes["2"] = { strokes: 99, pickedUp: false };
    const parsed = parseCardStorage(raw, "user-1");
    const state = parsed?.rounds[draft(9).roundKey];
    expect(state?.holes[2]).toBeUndefined();
    expect(state?.holes[1]).toEqual({ strokes: 4, pickedUp: false });
  });
});
