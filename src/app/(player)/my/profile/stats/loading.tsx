import { getI18n } from "@/lib/i18n/server";

/** Performance Statistics while the portal read lands; the same `.mg` frame as the real screen. */
export default async function MyGolfStatsLoading() {
  const { t } = await getI18n();
  return (
    <div
      className="player-page mg"
      aria-busy="true"
      aria-live="polite"
      data-testid="my-golf-stats-skeleton"
    >
      <span className="sr-only">{t("golfer.statsPage.loading")}</span>
      <div className="mg-head" aria-hidden="true">
        <span className="skeleton h-11 w-24" />
        <span className="skeleton mt-2 h-3 w-20" />
        <span className="skeleton mt-2 h-9 w-64" />
        <span className="skeleton mt-2 h-3 w-full max-w-[52ch]" />
      </div>
      <div className="grid gap-2.5" aria-hidden="true">
        <span className="skeleton h-6 w-32" />
        <div className="mg-stat-grid mg-stat-grid-2">
          {[0, 1, 2, 3, 4, 5].map((tile) => (
            <div key={tile} className="skeleton h-[116px] w-full rounded-2xl" />
          ))}
        </div>
      </div>
    </div>
  );
}
