import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { ArchivedEvent } from "@/lib/data/supabase/event-archive";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { makeTranslator, t } from "@/lib/i18n/t";
import { EventsBrowser } from "./EventsBrowser";

const event = (over: Partial<ArchivedEvent> = {}): ArchivedEvent => ({
  tournamentId: "t-open",
  name: "Open Cup",
  dates: ["2026-12-10", "2026-12-11"],
  startFormat: "shotgun",
  firstTeeTime: "06:30",
  cutOffDate: "2026-12-01",
  entered: 12,
  entriesOpen: true,
  featured: false,
  finished: false,
  hasRules: false,
  phase: "upcoming",
  ...over,
});

const openEvent = event();
const closedEvent = event({
  tournamentId: "t-closed",
  name: "Closed Cup",
  entriesOpen: false,
  entered: 0,
  phase: "completed",
  finished: true,
});

const render = (props: Partial<Parameters<typeof EventsBrowser>[0]> = {}) =>
  renderToStaticMarkup(
    createElement(EventsBrowser, {
      t,
      view: "open",
      events: [openEvent, closedEvent],
      failed: false,
      ...props,
    }),
  );

describe("EventsBrowser", () => {
  it("shows only open events in the open view, with the existing Enter action", () => {
    const html = render({ view: "open" });
    expect(html).toContain("Open Cup");
    expect(html).not.toContain("Closed Cup");
    expect(html).toContain('href="/enter/t-open"');
    expect(html).not.toContain('href="/enter/t-closed"');
    expect(html).toContain("1 event open for entry");
    expect(html).toContain('href="/events/t-open"');
    expect(html).toContain("12 entered");
    expect(html).toContain("Open for entry");
    const openTab = html.match(/<a[^>]*data-testid="events-view-open"[^>]*>/)?.[0] ?? "";
    const allTab = html.match(/<a[^>]*data-testid="events-view-all"[^>]*>/)?.[0] ?? "";
    expect(openTab).toContain('aria-current="page"');
    expect(allTab).not.toContain("aria-current");
  });

  it("keeps closed and completed events in All events without an Enter link", () => {
    const html = render({ view: "all" });
    expect(html).toContain("Open Cup");
    expect(html).toContain("Closed Cup");
    expect(html).toContain("2 events");
    expect(html).toContain('href="/enter/t-open"');
    expect(html).not.toContain('href="/enter/t-closed"');
    expect(html).toContain('href="/events/t-closed"');
    expect(html).toContain("Entries closed");
    expect(html).toContain("Completed");
    expect(html).toContain("No entries yet");
    const openTab = html.match(/<a[^>]*data-testid="events-view-open"[^>]*>/)?.[0] ?? "";
    const allTab = html.match(/<a[^>]*data-testid="events-view-all"[^>]*>/)?.[0] ?? "";
    expect(allTab).toContain('aria-current="page"');
    expect(openTab).not.toContain("aria-current");
  });

  it("shows an honest empty state when nothing is open and points to the archive", () => {
    const html = render({ view: "open", events: [closedEvent] });
    expect(html).toContain("No events are open for entry right now");
    expect(html).not.toContain("Closed Cup");
    expect(html).toContain("0 events open for entry");
    expect(html).toContain('href="/events?view=all"');
    expect(html).toContain("See all events");
  });

  it("shows an honest empty state for an empty archive", () => {
    const openHtml = render({ view: "open", events: [] });
    expect(openHtml).toContain("No events are open for entry right now");
    expect(openHtml).toContain('href="/"');
    const allHtml = render({ view: "all", events: [] });
    expect(allHtml).toContain("No events are listed yet");
    expect(allHtml).toContain('href="/"');
  });

  it("reports a failed read without inventing an event", () => {
    const html = render({ view: "open", events: [], failed: true });
    expect(html).toContain("The event list could not be read just now.");
    expect(html).toContain("The list");
    expect(html).not.toContain('href="/enter/');
  });

  it("renders the new view labels in the reader's language", () => {
    const html = render({ t: makeTranslator(getDictionary("tl")), view: "open" });
    expect(html).toContain("Bukas para sa entry");
    expect(html).toContain("Lahat ng event");
    expect(html).toContain("Mag-enter");
  });
});
