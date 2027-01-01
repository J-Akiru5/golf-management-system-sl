import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { MyGolfHistory } from "@/components/golfer/MyGolfHistory";
import { getI18n } from "@/lib/i18n/server";
import { demoPortalState } from "@/lib/player/demo";
import { myGolfHistory } from "@/lib/player/my-golf";
import { loadPortal } from "@/lib/player/portal";
import { signedInClient } from "@/lib/player/session";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("golfer.history.metaTitle") };
}

export const dynamic = "force-dynamic";

/**
 * Tournament History: the signed-in player's own events from the portal.
 *
 * Only the portal's entries and their published scorecards are read. Events without a published
 * card say so honestly instead of showing a guessed result, and guests never reach the page.
 */
export default async function MyGolfHistoryPage() {
  const { t } = await getI18n();

  if (!isSupabaseConfigured()) {
    const state = demoPortalState();
    return <MyGolfHistory t={t} events={myGolfHistory(state.entries)} demo />;
  }

  const client = await signedInClient("/my/profile/history");
  const portal = await loadPortal(client);
  if (!portal.linked || !portal.player) redirect("/my");

  return <MyGolfHistory t={t} events={myGolfHistory(portal.entries)} />;
}
