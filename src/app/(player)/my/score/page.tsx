import type { Metadata } from "next";
import { GolferPlaceholder } from "@/components/golfer/GolferPlaceholder";
import { PersonalScorecard } from "@/components/golfer/PersonalScorecard";
import { loadPublicPlayerProfile } from "@/lib/data/public-profile";
import { loadPublishedRounds } from "@/lib/data/public-results";
import { readPublicPairings } from "@/lib/data/supabase/public-cache";
import { getI18n } from "@/lib/i18n/server";
import { activeRoundFor } from "@/lib/player/active-round";
import { manilaToday } from "@/lib/player/dashboard";
import {
  demoPartnerCard,
  demoPartnerName,
  demoPortalState,
  demoScorecard,
} from "@/lib/player/demo";
import { loadPortal, portalErrorMessage } from "@/lib/player/portal";
import {
  groupPartnersFor,
  holeDefinitionsForActiveRound,
  loadActiveRound,
  loadOwnScorecards,
  publishedCardForActiveRound,
  resolveActiveRoundId,
  verifiedHoleDefinitions,
} from "@/lib/player/scorecard-intake";
import { signedInClient } from "@/lib/player/session";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("golfer.scorecard.heading") };
}

export const dynamic = "force-dynamic";

/**
 * The personal scorecard for today's active round.
 *
 * The screen is a personal working card, never an official result. It reads the same portal data
 * the player shell already uses, plus the player's own submissions. Hole data (par and stroke
 * index) appears only when the portal carries verified hole definitions for this round; otherwise
 * it is omitted. Submission and offline queueing happen in the client component.
 */
export default async function PlayerScorePage() {
  const { t } = await getI18n();

  if (!isSupabaseConfigured()) {
    const today = manilaToday();
    const state = demoPortalState();
    const active = activeRoundFor(state.entries, today);
    if (!active) {
      return (
        <GolferPlaceholder
          eyebrow={t("golfer.scorecard.eyebrow")}
          title={t("golfer.scorecard.noRoundTitle")}
          body={t("golfer.scorecard.noRoundBody")}
          links={[
            { href: "/my", label: t("golfer.scorecard.noRoundHome"), primary: true },
            { href: "/my/card", label: t("golfer.scorecard.noRoundCard") },
          ]}
        />
      );
    }
    const sampleCard = demoScorecard(today);
    const holeDefinitions = verifiedHoleDefinitions(sampleCard);
    return (
      <div className="player-column grid gap-4">
        <PersonalScorecard
          demo
          userId="demo-player"
          tournamentId={active.entry.tournamentId}
          eventName={active.entry.eventName}
          roundId={sampleCard.roundId}
          dayNumber={active.dayNumber}
          playDate={active.date}
          flight={active.entry.flight}
          playingHandicap={active.entry.playingHandicap}
          holeDefinitions={holeDefinitions}
          holeCount={holeDefinitions?.length ?? 18}
          partners={[
            {
              id: "demo-partner",
              name: demoPartnerName,
              card: demoPartnerCard(today),
            },
          ]}
          initialSubmissions={[]}
          initialStatus="ok"
        />
      </div>
    );
  }

  const client = await signedInClient("/my/score");
  const { data: auth } = await client.auth.getUser();

  let portal: Awaited<ReturnType<typeof loadPortal>>;
  try {
    portal = await loadPortal(client);
  } catch (error) {
    return (
      <div className="player-page player-column grid gap-4">
        <h1 className="font-serif text-[28px] leading-8 font-semibold">
          {t("golfer.scorecard.heading")}
        </h1>
        <p className="notice bad" role="alert">
          {portalErrorMessage(error, t)}
        </p>
      </div>
    );
  }

  if (!portal.linked || !portal.player) {
    return (
      <GolferPlaceholder
        eyebrow={t("golfer.scorecard.eyebrow")}
        title={t("golfer.scorecard.notLinkedTitle")}
        body={t("golfer.scorecard.notLinkedBody")}
        links={[{ href: "/my", label: t("golfer.scorecard.notLinkedAction"), primary: true }]}
      />
    );
  }

  const today = manilaToday();
  const active = activeRoundFor(portal.entries, today);
  if (!active) {
    return (
      <GolferPlaceholder
        eyebrow={t("golfer.scorecard.eyebrow")}
        title={t("golfer.scorecard.noRoundTitle")}
        body={t("golfer.scorecard.noRoundBody")}
        links={[
          { href: "/my", label: t("golfer.scorecard.noRoundHome"), primary: true },
          { href: "/my/card", label: t("golfer.scorecard.noRoundCard") },
        ]}
      />
    );
  }

  const ownResult = await loadOwnScorecards(client);
  const ownScorecards = ownResult.ok ? ownResult.scorecards : [];
  const initialStatus: "ok" | "not_installed" | "error" = ownResult.ok
    ? "ok"
    : ownResult.reason === "not_installed"
      ? "not_installed"
      : "error";

  let publishedRounds: Awaited<ReturnType<typeof loadPublishedRounds>> = [];
  try {
    publishedRounds = await loadPublishedRounds(client);
  } catch {
    publishedRounds = [];
  }
  // Existing player-readable sources win. Only a first-time player with no readable round id
  // falls back to the narrow own-active-round RPC for this event and playing day.
  const roundId = await resolveActiveRoundId(active, ownScorecards, publishedRounds, (input) =>
    loadActiveRound(client, input),
  );
  const holeDefinitions = holeDefinitionsForActiveRound(active, roundId);

  // Flight partners and their published cards are optional public reads. A failure costs the
  // partner scores and nothing else: no private data is fetched and no card is invented.
  const pairings = await readPublicPairings(active.entry.tournamentId).catch(() => null);
  const partners = pairings?.published
    ? groupPartnersFor(pairings.published.groups, {
        name: portal.player.name,
        time: active.start.time,
        hole: active.start.hole,
        dayNumber: active.dayNumber,
      })
    : [];
  const partnerScores = await Promise.all(
    partners.slice(0, 3).map(async (partner) => {
      if (!partner.id) return { ...partner, card: null };
      try {
        const profile = await loadPublicPlayerProfile(
          client,
          partner.id,
          active.entry.tournamentId,
        );
        const card = profile
          ? publishedCardForActiveRound(profile.cards, {
              roundId,
              dayNumber: active.dayNumber,
              date: active.date,
            })
          : null;
        return { ...partner, card };
      } catch {
        return { ...partner, card: null };
      }
    }),
  );

  const userId = auth.user?.id ?? portal.player.id;

  return (
    <div className="player-column grid gap-4">
      <PersonalScorecard
        userId={userId}
        tournamentId={active.entry.tournamentId}
        eventName={active.entry.eventName}
        roundId={roundId}
        dayNumber={active.dayNumber}
        playDate={active.date}
        flight={active.entry.flight}
        playingHandicap={active.entry.playingHandicap}
        holeDefinitions={holeDefinitions}
        holeCount={holeDefinitions?.length ?? 18}
        partners={partnerScores}
        initialSubmissions={ownScorecards}
        initialStatus={initialStatus}
      />
    </div>
  );
}
