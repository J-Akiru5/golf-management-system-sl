import type { Metadata } from "next";
import { GolferPlaceholder } from "@/components/golfer/GolferPlaceholder";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("golfer.tab.leaderboard") };
}

/** Placeholder for T1.3 (Leaderboard golfer view). The existing live board stays open at /my/board. */
export default async function PlayerLeaderboardPage() {
  const { t } = await getI18n();
  return (
    <GolferPlaceholder
      eyebrow={t("golfer.tab.leaderboard")}
      title={t("golfer.placeholder.leaderboardTitle")}
      body={t("golfer.placeholder.leaderboardBody")}
      links={[
        { href: "/my/board", label: t("player.app.openBoard"), primary: true },
        { href: "/leaderboard", label: t("golfer.tab.leaderboard") },
      ]}
    />
  );
}
