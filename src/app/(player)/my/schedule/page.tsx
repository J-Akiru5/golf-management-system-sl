import type { Metadata } from "next";
import { GolferPlaceholder } from "@/components/golfer/GolferPlaceholder";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("golfer.tab.schedule") };
}

/** Placeholder for T1.2 (Schedule & Flights). Links only to screens that already work. */
export default async function PlayerSchedulePage() {
  const { t } = await getI18n();
  return (
    <GolferPlaceholder
      eyebrow={t("golfer.tab.schedule")}
      title={t("golfer.placeholder.scheduleTitle")}
      body={t("golfer.placeholder.scheduleBody")}
      links={[
        { href: "/pairings", label: t("player.app.openPairings"), primary: true },
        { href: "/my/card", label: t("player.app.openCard") },
      ]}
    />
  );
}
