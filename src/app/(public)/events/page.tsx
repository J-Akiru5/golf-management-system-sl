import type { Metadata } from "next";
import { EventsBrowser } from "@/components/public/EventsBrowser";
import { type ArchivedEvent, loadEventArchive } from "@/lib/data/supabase/event-archive";
import { getI18n } from "@/lib/i18n/server";
import { parseEventListView } from "@/lib/public/event-listing";
import { openGraphFor, SITE_NAME, twitterFor } from "@/lib/seo";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createSupabasePublicClient } from "@/lib/supabase/public";
import { todayInManila } from "./_lib/today";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  const description = t("events.metaDescription");
  return {
    title: t("events.metaTitle"),
    description,
    alternates: { canonical: "/events" },
    openGraph: openGraphFor({
      title: `${t("events.metaTitle")} | ${SITE_NAME}`,
      description,
      path: "/events",
    }),
    twitter: twitterFor({
      title: `${t("events.metaTitle")} | ${SITE_NAME}`,
      description,
    }),
  };
}

/**
 * The events portfolio.
 *
 * It lists only what `public_event_archive()` returns: events the club has announced, in state open
 * or closed. The default view shows the events whose real `entriesOpen` flag is true; the All events
 * view keeps the full archive. A project that has not applied that migration falls back to the
 * showcase and then the older public read, so the page works either way. With no events it says so
 * plainly; it never falls back to sample events, because inventing a tournament on the club's public
 * site is worse than an empty page.
 */
export default async function EventsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string | string[] }>;
}) {
  const [params, { t }] = await Promise.all([searchParams, getI18n()]);
  const view = parseEventListView(params.view);
  const today = todayInManila();
  let events: ArchivedEvent[] = [];
  let failed = false;

  if (isSupabaseConfigured()) {
    try {
      events = (await loadEventArchive(createSupabasePublicClient(), today)) ?? [];
    } catch {
      failed = true;
    }
  }

  return <EventsBrowser t={t} view={view} events={events} failed={failed} />;
}
