import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { t } from "@/lib/i18n/t";
import { myGolfStats } from "@/lib/player/my-golf";
import type { PortalEntry, PortalScorecard } from "@/lib/player/portal";
import { demoOwnProfile, type OwnProfile } from "@/lib/player/profile";
import { MyGolf } from "./MyGolf";

const profile = (over: Partial<OwnProfile> = {}): OwnProfile => ({
  ...demoOwnProfile,
  verified: false,
  player: { id: "p1", name: "Ferdinand Salazar", ngapId: "30177" },
  ...over,
});

const card = (over: Partial<PortalScorecard> = {}): PortalScorecard => ({
  roundId: "round-1",
  dayNumber: 1,
  playDate: "2026-11-12",
  state: "final",
  version: 1,
  publishedAt: "2026-11-12T18:00:00+08:00",
  playingHandicap: 14,
  courseHandicap: 15,
  grossStrokes: 78,
  netStrokes: 65,
  grossPoints: 34,
  netPoints: 40,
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

describe("MyGolf screen", () => {
  it("renders honest zero and empty states with no verified badge", () => {
    const html = renderToStaticMarkup(
      createElement(MyGolf, {
        t,
        profile: profile(),
        stats: myGolfStats([]),
      }),
    );

    expect(html).toContain("FERDINAND SALAZAR");
    expect(html).toContain(">FS<");
    expect(html).not.toContain('data-testid="my-golf-verified"');
    expect(html).toContain("Tournaments played");
    expect(html).toContain("No published results yet");
    expect(html).toContain("Best gross");
    expect(html).toContain("No published gross yet");
    expect(html).toContain("Podiums");
    expect(html).toContain("Not tracked yet");
    expect(html).toContain('href="/my/card"');
    expect(html).toContain('href="/my/profile/history"');
    expect(html).toContain('href="/my/profile/stats"');
    expect(html).toContain('href="/my/schedule"');
    expect(html).toContain('href="/events?view=open"');
    expect(html).toContain('href="/my/profile/settings"');
  });

  it("shows achievements as a coming-soon disclosure, never a dead link", () => {
    const html = renderToStaticMarkup(
      createElement(MyGolf, {
        t,
        profile: profile(),
        stats: myGolfStats([]),
      }),
    );

    for (const id of ["history", "stats"]) {
      expect(html).toMatch(new RegExp(`<a[^>]*data-testid="my-golf-${id}"`));
      expect(html).not.toMatch(new RegExp(`<details[^>]*data-testid="my-golf-${id}"`));
    }
    for (const id of ["achievements"]) {
      expect(html).toMatch(new RegExp(`<details[^>]*data-testid="my-golf-${id}"`));
      expect(html).not.toMatch(new RegExp(`<a[^>]*data-testid="my-golf-${id}"`));
    }
    expect(html).toContain("Coming soon");
    expect(html).toContain("Not available yet");
  });

  it("shows the verified badge only when the profile says verified and renders real stats", () => {
    const entries = [
      entry({
        tournamentId: "event-1",
        scorecards: [
          card({ roundId: "r1", grossStrokes: 84 }),
          card({ roundId: "r2", grossStrokes: 79 }),
        ],
      }),
      entry({ tournamentId: "event-2", scorecards: [card({ roundId: "r3", grossStrokes: 81 })] }),
    ];
    const html = renderToStaticMarkup(
      createElement(MyGolf, {
        t,
        profile: profile({ verified: true }),
        stats: myGolfStats(entries),
        photoUrl: "/public-photo.jpg",
      }),
    );

    expect(html).toContain('data-testid="my-golf-verified"');
    expect(html).toContain("Verified");
    expect(html).toContain('src="/public-photo.jpg"');
    expect(html).toContain(">2<");
    expect(html).toContain(">79<");
    expect(html).not.toContain("No published results yet");
    expect(html).not.toContain("No published gross yet");
    expect(html).toContain("Not tracked yet");
  });

  it("labels the demo build as sample data", () => {
    const html = renderToStaticMarkup(
      createElement(MyGolf, {
        t,
        profile: demoOwnProfile,
        stats: myGolfStats([]),
        demo: true,
      }),
    );
    expect(html).toContain("Sample data.");
    expect(html).toContain("ANTONIO ALCANTARA");
  });
});
