import { describe, expect, it } from "vitest";
import { t } from "@/lib/i18n/t";
import { MY_GOLF_MENU, myGolfStats, ownPublicPhotoPath } from "./my-golf";
import type { PortalEntry, PortalScorecard } from "./portal";
import type { OwnProfile } from "./profile";

const card = (over: Partial<PortalScorecard> = {}): PortalScorecard => ({
  roundId: "round-1",
  dayNumber: 1,
  playDate: "2026-11-12",
  state: "final",
  version: 1,
  publishedAt: "2026-11-12T18:00:00+08:00",
  playingHandicap: 14,
  courseHandicap: 15,
  grossStrokes: 82,
  netStrokes: 68,
  grossPoints: 30,
  netPoints: 38,
  holesCounted: 18,
  holesTotal: 18,
  holes: [],
  ...over,
});

const entry = (over: Partial<PortalEntry> = {}): PortalEntry => ({
  tournamentId: "event-1",
  eventName: "Bamboo Tee",
  eventDate: "2026-11-12",
  dates: ["2026-11-12"],
  startFormat: "shotgun",
  firstTeeTime: "06:30",
  state: "published",
  status: "ok",
  reasons: [],
  frozenIndex: 12.4,
  playingHandicap: 14,
  category: "Regular",
  tee: "White",
  flight: "Flight A",
  paymentStatus: "paid",
  published: true,
  start: null,
  starts: [],
  scorecards: [],
  ...over,
});

describe("myGolfStats", () => {
  it("shows honest zero and empty states when there is no published history", () => {
    expect(myGolfStats([])).toEqual({
      tournamentsPlayed: 0,
      bestGross: null,
      podiums: null,
      hasPublishedCards: false,
    });
    expect(myGolfStats([entry()])).toEqual({
      tournamentsPlayed: 0,
      bestGross: null,
      podiums: null,
      hasPublishedCards: false,
    });
  });

  it("counts distinct events with a published card and takes the lowest complete gross", () => {
    const stats = myGolfStats([
      entry({
        tournamentId: "event-1",
        scorecards: [
          card({ roundId: "r1", grossStrokes: 84 }),
          card({ roundId: "r2", grossStrokes: 79 }),
        ],
      }),
      entry({ tournamentId: "event-2", scorecards: [] }),
      entry({ tournamentId: "event-3", scorecards: [card({ roundId: "r3", grossStrokes: 81 })] }),
    ]);
    expect(stats).toEqual({
      tournamentsPlayed: 2,
      bestGross: 79,
      podiums: null,
      hasPublishedCards: true,
    });
  });

  it("ignores pick-up, partial and missing gross cards so a best gross is never guessed", () => {
    const stats = myGolfStats([
      entry({
        tournamentId: "event-1",
        scorecards: [
          card({ roundId: "pickup", grossStrokes: 40, pickups: 1 }),
          card({
            roundId: "picked-hole",
            grossStrokes: 70,
            holes: [
              {
                hole: 1,
                par: 4,
                strokeIndex: 1,
                grossStrokes: 0,
                pickedUp: true,
                handicapStrokes: 1,
                netStrokes: null,
                grossPoints: 0,
                netPoints: null,
              },
            ],
          }),
          card({ roundId: "partial", grossStrokes: 35, holesCounted: 9, holesTotal: 18 }),
          card({ roundId: "unknown", grossStrokes: null }),
        ],
      }),
    ]);
    expect(stats).toEqual({
      tournamentsPlayed: 1,
      bestGross: null,
      podiums: null,
      hasPublishedCards: true,
    });
  });

  it("never invents a podium count", () => {
    const stats = myGolfStats([
      entry({ tournamentId: "event-1", scorecards: [card({ roundId: "r1" })] }),
    ]);
    expect(stats.podiums).toBeNull();
  });
});

describe("ownPublicPhotoPath", () => {
  const profile = (photo: Partial<OwnProfile["photo"]>): Pick<OwnProfile, "photo"> => ({
    photo: { private: true, public: false, publicConsentAt: null, ...photo },
  });

  it("returns the public path only when the record allows a public copy", () => {
    expect(ownPublicPhotoPath(profile({ public: true }), { p1: "club/token.jpg" }, "p1")).toBe(
      "club/token.jpg",
    );
  });

  it("hides the photo without public consent even if a path was supplied", () => {
    expect(
      ownPublicPhotoPath(profile({ private: true, public: false }), { p1: "club/token.jpg" }, "p1"),
    ).toBeNull();
  });

  it("returns null for a missing or blank public path", () => {
    expect(ownPublicPhotoPath(profile({ public: true }), {}, "p1")).toBeNull();
    expect(ownPublicPhotoPath(profile({ public: true }), { p1: "   " }, "p1")).toBeNull();
  });
});

describe("MY_GOLF_MENU", () => {
  it("lists the six menu entries in spec order", () => {
    expect(MY_GOLF_MENU.map((item) => item.id)).toEqual([
      "history",
      "scorecards",
      "stats",
      "achievements",
      "partners",
      "upcoming",
    ]);
  });

  it("links only to real existing routes and leaves unbuilt screens as coming soon", () => {
    const links = Object.fromEntries(MY_GOLF_MENU.map((item) => [item.id, item.href]));
    expect(links).toEqual({
      history: null,
      scorecards: "/my/card",
      stats: null,
      achievements: null,
      partners: "/my/schedule",
      upcoming: "/events?view=open",
    });
  });

  it("has translated labels and descriptions for every entry", () => {
    for (const item of MY_GOLF_MENU) {
      expect(t(item.labelKey).trim()).not.toBe("");
      expect(t(item.descriptionKey).trim()).not.toBe("");
    }
  });
});
