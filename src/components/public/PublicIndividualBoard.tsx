"use client";

import Link from "next/link";
import { useI18n } from "@/lib/i18n/context";
import {
  type IndividualBoardRow,
  type LeaderboardStatus,
  rankLabel,
} from "@/lib/player/leaderboard";

function score(value: number | null): string {
  return value === null ? "—" : String(value);
}

function roundLabel(round: { dayNumber: number; playDate: string }): string {
  return new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric" }).format(
    new Date(`${round.playDate}T00:00:00`),
  );
}

/**
 * The public Individual standings tab. It uses the same published player rows and ranking rule as
 * All scores and the TV board, shows only the top ten here, and points at All scores for the whole
 * field. It wears the public leaderboard's own card styling so both tabs read as one board.
 */
export function PublicIndividualBoard({
  rows,
  status,
  rounds,
}: {
  rows: readonly IndividualBoardRow[];
  status: LeaderboardStatus | null;
  rounds: readonly { dayNumber: number; playDate: string }[];
}) {
  const { t } = useI18n();

  return (
    <section className="grid gap-3" aria-labelledby="leaderboard-individual-heading">
      <div className="lb-head">
        <h2 id="leaderboard-individual-heading">{t("golfer.leaderboard.individualTitle")}</h2>
        <p className="lb-intro">{t("golfer.leaderboard.individualIntro")}</p>
        <div className="lb-status">
          {status === "provisional" && (
            <span className="pill info">{t("golfer.leaderboard.statusProvisional")}</span>
          )}
          {status === "final" && (
            <span className="pill">{t("golfer.leaderboard.statusFinal")}</span>
          )}
          {rounds.length > 0 && (
            <span className="pill">
              {t("programme.leaderboardRounds", {
                rounds: rounds.map(roundLabel).join(" · "),
              })}
            </span>
          )}
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="pairings-empty" role="status" data-testid="leaderboard-individual-empty">
          <h3>{t("programme.leaderboardEmptyTitle")}</h3>
          <p>{t("programme.leaderboardEmptyBody")}</p>
        </div>
      ) : (
        <ol className="grid gap-3" data-testid="leaderboard-individual-cards">
          {rows.map((row) => (
            <li
              key={row.playerId}
              className="lb-team"
              data-rank={row.rank}
              data-leader={row.rank === 1 ? "true" : undefined}
            >
              <div className="lb-team-head">
                <span className="lb-rank">{rankLabel(row.rank, row.tied)}</span>
                <div className="lb-names">
                  <div className="lb-player">
                    {row.className && <span className="lb-role">{row.className}</span>}
                    <span className="lb-name">{row.name}</span>
                    <span className="lb-figures tnum">
                      {row.rounds === 1
                        ? t("golfer.leaderboard.roundsOne")
                        : t("golfer.leaderboard.roundsMany", { count: row.rounds })}
                    </span>
                  </div>
                </div>
                <span className="lb-points">
                  <b className="tnum">{score(row.netPoints)}</b>
                  <span>{t("programme.leaderboardPts")}</span>
                </span>
              </div>
              <div className="lb-meta">
                <span>
                  {t("programme.leaderboardGrossPts")}{" "}
                  <b className="tnum">{score(row.grossPoints)}</b>
                </span>
                {row.grossStrokes !== null && (
                  <span>
                    {t("golfer.leaderboard.gross")} <b className="tnum">{row.grossStrokes}</b>
                  </span>
                )}
                {row.netStrokes !== null && (
                  <span>
                    {t("golfer.leaderboard.net")} <b className="tnum">{row.netStrokes}</b>
                  </span>
                )}
                <span>
                  {t("programme.leaderboardThru")}{" "}
                  <b className="tnum">
                    {row.holesCounted}/{row.holesTotal || "—"}
                  </b>
                </span>
              </div>
              {row.rank === 1 ? (
                <svg className="lb-crown" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
                  <path d="M8 34 5.5 15l11 9L24 12l7.5 12 11-9L40 34H8Z" />
                  <path d="M10 40h28" />
                  <circle cx="24" cy="8" r="1.8" />
                </svg>
              ) : (
                <svg className="lb-flag" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
                  <path d="M9 44V4" />
                  <path d="M9 6c9-4 9 4 18 0 6-2.6 7-3.2 12-4v14c-5 .8-6 1.4-12 4-9 4-9-4-18 0Z" />
                  <circle cx="23" cy="38" r="1.6" />
                </svg>
              )}
            </li>
          ))}
        </ol>
      )}

      <div className="lb-more no-print">
        <p className="hint m-0">{t("golfer.leaderboard.onlyTopPlayers")}</p>
        <Link
          className="btn ghost"
          href="/results/all"
          data-testid="leaderboard-individual-see-all"
        >
          {t("golfer.leaderboard.allScores")}
        </Link>
      </div>
    </section>
  );
}
