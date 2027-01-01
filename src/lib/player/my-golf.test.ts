import { describe, expect, it } from "vitest";
import { t } from "@/lib/i18n/t";
import {
  MY_GOLF_MENU,
  myGolfHistory,
  myGolfPerformance,
  myGolfStats,
  ownPublicPhotoPath,
} from "./my-golf";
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

describe("myGolfHistory", () => {
  it("is empty when the player has no entries", () => {
    expect(myGolfHistory([])).toEqual([]);
  });

  it("lists events newest first with real dates and no invented results", () => {
    const history = myGolfHistory([
      entry({
        tournamentId: "old",
        eventName: "Old Cup",
        eventDate: "2026-10-01",
        dates: ["2026-10-01"],
        published: false,
      }),
      entry({
        tournamentId: "new",
        eventName: "Bamboo Tee",
        eventDate: "2026-11-12",
        dates: ["2026-11-13", "2026-11-12"],
        scorecards: [
          card({
            roundId: "r2",
            dayNumber: 2,
            playDate: "2026-11-13",
            grossStrokes: 80,
            grossPoints: 35,
          }),
          card({
            roundId: "r1",
            dayNumber: 1,
            playDate: "2026-11-12",
            grossStrokes: 78,
            grossPoints: 37,
          }),
        ],
      }),
      entry({
        tournamentId: "undated",
        eventName: "No Date",
        eventDate: null,
        dates: [],
      }),
    ]);

    expect(history.map((event) => event.eventName)).toEqual(["Bamboo Tee", "Old Cup", "No Date"]);
    const bamboo = history[0];
    expect(bamboo?.id).toBe("new");
    expect(bamboo?.dates).toEqual(["2026-11-12", "2026-11-13"]);
    expect(bamboo?.latestDate).toBe("2026-11-13");
    expect(bamboo?.hasPublishedCard).toBe(true);
    expect(bamboo?.cards).toEqual([
      {
        roundId: "r1",
        dayNumber: 1,
        playDate: "2026-11-12",
        grossStrokes: 78,
        grossPoints: 37,
        holesCounted: 18,
        holesTotal: 18,
        hasPickups: false,
      },
      {
        roundId: "r2",
        dayNumber: 2,
        playDate: "2026-11-13",
        grossStrokes: 80,
        grossPoints: 35,
        holesCounted: 18,
        holesTotal: 18,
        hasPickups: false,
      },
    ]);
    expect(history[1]?.hasPublishedCard).toBe(false);
    expect(history[1]?.cards).toEqual([]);
    expect(history[2]?.dates).toEqual([]);
    expect(history[2]?.latestDate).toBeNull();
  });

  it("never shows a gross for pick-up, partial or missing-gross published cards", () => {
    const history = myGolfHistory([
      entry({
        tournamentId: "event-1",
        scorecards: [
          card({ roundId: "pickup", grossStrokes: 40, pickups: 1, grossPoints: 12 }),
          card({
            roundId: "partial",
            grossStrokes: 35,
            holesCounted: 9,
            holesTotal: 18,
            grossPoints: null,
          }),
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
          card({ roundId: "missing", grossStrokes: null, grossPoints: null }),
        ],
      }),
    ]);

    const cards = history[0]?.cards ?? [];
    expect(cards).toHaveLength(4);
    expect(cards.every((item) => item.grossStrokes === null)).toBe(true);
    expect(cards.find((item) => item.roundId === "pickup")?.hasPickups).toBe(true);
    expect(cards.find((item) => item.roundId === "pickup")?.grossPoints).toBe(12);
    expect(cards.find((item) => item.roundId === "picked-hole")?.hasPickups).toBe(true);
    expect(cards.find((item) => item.roundId === "missing")?.grossPoints).toBeNull();
  });

  it("keeps only the portal's public facts and drops every private field", () => {
    const raw = entry({
      tournamentId: "event-1",
      scorecards: [card({ roundId: "r1", playerId: "player-secret" })],
    });
    const withPrivate = {
      ...raw,
      phone: "0917 555 0101",
      email: "private@example.com",
      ngapId: "30177",
      playerId: "player-secret",
      photoPath: "private/photo.jpg",
    } as PortalEntry;

    const history = myGolfHistory([withPrivate]);
    const serialized = JSON.stringify(history);
    expect(serialized).not.toContain("0917 555 0101");
    expect(serialized).not.toContain("private@example.com");
    expect(serialized).not.toContain("30177");
    expect(serialized).not.toContain("player-secret");
    expect(serialized).not.toContain("private/photo.jpg");
    expect(Object.keys(history[0] ?? {})).toEqual([
      "id",
      "eventName",
      "dates",
      "latestDate",
      "cards",
      "hasPublishedCard",
    ]);
    expect(Object.keys(history[0]?.cards[0] ?? {})).toEqual([
      "roundId",
      "dayNumber",
      "playDate",
      "grossStrokes",
      "grossPoints",
      "holesCounted",
      "holesTotal",
      "hasPickups",
    ]);
  });
});

describe("myGolfPerformance", () => {
  const holesFor = (pars: number[]): PortalScorecard["holes"] =>
    pars.map((par, index) => ({
      hole: index + 1,
      par,
      strokeIndex: index + 1,
      grossStrokes: par,
      handicapStrokes: 0,
      netStrokes: par,
      grossPoints: 2,
      netPoints: 2,
    }));

  it("reports honest zeros and nulls with no published cards", () => {
    const empty = {
      eventsPlayed: 0,
      publishedRounds: 0,
      completeRounds: 0,
      bestGross: null,
      averageGross: null,
      scoringVsPar: null,
      parKnownRounds: 0,
      hasPublishedCards: false,
    };
    expect(myGolfPerformance([])).toEqual(empty);
    expect(myGolfPerformance([entry({ published: false })])).toEqual(empty);
  });

  it("counts published rounds, complete rounds, best and average gross", () => {
    const stats = myGolfPerformance([
      entry({
        tournamentId: "event-1",
        scorecards: [
          card({ roundId: "r1", grossStrokes: 84 }),
          card({ roundId: "r2", grossStrokes: 79 }),
        ],
      }),
      entry({ tournamentId: "event-2", scorecards: [card({ roundId: "r3", grossStrokes: 81 })] }),
      entry({
        tournamentId: "event-3",
        scorecards: [
          card({ roundId: "pickup", grossStrokes: 40, pickups: 1 }),
          card({ roundId: "partial", grossStrokes: 35, holesCounted: 9, holesTotal: 18 }),
        ],
      }),
    ]);

    expect(stats).toEqual({
      eventsPlayed: 3,
      publishedRounds: 5,
      completeRounds: 3,
      bestGross: 79,
      averageGross: 81.3,
      scoringVsPar: null,
      parKnownRounds: 0,
      hasPublishedCards: true,
    });
  });

  it("computes scoring vs par only over complete cards that carry hole pars", () => {
    const stats = myGolfPerformance([
      entry({
        tournamentId: "event-1",
        scorecards: [
          card({
            roundId: "r1",
            grossStrokes: 9,
            holesCounted: 2,
            holesTotal: 2,
            holes: holesFor([4, 3]),
          }),
          card({
            roundId: "r2",
            grossStrokes: 5,
            holesCounted: 2,
            holesTotal: 2,
            holes: holesFor([3, 3]),
          }),
          // Complete gross but no hole detail, so par is unknown and this card stays out of vs par.
          card({ roundId: "r3", grossStrokes: 72 }),
          // Pick-up card with hole pars must stay out of every gross figure.
          card({
            roundId: "pickup",
            grossStrokes: 4,
            holesCounted: 2,
            holesTotal: 2,
            pickups: 1,
            holes: holesFor([4, 3]),
          }),
        ],
      }),
    ]);

    expect(stats.publishedRounds).toBe(4);
    expect(stats.completeRounds).toBe(3);
    expect(stats.bestGross).toBe(5);
    expect(stats.averageGross).toBe(28.7);
    expect(stats.parKnownRounds).toBe(2);
    expect(stats.scoringVsPar).toBe(0.5);
  });

  it("keeps the hub stat strip figures consistent with the full performance figures", () => {
    const entries = [
      entry({
        tournamentId: "event-1",
        scorecards: [
          card({ roundId: "r1", grossStrokes: 81 }),
          card({ roundId: "r2", grossStrokes: 79 }),
        ],
      }),
    ];
    const hub = myGolfStats(entries);
    const full = myGolfPerformance(entries);
    expect(full.eventsPlayed).toBe(hub.tournamentsPlayed);
    expect(full.bestGross).toBe(hub.bestGross);
    expect(full.hasPublishedCards).toBe(hub.hasPublishedCards);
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

  it("links to real screens and leaves only achievements as coming soon", () => {
    const links = Object.fromEntries(MY_GOLF_MENU.map((item) => [item.id, item.href]));
    expect(links).toEqual({
      history: "/my/profile/history",
      scorecards: "/my/card",
      stats: "/my/profile/stats",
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
