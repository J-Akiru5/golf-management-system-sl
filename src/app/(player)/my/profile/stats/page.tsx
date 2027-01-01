import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { MyGolfPerformance } from "@/components/golfer/MyGolfPerformance";
import { getI18n } from "@/lib/i18n/server";
import { demoPortalState } from "@/lib/player/demo";
import { myGolfPerformance } from "@/lib/player/my-golf";
import { loadPortal } from "@/lib/player/portal";
import { signedInClient } from "@/lib/player/session";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("golfer.statsPage.metaTitle") };
}

export const dynamic = "force-dynamic";

/**
 * Performance Statistics: scoring figures counted only from the published cards already in the
 * player's own portal entries. Missing complete cards or missing hole pars stay honest empty
 * states; nothing is estimated and no non-published data is read.
 */
export default async function MyGolfStatsPage() {
  const { t } = await getI18n();

  if (!isSupabaseConfigured()) {
    const state = demoPortalState();
    return <MyGolfPerformance t={t} stats={myGolfPerformance(state.entries)} demo />;
  }

  const client = await signedInClient("/my/profile/stats");
  const portal = await loadPortal(client);
  if (!portal.linked || !portal.player) redirect("/my");

  return <MyGolfPerformance t={t} stats={myGolfPerformance(portal.entries)} />;
}
