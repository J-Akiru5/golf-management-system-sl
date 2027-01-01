import { getI18n } from "@/lib/i18n/server";

/**
 * My Golf while the profile, photo and portal reads land. It follows the same hero, stat strip
 * and menu shape as the real screen so the page does not jump when the data arrives.
 */
export default async function MyGolfLoading() {
  const { t } = await getI18n();
  return (
    <div
      className="player-page mg"
      aria-busy="true"
      aria-live="polite"
      data-testid="my-golf-skeleton"
    >
      <span className="sr-only">{t("golfer.profile.loading")}</span>
      <div className="skeleton h-[132px] w-full rounded-[20px]" aria-hidden="true" />
      <div className="grid gap-2.5" aria-hidden="true">
        <span className="skeleton h-6 w-32" />
        <div className="mg-stat-grid">
          {[0, 1, 2].map((tile) => (
            <div key={tile} className="skeleton h-[116px] w-full rounded-2xl" />
          ))}
        </div>
      </div>
      <div className="grid gap-2.5" aria-hidden="true">
        <span className="skeleton h-6 w-28" />
        {[0, 1, 2, 3, 4, 5].map((row) => (
          <div key={row} className="skeleton h-16 w-full rounded-2xl" />
        ))}
      </div>
    </div>
  );
}
