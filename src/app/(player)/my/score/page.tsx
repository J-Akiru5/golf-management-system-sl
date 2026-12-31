import type { Metadata } from "next";
import { GolferPlaceholder } from "@/components/golfer/GolferPlaceholder";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("golfer.tab.score") };
}

/** Placeholder for personal score entry (T2.1); the Score tab points here only during a round. */
export default async function PlayerScorePage() {
  const { t } = await getI18n();
  return (
    <GolferPlaceholder
      eyebrow={t("golfer.tab.score")}
      title={t("golfer.placeholder.scoreTitle")}
      body={t("golfer.placeholder.scoreBody")}
      links={[{ href: "/my/card", label: t("player.app.openCard"), primary: true }]}
    />
  );
}
