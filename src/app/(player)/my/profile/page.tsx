import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { MyGolf } from "@/components/golfer/MyGolf";
import { loadPublicPhotos } from "@/lib/data/public-results";
import { getI18n } from "@/lib/i18n/server";
import { publicPhotoUrl } from "@/lib/photo";
import { demoPortalState } from "@/lib/player/demo";
import { myGolfStats, ownPublicPhotoPath } from "@/lib/player/my-golf";
import { loadPortal } from "@/lib/player/portal";
import { demoOwnProfile, mapOwnProfile, profileFromPortal } from "@/lib/player/profile";
import { signedInClient } from "@/lib/player/session";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("golfer.profile.metaTitle") };
}

export const dynamic = "force-dynamic";

/**
 * My Golf: the signed-in player's profile hub.
 *
 * Figures come only from the portal's published scorecards; events without a published card do
 * not count as played, and podiums stay an honest empty state until a real source exists. The
 * avatar uses the public photo copy only when the profile says that copy is allowed; otherwise it
 * falls back to initials. Guests never reach this page: the public shell has no My Golf tab and
 * the player proxy sends signed-out visitors to sign in.
 */
export default async function MyGolfPage() {
  const { t } = await getI18n();

  if (!isSupabaseConfigured()) {
    const state = demoPortalState();
    return (
      <MyGolf
        t={t}
        profile={demoOwnProfile}
        stats={myGolfStats(state.entries)}
        photoUrl={undefined}
        demo
      />
    );
  }

  const client = await signedInClient("/my/profile");
  const portal = await loadPortal(client);
  if (!portal.linked || !portal.player) redirect("/my");

  const player = portal.player;

  // The record and the public photo read are independent, so they start together. A failed record
  // read is not a broken page: the portal already has the linked name, NGAP number and last index.
  const [profileResult, photos] = await Promise.all([
    (async () => {
      try {
        const { data } = await client.rpc("player_own_profile");
        return mapOwnProfile(data);
      } catch {
        return null;
      }
    })(),
    loadPublicPhotos(client, [player.id]).catch((): Record<string, string> => ({})),
  ]);

  const profile = profileResult ?? profileFromPortal(player, portal.entries);
  const photoPath = ownPublicPhotoPath(profile, photos, player.id);

  return (
    <MyGolf
      t={t}
      profile={profile}
      stats={myGolfStats(portal.entries)}
      photoUrl={publicPhotoUrl(photoPath)}
    />
  );
}
