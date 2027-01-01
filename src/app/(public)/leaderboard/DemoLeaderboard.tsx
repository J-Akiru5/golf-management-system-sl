"use client";

import Link from "next/link";
import { LeaderboardTabs } from "@/components/golfer/LeaderboardTabs";
import { LeaderboardShell } from "@/components/public/LeaderboardShell";
import { PublicIndividualBoard } from "@/components/public/PublicIndividualBoard";
import { ResultsHolding } from "@/components/public/ResultsHolding";
import { TeamLeaderboard } from "@/components/public/TeamLeaderboard";
import {
  buildTeamLeaderboard,
  filterTeams,
  rankTeams,
  teamOptions,
  topTeams,
} from "@/lib/data/public-team-leaderboard";
import { sampleTeamLeaderboardData } from "@/lib/demo/public-leaderboard";
import { useDemoReleaseState } from "@/lib/demo/public-release";
import { useI18n } from "@/lib/i18n/context";
import {
  availableLeaderboardTabs,
  buildIndividualStandings,
  individualBoardRows,
  leaderboardStatus,
} from "@/lib/player/leaderboard";
import { blackoutFlags } from "@/lib/public/results-reveal";

const dateLabel = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString("en-PH", { dateStyle: "long" });

/** The sample leaderboard in the no-database preview, including the results blackout. */
export function DemoLeaderboard({ filters }: { filters: { category: string; flight: string } }) {
  const { t } = useI18n();
  const release = useDemoReleaseState("bamboo-tee-2026");
  const data = sampleTeamLeaderboardData();
  const { teams, unpaired } = buildTeamLeaderboard(data);
  const dateText = data.rounds.map((round) => dateLabel(round.playDate)).join(" · ");
  const individualAll = buildIndividualStandings(data);
  const individual = individualBoardRows(individualAll, null, 10);
  const status = leaderboardStatus(data.rounds);
  const tabs = availableLeaderboardTabs({
    individualCount: individualAll.length,
    teamCount: teams.length,
  });
  const panels = {
    individual: <PublicIndividualBoard rows={individual} status={status} rounds={data.rounds} />,
    team: (
      <>
        <TeamLeaderboard
          teams={topTeams(rankTeams(filterTeams(teams, filters)), 10)}
          options={teamOptions(data)}
          filters={filters}
          rounds={data.rounds}
          tieBreak={data.tieBreak}
          unpaired={unpaired}
          eventName={data.eventName}
        />
        <div className="lb-more no-print">
          <p className="hint m-0">{t("programme.leaderboardOnlyTop")}</p>
          <Link className="btn ghost" href="/results/all" data-testid="leaderboard-see-all">
            {t("programme.scoresSeeAll")}
          </Link>
        </div>
      </>
    ),
  } as const;

  return (
    <LeaderboardShell eventName={data.eventName} dateText={dateText}>
      {release.leaderboard === false ? (
        <ResultsHolding
          revealAt={release.revealAt}
          serverNow={null}
          held={blackoutFlags(release)}
        />
      ) : (
        <LeaderboardTabs
          variant="public"
          ariaLabel={t("golfer.leaderboard.tabsLabel")}
          initialTab="team"
          tabs={tabs.map((tab) => ({
            id: tab.id,
            label: t(tab.labelKey),
            testId: tab.testId,
            panel: panels[tab.id],
          }))}
        />
      )}
    </LeaderboardShell>
  );
}
