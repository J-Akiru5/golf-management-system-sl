import { describe, expect, it } from "vitest";
import {
  heldReleaseSurfaces,
  PUBLIC_RELEASE_SURFACES,
  parsePublicReleaseState,
  releaseIsHeld,
} from "./release";

const full = {
  tournamentId: "t1",
  pairings: false,
  teeTimes: true,
  roster: false,
  leaderboard: true,
  photos: false,
  rules: true,
};

describe("parsePublicReleaseState", () => {
  it("keeps the event id and every enforced surface flag", () => {
    expect(parsePublicReleaseState(full)).toEqual(full);
    expect(Object.keys(parsePublicReleaseState(full) ?? {}).sort()).toEqual([
      "leaderboard",
      "pairings",
      "photos",
      "roster",
      "rules",
      "teeTimes",
      "tournamentId",
    ]);
  });

  it("reads missing or non-boolean flags conservatively as released", () => {
    expect(parsePublicReleaseState({ tournamentId: "t1" })).toEqual({
      tournamentId: "t1",
      pairings: true,
      teeTimes: true,
      roster: true,
      leaderboard: true,
      photos: true,
      rules: true,
    });
    expect(
      parsePublicReleaseState({
        tournamentId: "t1",
        pairings: "false",
        leaderboard: 0,
        roster: null,
      }),
    ).toMatchObject({ pairings: true, leaderboard: true, roster: true });
  });

  it("returns null for a response without a tournament id or a non-object", () => {
    expect(parsePublicReleaseState(null)).toBeNull();
    expect(parsePublicReleaseState(undefined)).toBeNull();
    expect(parsePublicReleaseState([])).toBeNull();
    expect(parsePublicReleaseState("x")).toBeNull();
    expect(parsePublicReleaseState({})).toBeNull();
    expect(parsePublicReleaseState({ tournamentId: "   " })).toBeNull();
    expect(parsePublicReleaseState({ tournamentId: 42 })).toBeNull();
  });

  it("never carries unknown stored keys or audit fields", () => {
    const parsed = parsePublicReleaseState({
      ...full,
      publish_views: { pairings: false },
      publish_views_updated_by: "user-1",
      ownPair: false,
    });
    expect(Object.keys(parsed ?? {}).sort()).toEqual([
      "leaderboard",
      "pairings",
      "photos",
      "roster",
      "rules",
      "teeTimes",
      "tournamentId",
    ]);
    expect(JSON.stringify(parsed)).not.toContain("publish_views");
    expect(JSON.stringify(parsed)).not.toContain("user-1");
  });
});

describe("held surface helpers", () => {
  it("reports a surface held only when explicitly false", () => {
    const state = parsePublicReleaseState(full)!;
    expect(releaseIsHeld(state, "pairings")).toBe(true);
    expect(releaseIsHeld(state, "leaderboard")).toBe(false);
    expect(releaseIsHeld(null, "pairings")).toBe(false);
    expect(heldReleaseSurfaces(state)).toEqual(["pairings", "roster", "photos"]);
    expect(heldReleaseSurfaces(null)).toEqual([]);
  });

  it("lists the surfaces in the same order as the database setter", () => {
    expect(PUBLIC_RELEASE_SURFACES).toEqual([
      "pairings",
      "teeTimes",
      "roster",
      "leaderboard",
      "photos",
      "rules",
    ]);
  });
});
