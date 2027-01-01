import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { t } from "@/lib/i18n/t";
import { myGolfPerformance } from "@/lib/player/my-golf";
import type { PortalEntry, PortalScorecard } from "@/lib/player/portal";
import { MyGolfPerformance } from "./MyGolfPerformance";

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
  netStrokes: 64,
  grossPoints: 36,
  netPoints: 42,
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

describe("MyGolfPerformance screen", () => {
  it("shows the honest not-enough-rounds state when there are no published cards", () => {
    const html = renderToStaticMarkup(
      createElement(MyGolfPerformance, {
        t,
        stats: myGolfPerformance([entry({ published: false })]),
      }),
    );

    expect(html).toContain('data-testid="my-golf-performance"');
    expect(html).toContain("<h1");
    expect(html).toContain("Performance Statistics");
    expect(html).toContain("Not enough published rounds yet");
    expect(html).toContain("When the club publishes a scorecard for you");
    expect(html).toContain('href="/my/profile"');
    expect(html).not.toContain("Best gross");
  });

  it("shows real figures computed only from complete published cards", () => {
    const entries = [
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
        ],
      }),
      entry({
        tournamentId: "event-2",
        scorecards: [card({ roundId: "r3", grossStrokes: 79 })],
      }),
    ];
    const html = renderToStaticMarkup(
      createElement(MyGolfPerformance, { t, stats: myGolfPerformance(entries) }),
    );

    expect(html).toContain("Tournaments played");
    expect(html).toContain("Published rounds");
    expect(html).toContain("Complete rounds");
    expect(html).toContain("Best gross");
    expect(html).toContain("Average gross");
    expect(html).toContain("Scoring vs par");
    expect(html).toContain(">31<"); // average of 9, 5 and 79 = 31
    expect(html).toContain(">5<"); // best gross
    expect(html).toContain("+0.5"); // scoring vs par over the two par-known cards
    expect(html).toContain("Average of 3 complete rounds");
    expect(html).toContain("Per round, over 2 complete rounds");
    expect(html).toContain("Counted only from scorecards the club has published for you.");
  });

  it("keeps partial and pick-up cards out of the gross figures with honest notes", () => {
    const entries = [
      entry({
        tournamentId: "event-1",
        scorecards: [
          card({ roundId: "pickup", grossStrokes: 40, pickups: 1 }),
          card({ roundId: "partial", grossStrokes: 35, holesCounted: 9, holesTotal: 18 }),
        ],
      }),
    ];
    const html = renderToStaticMarkup(
      createElement(MyGolfPerformance, { t, stats: myGolfPerformance(entries) }),
    );

    expect(html).toContain("Includes cards without a complete gross");
    expect(html).toContain("No complete card yet");
    expect(html).toContain("No published gross yet");
    expect(html).toContain("Not enough complete rounds yet");
    expect(html).toContain("Not enough complete published rounds yet");
    expect(html).not.toContain("Average of");
  });

  it("says par is missing when complete cards carry no hole pars", () => {
    const entries = [
      entry({
        tournamentId: "event-1",
        scorecards: [card({ roundId: "r1", grossStrokes: 78 })],
      }),
    ];
    const html = renderToStaticMarkup(
      createElement(MyGolfPerformance, { t, stats: myGolfPerformance(entries) }),
    );

    expect(html).toContain("Average of 1 complete round");
    expect(html).toContain("Par is not on the published cards yet");
    expect(html).not.toContain('Scoring vs par</dt><dd class="is-empty">+');
  });

  it("labels the demo build as sample data", () => {
    const html = renderToStaticMarkup(
      createElement(MyGolfPerformance, {
        t,
        stats: myGolfPerformance([entry({ scorecards: [card()] })]),
        demo: true,
      }),
    );

    expect(html).toContain("Sample data.");
  });
});
