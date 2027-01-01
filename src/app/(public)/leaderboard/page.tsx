import type { Metadata } from "next";
import Link from "next/link";
import { LeaderboardTabs } from "@/components/golfer/LeaderboardTabs";
import { ResultTable } from "@/components/public/LeaderboardResults";
import { LeaderboardShell } from "@/components/public/LeaderboardShell";
import { PublicIndividualBoard } from "@/components/public/PublicIndividualBoard";
import { PublicLive } from "@/components/public/PublicLive";
import { ResultsHolding } from "@/components/public/ResultsHolding";
import { RevealPoller } from "@/components/public/RevealPoller";
import { TeamLeaderboard } from "@/components/public/TeamLeaderboard";
import { JsonLd } from "@/components/seo/JsonLd";
import {
  loadPublicPhotos,
  loadPublishedRounds,
  loadRoundResults,
  type PublicResultRow,
} from "@/lib/data/public-results";
import {
  applyLiveClasses,
  buildTeamLeaderboard,
  filterTeams,
  liveClassesFromProgramme,
  rankTeams,
  teamOptions,
  topTeams,
} from "@/lib/data/public-team-leaderboard";
import {
  readPublicAdvisory,
  readPublicLiveSignature,
  readPublicProgramme,
  readPublicReleaseState,
  readPublicRevealState,
  readPublicTeamCards,
  readPublicTeamLeaderboard,
} from "@/lib/data/supabase/public-cache";
import { getI18n } from "@/lib/i18n/server";
import {
  availableLeaderboardTabs,
  buildIndividualStandings,
  individualBoardRows,
  leaderboardStatus,
} from "@/lib/player/leaderboard";
import { advisoryForToday, type PublicAdvisory } from "@/lib/public/advisory";
import { POLL_MS } from "@/lib/public/pairings-live";
import { blackoutFlags, revealSignature } from "@/lib/public/results-reveal";
import { openGraphFor, SITE_NAME, twitterFor, webPageSchema } from "@/lib/seo";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createSupabasePublicClient } from "@/lib/supabase/public";
import { DemoLeaderboard } from "./DemoLeaderboard";

const LEADERBOARD_DESCRIPTION =
  "The published gross and net results of the tournament, day by day, with the cumulative team leaderboard. No account needed.";

export const metadata: Metadata = {
  title: "Leaderboard",
  description: LEADERBOARD_DESCRIPTION,
  alternates: { canonical: "/leaderboard" },
  openGraph: openGraphFor({
    title: `Leaderboard | ${SITE_NAME}`,
    description: LEADERBOARD_DESCRIPTION,
    path: "/leaderboard",
  }),
  twitter: twitterFor({
    title: `Leaderboard | ${SITE_NAME}`,
    description: LEADERBOARD_DESCRIPTION,
  }),
};
export const dynamic = "force-dynamic";

const dateLabel = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString("en-PH", { dateStyle: "long" });

/**
 * The public cumulative team leaderboard.
 *
 * It reads the frozen publication snapshots through `public_team_leaderboard()` and adds the two
 * partners together here. A database that has not applied the new function yet falls back to the
 * per-round gross and net tables, with a notice, so the page never breaks on an older project.
 *
 * The live signature is read once for the whole page and handed to `PublicLive`, which polls it
 * while the tab is visible: a round the desk publishes reloads this page on an open phone, and a
 * held or released leaderboard does the same through the release keys in the same string.
 */
export default async function LeaderboardPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string | string[]; flight?: string | string[] }>;
}) {
  const live = isSupabaseConfigured() ? await readPublicLiveSignature() : "";
  return (
    <>
      <PublicLive signature={live} />
      <JsonLd
        data={webPageSchema({
          path: "/leaderboard",
          name: "Leaderboard",
          description: LEADERBOARD_DESCRIPTION,
          type: "CollectionPage",
        })}
      />
      <LeaderboardView searchParams={searchParams} />
    </>
  );
}

/** The board itself. Split out so the structured data sits above every one of its many states. */
async function LeaderboardView({
  searchParams,
}: {
  searchParams: Promise<{ category?: string | string[]; flight?: string | string[] }>;
}) {
  const params = await searchParams;
  const filters = {
    category: typeof params.category === "string" ? params.category : "",
    flight: typeof params.flight === "string" ? params.flight : "",
  };
  const { t } = await getI18n();

  if (!isSupabaseConfigured()) {
    return <DemoLeaderboard filters={filters} />;
  }

  // The release state and the event's presence are read first and on their own. While the desk is
  // holding the results, this page must not fetch a score at all, not even one the database would
  // answer with nothing: the holding screen shows no numbers because none were asked for.
  const [releaseResult, programmeResult, advisoryResult] = await Promise.allSettled([
    readPublicReleaseState(),
    readPublicProgramme(),
    readPublicAdvisory(),
  ]);
  const release = releaseResult.status === "fulfilled" ? releaseResult.value : null;
  const programme = programmeResult.status === "fulfilled" ? programmeResult.value : null;
  const advisory = advisoryForToday(
    advisoryResult.status === "fulfilled" ? advisoryResult.value : null,
  );

  if (release?.leaderboard === false && programme) {
    const reveal = await readPublicRevealState().catch(() => null);
    const revealAt = reveal?.revealAt ?? null;
    return (
      <LeaderboardShell advisory={advisory}>
        <ResultsHolding
          revealAt={revealAt}
          serverNow={new Date().toISOString()}
          held={blackoutFlags(release)}
        />
      </LeaderboardShell>
    );
  }

  let data: Awaited<ReturnType<typeof readPublicTeamLeaderboard>> = null;
  let failure = "";
  try {
    data = await readPublicTeamLeaderboard();
  } catch (error) {
    failure = error instanceof Error ? error.message : "Could not load the leaderboard.";
  }

  if (!data && !failure) {
    if (!programme) {
      return (
        <LeaderboardShell advisory={advisory}>
          <section className="pairings-empty" role="status" data-testid="leaderboard-unpublished">
            <h2>{t("pairings.notOutTitle")}</h2>
            <p>{t("pairings.notOutBody")}</p>
          </section>
        </LeaderboardShell>
      );
    }
    // The function is missing, so this database predates the team leaderboard. Keep the published
    // per-round tables readable and say why the team view is not there yet.
    return (
      <RoundLeaderboardFallback
        notice={t("programme.leaderboardNotDeployed")}
        advisory={advisory}
      />
    );
  }

  if (failure || !data) {
    return (
      <LeaderboardShell advisory={advisory}>
        <div className="notice" role="alert">
          {failure || t("programme.leaderboardFailed")}
        </div>
      </LeaderboardShell>
    );
  }

  if (data.rows.length === 0 && data.rounds.length > 0) {
    // Old publications carry totals but not the cards the team table needs. Keep the per-round
    // tables readable instead of claiming there are no results.
    return (
      <RoundLeaderboardFallback notice={t("programme.leaderboardNoCards")} advisory={advisory} />
    );
  }

  const classified = applyLiveClasses(data, liveClassesFromProgramme(programme));
  const { teams, unpaired } = buildTeamLeaderboard(classified);
  const shown = topTeams(rankTeams(filterTeams(teams, filters)), 10);
  // Both partners' frozen cards for the teams on screen, so a row can open them without a trip back.
  const cards = await readPublicTeamCards(
    shown.flatMap((team) => team.playerIds),
    data.tournamentId,
  );
  const individualAll = buildIndividualStandings(classified);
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
          teams={shown}
          cards={cards}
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
    <LeaderboardShell
      eventName={data.eventName}
      dateText={data.rounds.map((round) => dateLabel(round.playDate)).join(" · ")}
      advisory={advisory}
    >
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
    </LeaderboardShell>
  );
}

/**
 * The per-round gross and net tables that shipped before the cumulative team view. It reads the
 * same published snapshots and disappears once the database has the new function.
 */
async function RoundLeaderboardFallback({
  notice,
  advisory,
}: {
  notice: string;
  advisory: PublicAdvisory | null;
}) {
  const client = createSupabasePublicClient();
  let rounds: Awaited<ReturnType<typeof loadPublishedRounds>> = [];
  let board: Awaited<ReturnType<typeof loadRoundResults>> = null;
  let failure = "";
  try {
    rounds = await loadPublishedRounds(client);
    const selected = rounds[0] ?? null;
    if (selected) {
      board = await loadRoundResults(client, selected);
      if (board) {
        const ids = [...board.gross, ...board.net]
          .map((row) => row.playerId)
          .filter((id): id is string => Boolean(id));
        const photos = await loadPublicPhotos(client, ids);
        const attach = (rows: PublicResultRow[]) =>
          rows.map((row) => ({
            ...row,
            photoPath: row.playerId ? (photos[row.playerId] ?? null) : null,
          }));
        board = { ...board, gross: attach(board.gross), net: attach(board.net) };
      }
    }
  } catch (error) {
    failure = error instanceof Error ? error.message : "Could not load the leaderboard.";
  }

  return (
    <LeaderboardShell
      eventName={board?.round.eventName ?? null}
      dateText={board ? dateLabel(board.round.playDate) : undefined}
      advisory={advisory}
    >
      <div className="notice" role="status">
        {notice}
      </div>
      {failure ? (
        <div className="notice" role="alert">
          {failure}
        </div>
      ) : rounds.length === 0 ? (
        <section className="pairings-empty" role="status">
          <h2>No results are published yet</h2>
          <p>The organizer publishes a round after the scores have been checked.</p>
        </section>
      ) : (
        <div className="grid gap-4">
          <p className="hint m-0">
            Showing the latest published round. The cumulative team view appears after the database
            update is applied.
          </p>
          {board && (
            <div className="grid gap-4">
              <ResultTable title="Gross leaderboard" rows={board.gross} />
              <ResultTable title="Net leaderboard" rows={board.net} />
            </div>
          )}
        </div>
      )}
    </LeaderboardShell>
  );
}
