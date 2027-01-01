import { BarChart3, ChevronLeft } from "lucide-react";
import Link from "next/link";
import type { Translate } from "@/lib/i18n/t";
import type { MyGolfPerformance as MyGolfPerformanceStats } from "@/lib/player/my-golf";
import { StatTile } from "./MyGolfStatTile";

/**
 * Performance Statistics: only figures the published portal cards can honestly support.
 *
 * A card with a pick-up or missing holes is counted as a published round but never in best gross,
 * average gross or scoring vs par. Scoring vs par also needs the hole pars on the card; when those
 * are absent the tile says so instead of guessing a par. With no published card at all the screen
 * shows the honest "not enough published rounds yet" state.
 */
function formatAverage(value: number | null): string {
  return value === null ? "—" : String(value);
}

/** "E" for level par, "+3.5" over par, "-1.5" under par. */
function formatScoringVsPar(value: number | null): string {
  if (value === null) return "—";
  if (value === 0) return "E";
  return value > 0 ? `+${value}` : `-${Math.abs(value)}`;
}

function countNote(
  t: Translate,
  oneKey: "golfer.statsPage.averageGrossNoteOne" | "golfer.statsPage.scoringVsParNoteOne",
  manyKey: "golfer.statsPage.averageGrossNoteMany" | "golfer.statsPage.scoringVsParNoteMany",
  count: number,
): string {
  return t(count === 1 ? oneKey : manyKey, { count });
}

export function MyGolfPerformance({
  t,
  stats,
  demo = false,
}: {
  t: Translate;
  stats: MyGolfPerformanceStats;
  demo?: boolean;
}) {
  const hasRounds = stats.hasPublishedCards;
  const partialNote =
    stats.publishedRounds > stats.completeRounds
      ? t("golfer.statsPage.publishedRoundsPartial")
      : null;
  const averageNote =
    stats.averageGross === null
      ? t("golfer.statsPage.averageGrossEmpty")
      : countNote(
          t,
          "golfer.statsPage.averageGrossNoteOne",
          "golfer.statsPage.averageGrossNoteMany",
          stats.completeRounds,
        );
  const scoringNote =
    stats.scoringVsPar === null
      ? stats.completeRounds === 0
        ? t("golfer.statsPage.scoringVsParEmpty")
        : t("golfer.statsPage.scoringVsParParUnknown")
      : countNote(
          t,
          "golfer.statsPage.scoringVsParNoteOne",
          "golfer.statsPage.scoringVsParNoteMany",
          stats.parKnownRounds,
        );

  return (
    <div className="player-page mg" data-testid="my-golf-performance">
      <header className="mg-head">
        <Link href="/my/profile" className="pf-back">
          <ChevronLeft className="size-4" aria-hidden="true" />
          {t("golfer.statsPage.back")}
        </Link>
        <p className="overline">{t("golfer.profile.eyebrow")}</p>
        <h1 className="mg-page-title">{t("golfer.statsPage.title")}</h1>
        <p className="mg-page-sub">{t("golfer.statsPage.subtitle")}</p>
      </header>

      {demo && (
        <p className="notice" role="status">
          {t("golfer.profile.demoNotice")}
        </p>
      )}

      {!hasRounds ? (
        <section
          className="mg-empty"
          aria-labelledby="my-golf-performance-empty-h"
          data-testid="my-golf-performance-empty"
        >
          <BarChart3 className="mg-empty-icon" aria-hidden="true" />
          <h2 id="my-golf-performance-empty-h" className="mg-empty-title">
            {t("golfer.statsPage.emptyTitle")}
          </h2>
          <p className="mg-empty-body">{t("golfer.statsPage.emptyBody")}</p>
        </section>
      ) : (
        <section className="mg-stats" aria-labelledby="my-golf-performance-stats-h">
          <h2 id="my-golf-performance-stats-h" className="mg-section-title">
            {t("golfer.statsPage.statsLabel")}
          </h2>
          <dl className="mg-stat-grid mg-stat-grid-2">
            <StatTile
              term={t("golfer.profile.statTournaments")}
              value={String(stats.eventsPlayed)}
              note={null}
              muted={false}
            />
            <StatTile
              term={t("golfer.statsPage.publishedRounds")}
              value={String(stats.publishedRounds)}
              note={partialNote}
              muted={false}
            />
            <StatTile
              term={t("golfer.statsPage.completeRounds")}
              value={String(stats.completeRounds)}
              note={stats.completeRounds === 0 ? t("golfer.statsPage.completeRoundsEmpty") : null}
            />
            <StatTile
              term={t("golfer.profile.statBestGross")}
              value={stats.bestGross === null ? "—" : String(stats.bestGross)}
              note={stats.bestGross === null ? t("golfer.profile.statBestGrossEmpty") : null}
            />
            <StatTile
              term={t("golfer.statsPage.averageGross")}
              value={formatAverage(stats.averageGross)}
              note={averageNote}
              muted={stats.averageGross === null}
            />
            <StatTile
              term={t("golfer.statsPage.scoringVsPar")}
              value={formatScoringVsPar(stats.scoringVsPar)}
              note={scoringNote}
              muted={stats.scoringVsPar === null}
            />
          </dl>
          <p className="mg-stats-source">{t("golfer.profile.statSource")}</p>
          <p className="mg-stats-source">{t("golfer.statsPage.definitionNote")}</p>
        </section>
      )}
    </div>
  );
}
