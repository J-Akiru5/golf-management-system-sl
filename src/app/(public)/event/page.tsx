import type { Metadata } from "next";
import { GuestEventHome } from "@/components/golfer/GuestEventHome";
import { loadEventArchive } from "@/lib/data/supabase/event-archive";
import { readPublicPairings } from "@/lib/data/supabase/public-cache";
import { getI18n } from "@/lib/i18n/server";
import { manilaToday } from "@/lib/player/dashboard";
import { type GuestEvent, guestEventFromPairings, pickGuestEvent } from "@/lib/public/guest-home";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createSupabasePublicClient } from "@/lib/supabase/public";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
    title: t("golfer.home.guestMetaTitle"),
    description: t("golfer.home.guestMetaDescription"),
    alternates: { canonical: "/event" },
  };
}

/**
 * The announced event for the guest Home, from public reads only.
 *
 * The event archive covers announced events before and after the draw is published. If that read
 * is unavailable, the published pairings header is the fallback. A held pairings surface is already
 * filtered by the database read (`publish_allows`), so this page never widens what a guest sees.
 */
async function loadGuestEvent(): Promise<GuestEvent | null> {
  if (!isSupabaseConfigured()) return null;
  const today = manilaToday();
  const [archive, pairings] = await Promise.all([
    loadEventArchive(createSupabasePublicClient(), today).catch(() => null),
    readPublicPairings().catch(() => null),
  ]);
  const archived = archive ? pickGuestEvent(archive) : null;
  if (archived) {
    return {
      tournamentId: archived.tournamentId,
      name: archived.name,
      dates: [...archived.dates],
      phase: archived.phase,
    };
  }
  return guestEventFromPairings(pairings);
}

/**
 * The guest event Home. The guest Home tab still points at the product landing page (`/`); this
 * dedicated public route carries the tournament view for guests inside the public shell and its
 * mounted guest navigation.
 */
export default async function GuestEventPage() {
  const { t } = await getI18n();
  const event = await loadGuestEvent();
  return <GuestEventHome t={t} event={event} />;
}
