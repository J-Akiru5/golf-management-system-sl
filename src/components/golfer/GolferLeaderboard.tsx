"use client";

import Link from "next/link";
import { Fragment } from "react";
import { useI18n } from "@/lib/i18n/context";
import {
  type GolferLeaderboardView,
  type IndividualBoardRow,
  type LeaderboardStatus,
  rankLabel,
  type TeamBoardRow,
} from "@/lib/player/leaderboard";
import { cn } from "@/lib/ui/cn";
import { LeaderboardTabs } from "./LeaderboardTabs";

function score(value: number | null): string {
  return value === null ? "—" : String(value);
}

/** The page heading shared by the released board and its held/empty states. */
export function LeaderboardHead({
  eventName,
  status,
}: {
  eventName: string | null;
  status: LeaderboardStatus | null;
}) {
  const { t } = useI18n();
  return (
    <header className="gl-head">
      <p className="overline">{t("golfer.leaderboard.overline")}</p>
      <div className="gl-head-row">
        <h1 className="gl-event-name">{eventName ?? t("golfer.leaderboard.overline")}</h1>
        {status && (
          <span
            className={cn("gl-status", status === "provisional" && "is-provisional")}
            data-testid="leaderboard-status"
          >
            {status === "provisional"
              ? t("golfer.leaderboard.statusProvisional")
              : t("golfer.leaderboard.statusFinal")}
          </span>
        )}
      </div>
    </header>
  );
}

function PerformanceCard({ view }: { view: GolferLeaderboardView }) {
  const { t } = useI18n();
  const row = view.yourIndividual;

  return (
    <section
      className="gl-performance"
      aria-labelledby="your-performance-h"
      data-testid="your-performance"
    >
      <h2 id="your-performance-h" className="gl-section-title">
        {t("golfer.leaderboard.yourPerformance")}
      </h2>

      {row ? (
        <dl className="gl-figures">
          <div>
            <dt>{t("golfer.leaderboard.rankLabel")}</dt>
            <dd className="gl-figure-value tnum">
              {rankLabel(row.rank, row.tied)}
              <span className="gl-figure-sub"> / {view.fieldSize}</span>
            </dd>
          </div>
          <div>
            <dt>{t("golfer.leaderboard.gross")}</dt>
            <dd className="gl-figure-value tnum">{score(row.grossStrokes)}</dd>
          </div>
          <div>
            <dt>{t("golfer.leaderboard.net")}</dt>
            <dd className="gl-figure-value tnum">{score(row.netStrokes)}</dd>
          </div>
          <div>
            <dt>{t("golfer.leaderboard.stableford")}</dt>
            <dd className="gl-figure-value tnum">{score(row.netPoints)}</dd>
          </div>
        </dl>
      ) : (
        <p className="hint m-0" data-testid="your-score-missing">
          {t("golfer.leaderboard.yourScoreMissing")}
        </p>
      )}

      {view.stats ? (
        <dl className="gl-stats" data-testid="hole-stats">
          <div>
            <dt>{t("golfer.leaderboard.statBirdies")}</dt>
            <dd className="gl-stat-value tnum">{view.stats.birdies}</dd>
          </div>
          <div>
            <dt>{t("golfer.leaderboard.statPars")}</dt>
            <dd className="gl-stat-value tnum">{view.stats.pars}</dd>
          </div>
          <div>
            <dt>{t("golfer.leaderboard.statBogeys")}</dt>
            <dd className="gl-stat-value tnum">{view.stats.bogeys}</dd>
          </div>
          <div>
            <dt>{t("golfer.leaderboard.statDouble")}</dt>
            <dd className="gl-stat-value tnum">{view.stats.doublePlus}</dd>
          </div>
        </dl>
      ) : (
        <p className="hint m-0" data-testid="hole-stats-empty">
          {t("golfer.leaderboard.statsEmpty")}
        </p>
      )}
    </section>
  );
}

function IndividualRow({ row }: { row: IndividualBoardRow }) {
  const { t } = useI18n();
  return (
    <li
      className={cn("gl-row", row.isYou && "is-you")}
      data-you={row.isYou ? "true" : undefined}
      data-testid="golfer-individual-row"
    >
      <span className="gl-rank tnum">{rankLabel(row.rank, row.tied)}</span>
      <span className="gl-row-main">
        <span className="gl-row-name-line">
          <span className="gl-name">{row.name}</span>
          {row.isYou && <span className="gl-you">{t("golfer.leaderboard.you")}</span>}
        </span>
        <span className="gl-meta">
          {row.className && <span>{row.className}</span>}
          <span>
            {row.rounds === 1
              ? t("golfer.leaderboard.roundsOne")
              : t("golfer.leaderboard.roundsMany", { count: row.rounds })}
          </span>
        </span>
      </span>
      <span className="gl-points">
        <b className="tnum">{score(row.netPoints)}</b>
        <span className="gl-points-label">{t("programme.leaderboardPts")}</span>
        <span className="gl-points-sub tnum">
          {t("programme.leaderboardGrossPts")} {score(row.grossPoints)}
        </span>
      </span>
    </li>
  );
}

function TeamRow({ team }: { team: TeamBoardRow }) {
  const { t } = useI18n();
  return (
    <li
      className={cn("gl-row", team.isYou && "is-you")}
      data-you={team.isYou ? "true" : undefined}
      data-rank={team.rank}
      data-testid="golfer-team-row"
    >
      <span className="gl-rank tnum">{rankLabel(team.rank, team.tied)}</span>
      <span className="gl-row-main">
        <span className="gl-row-name-line">
          <span className="gl-name">{team.name}</span>
          {team.isYou && <span className="gl-you">{t("golfer.leaderboard.yourPair")}</span>}
        </span>
        <span className="gl-meta">
          {team.pairNumber !== null && (
            <span>{t("programme.leaderboardPair", { number: team.pairNumber })}</span>
          )}
          {team.className && <span>{team.className}</span>}
          <span>
            {t("programme.leaderboardThru")}{" "}
            <b className="tnum">
              {team.holesCounted}/{team.holesTotal || "—"}
            </b>
          </span>
        </span>
      </span>
      <span className="gl-points">
        <b className="tnum">{score(team.netPoints)}</b>
        <span className="gl-points-label">{t("programme.leaderboardPts")}</span>
        <span className="gl-points-sub tnum">
          {t("programme.leaderboardGrossPts")} {score(team.grossPoints)}
        </span>
      </span>
    </li>
  );
}

function IndividualBoard({ view }: { view: GolferLeaderboardView }) {
  const { t } = useI18n();
  return (
    <section
      className="gl-board"
      aria-label={t("golfer.leaderboard.individualTitle")}
      data-testid="golfer-individual-board"
    >
      <ol className="gl-list">
        {view.individual.map((row) => (
          <Fragment key={row.playerId}>
            {row.separated && <li className="gl-gap" aria-hidden="true" />}
            <IndividualRow row={row} />
          </Fragment>
        ))}
      </ol>
      <p className="hint m-0">{t("golfer.leaderboard.onlyTopIndividual")}</p>
      <Link
        href="/results/all"
        className="btn ghost min-h-11 justify-self-start no-underline"
        data-testid="golfer-leaderboard-all-scores"
      >
        {t("golfer.leaderboard.allScores")}
      </Link>
    </section>
  );
}

function TeamBoard({ view, signedIn }: { view: GolferLeaderboardView; signedIn: boolean }) {
  const { t } = useI18n();
  return (
    <section
      className="gl-board"
      aria-label={t("golfer.leaderboard.tabTeam")}
      data-testid="golfer-team-board"
    >
      <ol className="gl-list">
        {view.teams.map((team) => (
          <Fragment key={team.key}>
            {team.separated && <li className="gl-gap" aria-hidden="true" />}
            <TeamRow team={team} />
          </Fragment>
        ))}
      </ol>
      {signedIn && view.yourTeam === null && (
        <p className="hint m-0" data-testid="your-pair-missing">
          {t("golfer.leaderboard.yourPairMissing")}
        </p>
      )}
      {view.unpaired > 0 && (
        <p className="hint m-0" role="status">
          {view.unpaired === 1
            ? t("programme.leaderboardUnpairedOne")
            : t("programme.leaderboardUnpaired", { count: view.unpaired })}
        </p>
      )}
      <p className="hint m-0">{t("golfer.leaderboard.onlyTopTeam")}</p>
      <p className="hint m-0">
        {view.tieBreakProcedure
          ? t("programme.leaderboardTieBreak", { rule: view.tieBreakProcedure })
          : t("programme.leaderboardTieBreakMissing")}
      </p>
    </section>
  );
}

/**
 * The signed-in golfer Leaderboard: the player's own performance and hole stats, then the published
 * standings under Individual and Team tabs when those rows exist. Nothing here reads the desk's
 * working board or any private field.
 */
export function GolferLeaderboard({
  view,
  you,
  demo = false,
}: {
  view: GolferLeaderboardView;
  you: { id: string; name: string } | null;
  demo?: boolean;
}) {
  const { t } = useI18n();
  const signedIn = you !== null;

  return (
    <>
      <LeaderboardHead eventName={view.eventName} status={view.status} />

      {demo && (
        <p className="notice" role="note" data-testid="leaderboard-demo-notice">
          {t("golfer.leaderboard.demoNotice")}
        </p>
      )}

      {you && <PerformanceCard view={view} />}

      {view.tabs.length > 0 ? (
        <LeaderboardTabs
          ariaLabel={t("golfer.leaderboard.tabsLabel")}
          initialTab="team"
          tabs={view.tabs.map((tab) => ({
            id: tab.id,
            label: t(tab.labelKey),
            testId: tab.testId,
            panel:
              tab.id === "team" ? (
                <TeamBoard view={view} signedIn={signedIn} />
              ) : (
                <IndividualBoard view={view} />
              ),
          }))}
        />
      ) : (
        <section className="card gl-empty" role="status" data-testid="leaderboard-empty-state">
          <h2 className="gl-empty-title">{t("golfer.leaderboard.emptyNoCardsTitle")}</h2>
          <p className="hint m-0">{t("golfer.leaderboard.emptyNoCardsBody")}</p>
        </section>
      )}
    </>
  );
}
