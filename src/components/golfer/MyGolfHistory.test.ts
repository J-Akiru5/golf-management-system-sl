import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { t } from "@/lib/i18n/t";
import { myGolfHistory } from "@/lib/player/my-golf";
import type { PortalEntry, PortalScorecard } from "@/lib/player/portal";
import { MyGolfHistory } from "./MyGolfHistory";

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

describe("MyGolfHistory screen", () => {
  it("shows an honest empty state when the player has no entries", () => {
    const html = renderToStaticMarkup(
      createElement(MyGolfHistory, { t, events: myGolfHistory([]) }),
    );

    expect(html).toContain('data-testid="my-golf-history"');
    expect(html).toContain("<h1");
    expect(html).toContain("Tournament History");
    expect(html).toContain("No tournament history yet");
    expect(html).toContain("When the club adds you to an event");
    expect(html).toContain('href="/my/profile"');
    expect(html).toContain('href="/events?view=open"');
    expect(html).not.toContain('data-testid="my-golf-history-event"');
  });

  it("shows event dates, published card figures and an honest no-result status", () => {
    const history = myGolfHistory([
      entry({
        tournamentId: "event-1",
        eventName: "Bamboo Tee",
        dates: ["2026-11-12", "2026-11-13"],
        eventDate: "2026-11-12",
        scorecards: [
          card({ roundId: "r1", dayNumber: 1, grossStrokes: 78, grossPoints: 36 }),
          card({
            roundId: "r2",
            dayNumber: 2,
            playDate: "2026-11-13",
            grossStrokes: 80,
            grossPoints: 34,
          }),
        ],
      }),
      entry({
        tournamentId: "event-2",
        eventName: "President's Cup",
        dates: ["2026-10-01"],
        eventDate: "2026-10-01",
        published: false,
        scorecards: [],
      }),
    ]);
    const html = renderToStaticMarkup(createElement(MyGolfHistory, { t, events: history }));

    expect(html).toContain("Bamboo Tee");
    expect(html).toContain("President&#x27;s Cup");
    expect(html).toContain("Nov 12–13, 2026");
    expect(html).toContain("Day 1");
    expect(html).toContain("Gross 78");
    expect(html).toContain("36 pts");
    expect(html).toContain("Gross 80");
    expect(html).toContain("34 pts");
    expect(html).toContain("No published result yet");
    expect(html).toContain('href="/my/card"');
    expect(html.match(/data-testid="my-golf-history-event"/g)).toHaveLength(2);
    expect(html.match(/data-testid="my-golf-history-no-result"/g)).toHaveLength(1);
    expect(html).toContain("<h2");
    expect(html).toContain("<h3");
    expect(html).toContain("<ul");
  });

  it("never shows a gross for pick-up or incomplete cards", () => {
    const history = myGolfHistory([
      entry({
        tournamentId: "event-1",
        scorecards: [
          card({ roundId: "pickup", grossStrokes: 40, grossPoints: 12, pickups: 1 }),
          card({
            roundId: "partial",
            grossStrokes: 35,
            holesCounted: 9,
            holesTotal: 18,
            grossPoints: null,
          }),
        ],
      }),
    ]);
    const html = renderToStaticMarkup(createElement(MyGolfHistory, { t, events: history }));

    expect(html).toContain("Pick-up card");
    expect(html).toContain("12 pts");
    expect(html).toContain("Incomplete card");
    expect(html).not.toContain("Gross 40");
    expect(html).not.toContain("Gross 35");
  });

  it("renders no private fields and labels the demo build", () => {
    const withPrivate = {
      ...entry({
        tournamentId: "event-1",
        scorecards: [card({ roundId: "r1", grossStrokes: 78 })],
      }),
      phone: "0917 555 0101",
      email: "private@example.com",
      ngapId: "30177",
      photoPath: "private/photo.jpg",
    } as PortalEntry;
    const html = renderToStaticMarkup(
      createElement(MyGolfHistory, { t, events: myGolfHistory([withPrivate]), demo: true }),
    );

    expect(html).toContain("Sample data.");
    expect(html).not.toContain("0917 555 0101");
    expect(html).not.toContain("private@example.com");
    expect(html).not.toContain("30177");
    expect(html).not.toContain("private/photo.jpg");
  });
});
