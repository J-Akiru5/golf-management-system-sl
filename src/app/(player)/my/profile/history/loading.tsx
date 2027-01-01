import { getI18n } from "@/lib/i18n/server";

/** Tournament History while the portal read lands; the same `.mg` frame as the real screen. */
export default async function MyGolfHistoryLoading() {
  const { t } = await getI18n();
  return (
    <div
      className="player-page mg"
      aria-busy="true"
      aria-live="polite"
      data-testid="my-golf-history-skeleton"
    >
      <span className="sr-only">{t("golfer.history.loading")}</span>
      <div className="mg-head" aria-hidden="true">
        <span className="skeleton h-11 w-24" />
        <span className="skeleton mt-2 h-3 w-20" />
        <span className="skeleton mt-2 h-9 w-52" />
        <span className="skeleton mt-2 h-3 w-full max-w-[52ch]" />
      </div>
      {[0, 1, 2].map((item) => (
        <div key={item} className="skeleton h-[148px] w-full rounded-2xl" aria-hidden="true" />
      ))}
    </div>
  );
}
