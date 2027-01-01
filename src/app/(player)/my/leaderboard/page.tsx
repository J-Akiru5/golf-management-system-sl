import type { Metadata } from "next";
import Link from "next/link";
import { GolferLeaderboard, LeaderboardHead } from "@/components/golfer/GolferLeaderboard";
import { PlayerOfflineNotice } from "@/components/player/OfflinePortal";
import { ResultsHolding } from "@/components/public/ResultsHolding";
import {
  applyLiveClasses,
  liveClassesFromProgramme,
  type PublicTeamLeaderboardData,
} from "@/lib/data/public-team-leaderboard";
import {
  readPublicProgramme,
  readPublicReleaseState,
  readPublicRevealState,
  readPublicTeamLeaderboard,
} from "@/lib/data/supabase/public-cache";
import { sampleTeamLeaderboardData } from "@/lib/demo/public-leaderboard";
import { getI18n } from "@/lib/i18n/server";
import type { Translate } from "@/lib/i18n/t";
import { manilaToday, nextUp } from "@/lib/player/dashboard";
import { demoPortalState } from "@/lib/player/demo";
import { SAMPLE_PLAYER } from "@/lib/player/demo-identity";
import { buildGolferLeaderboardView, leaderboardGate } from "@/lib/player/leaderboard";
import { loadPortal, type PortalState, portalErrorMessage } from "@/lib/player/portal";
import { signedInClient } from "@/lib/player/session";
import { blackoutFlags } from "@/lib/public/results-reveal";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("golfer.leaderboard.overline") };
}

export const dynamic = "force-dynamic";

/** The honest empty/blocked state: a heading, one sentence and the way back to Home. */
function LeaderboardNotice({
  t,
  title,
  body,
  retry = false,
  testId = "leaderboard-empty-state",
}: {
  t: Translate;
  title: string;
  body: string;
  retry?: boolean;
  testId?: string;
}) {
  return (
    <section className="card gl-empty" role="status" data-testid={testId}>
      <h2 className="gl-empty-title">{title}</h2>
      <p className="hint m-0">{body}</p>
      <div className="flex flex-wrap gap-2">
        {retry && (
          <a href="/my/leaderboard" className="btn ghost min-h-11 no-underline">
            {t("golfer.leaderboard.retry")}
          </a>
        )}
        <Link href="/my" className="btn ghost min-h-11 no-underline">
          {t("golfer.leaderboard.backHome")}
        </Link>
      </div>
    </section>
  );
}

function NoticeScreen({
  t,
  eventName,
  title,
  body,
  retry = false,
  testId = "leaderboard-empty-state",
}: {
  t: Translate;
  eventName: string | null;
  title: string;
  body: string;
  retry?: boolean;
  testId?: string;
}) {
  return (
    <div className="player-page player-column gl">
      <PlayerOfflineNotice path="/my/leaderboard" />
      <LeaderboardHead eventName={eventName} status={null} />
      <LeaderboardNotice t={t} title={title} body={body} retry={retry} testId={testId} />
    </div>
  );
}

/**
 * The signed-in Leaderboard: published individual and pair standings plus the player's own
 * performance. The reads are the same frozen publication functions the public leaderboard uses:
 * players see only published snapshots, never the live desk board, and a held leaderboard shows the
 * holding screen with no standings at all.
 */
export default async function PlayerLeaderboardPage() {
  const { t } = await getI18n();

  if (!isSupabaseConfigured()) {
    const data = sampleTeamLeaderboardData();
    const state = demoPortalState();
    const cards = state.entries[0]?.scorecards ?? [];
    const you = { id: SAMPLE_PLAYER.id, name: SAMPLE_PLAYER.name };
    const view = buildGolferLeaderboardView({ data, you, cards });
    return (
      <div className="player-page player-column gl">
        <PlayerOfflineNotice path="/my/leaderboard" />
        <GolferLeaderboard view={view} you={you} demo />
      </div>
    );
  }

  const today = manilaToday();
  const client = await signedInClient("/my/leaderboard");

  let state: PortalState;
  try {
    state = await loadPortal(client);
  } catch (error) {
    return (
      <div className="player-page player-column gl">
        <PlayerOfflineNotice path="/my/leaderboard" />
        <LeaderboardHead eventName={null} status={null} />
        <p className="notice bad" role="alert">
          {portalErrorMessage(error, t)}
        </p>
        <a href="/my/leaderboard" className="btn ghost min-h-11 justify-self-start no-underline">
          {t("golfer.leaderboard.retry")}
        </a>
      </div>
    );
  }

  const rawEntry = nextUp(state.entries, today)?.entry ?? state.entries[0] ?? null;
  const tournamentId = rawEntry?.tournamentId ?? null;
  const entryEventName = rawEntry?.eventName ?? null;

  // Release state and programme are read first and on their own. While the desk holds the
  // leaderboard this page must not ask for standings or show a score.
  const [releaseResult, programmeResult] = await Promise.allSettled([
    readPublicReleaseState(tournamentId),
    readPublicProgramme(tournamentId),
  ]);
  const release = releaseResult.status === "fulfilled" ? releaseResult.value : null;
  const programme = programmeResult.status === "fulfilled" ? programmeResult.value : null;
  const hasEvent = programme !== null || rawEntry !== null;

  if (release?.leaderboard === false && hasEvent) {
    const reveal = await readPublicRevealState(tournamentId).catch(() => null);
    return (
      <div className="player-page player-column gl">
        <PlayerOfflineNotice path="/my/leaderboard" />
        <LeaderboardHead eventName={entryEventName} status={null} />
        <ResultsHolding
          revealAt={reveal?.revealAt ?? null}
          serverNow={new Date().toISOString()}
          held={blackoutFlags(release)}
        />
      </div>
    );
  }

  let data: PublicTeamLeaderboardData | null = null;
  let readFailed = false;
  try {
    data = await readPublicTeamLeaderboard(tournamentId);
  } catch {
    readFailed = true;
  }

  if (readFailed) {
    return (
      <NoticeScreen
        t={t}
        eventName={entryEventName}
        title={t("golfer.leaderboard.unavailableTitle")}
        body={t("golfer.leaderboard.loadFailed")}
        retry
        testId="leaderboard-unavailable"
      />
    );
  }

  const gate = leaderboardGate({ release, hasEvent, data });

  if (gate === "held") {
    // A held surface with no readable reveal state still shows the holding screen, never scores.
    const reveal = await readPublicRevealState(tournamentId).catch(() => null);
    return (
      <div className="player-page player-column gl">
        <PlayerOfflineNotice path="/my/leaderboard" />
        <LeaderboardHead eventName={entryEventName} status={null} />
        <ResultsHolding
          revealAt={reveal?.revealAt ?? null}
          serverNow={new Date().toISOString()}
          held={blackoutFlags(release)}
        />
      </div>
    );
  }

  if (gate === "unpublished") {
    return (
      <NoticeScreen
        t={t}
        eventName={null}
        title={t("golfer.leaderboard.emptyUnpublishedTitle")}
        body={t("golfer.leaderboard.emptyUnpublishedBody")}
      />
    );
  }

  if (gate === "unavailable") {
    return (
      <NoticeScreen
        t={t}
        eventName={entryEventName}
        title={t("golfer.leaderboard.unavailableTitle")}
        body={t("golfer.leaderboard.unavailableBody")}
        retry
        testId="leaderboard-unavailable"
      />
    );
  }

  if (gate === "empty") {
    return (
      <NoticeScreen
        t={t}
        eventName={data?.eventName ?? entryEventName}
        title={t("golfer.leaderboard.emptyNoRoundsTitle")}
        body={t("golfer.leaderboard.emptyNoRoundsBody")}
        testId="leaderboard-no-rounds"
      />
    );
  }

  if (gate === "no-cards" || !data) {
    return (
      <NoticeScreen
        t={t}
        eventName={data?.eventName ?? entryEventName}
        title={t("golfer.leaderboard.emptyNoCardsTitle")}
        body={t("golfer.leaderboard.emptyNoCardsBody")}
        testId="leaderboard-no-cards"
      />
    );
  }

  const classified = applyLiveClasses(data, liveClassesFromProgramme(programme));
  const you = state.player ? { id: state.player.id, name: state.player.name } : null;
  // Only the selected entry's own published scorecards feed the hole-stat strip.
  const cards = rawEntry?.scorecards ?? [];
  const view = buildGolferLeaderboardView({ data: classified, you, cards });

  return (
    <div className="player-page player-column gl">
      <PlayerOfflineNotice path="/my/leaderboard" />
      <GolferLeaderboard view={view} you={you} />
    </div>
  );
}
