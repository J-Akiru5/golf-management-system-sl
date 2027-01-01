import type { TranslationKey } from "@/lib/i18n/t";
import type { PortalEntry, PortalScorecard } from "./portal";
import type { OwnProfile } from "./profile";
import { entryDates } from "./tee-time";

/**
 * The My Golf profile hub's pure part.
 *
 * The page reads the player's own portal entries and profile, then these helpers decide what the
 * screen may show. Figures come only from published scorecards already present in the portal
 * payload. When a figure has no source the screen keeps its honest empty state: it never invents a
 * number or a podium.
 */

export interface MyGolfStats {
  /** Distinct events where this player has at least one published card. */
  tournamentsPlayed: number;
  /** Lowest published gross total from a complete card with no pick-ups; null when none exists. */
  bestGross: number | null;
  /**
   * No cross-event podium source exists in the app yet. Always null so the screen shows its
   * honest "not tracked yet" state instead of a guessed count.
   */
  podiums: null;
  /** True when at least one published card exists for this player. */
  hasPublishedCards: boolean;
}

/**
 * True when a published card is a complete gross total that can stand as "best gross". A card
 * with a pick-up has no real stroke total, and a partial card has not played every hole.
 */
function hasCompleteGross(card: PortalScorecard): boolean {
  if (card.grossStrokes === null || !Number.isFinite(card.grossStrokes) || card.grossStrokes <= 0) {
    return false;
  }
  if (card.holesTotal <= 0 || card.holesCounted !== card.holesTotal) return false;
  if ((card.pickups ?? 0) > 0) return false;
  return !card.holes.some((hole) => hole.pickedUp === true);
}

/** Rounded to one decimal for display; every average and vs-par figure uses the same rule. */
function roundOne(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * The card's published par total, only when the card carries par for every hole it claims. A card
 * without hole detail cannot support a scoring-vs-par figure.
 */
function cardParTotal(card: PortalScorecard): number | null {
  if (card.holes.length === 0 || card.holes.length !== card.holesTotal) return null;
  const seen = new Set<number>();
  let total = 0;
  for (const hole of card.holes) {
    if (seen.has(hole.hole)) return null;
    seen.add(hole.hole);
    if (!Number.isFinite(hole.par) || hole.par <= 0) return null;
    total += hole.par;
  }
  return total;
}

interface PublishedCardAnalysis {
  eventsPlayed: number;
  publishedRounds: number;
  completeRounds: number;
  bestGross: number | null;
  averageGross: number | null;
  scoringVsPar: number | null;
  parKnownRounds: number;
}

/** One pass over the portal entries, shared by the hub strip, history and performance helpers. */
function analysePublishedCards(entries: readonly PortalEntry[]): PublishedCardAnalysis {
  const events = new Set<string>();
  let publishedRounds = 0;
  let completeRounds = 0;
  let grossSum = 0;
  let bestGross: number | null = null;
  let parKnownRounds = 0;
  let vsParSum = 0;

  entries.forEach((entry, index) => {
    const cards = entry.scorecards ?? [];
    if (cards.length > 0) {
      events.add(entry.tournamentId || `entry-${index}`);
    }
    for (const card of cards) {
      publishedRounds += 1;
      if (!hasCompleteGross(card)) continue;
      const gross = card.grossStrokes as number;
      completeRounds += 1;
      grossSum += gross;
      bestGross = bestGross === null ? gross : Math.min(bestGross, gross);
      const par = cardParTotal(card);
      if (par !== null) {
        parKnownRounds += 1;
        vsParSum += gross - par;
      }
    }
  });

  return {
    eventsPlayed: events.size,
    publishedRounds,
    completeRounds,
    bestGross,
    averageGross: completeRounds > 0 ? roundOne(grossSum / completeRounds) : null,
    scoringVsPar: parKnownRounds > 0 ? roundOne(vsParSum / parKnownRounds) : null,
    parKnownRounds,
  };
}

export function myGolfStats(entries: readonly PortalEntry[]): MyGolfStats {
  const analysis = analysePublishedCards(entries);
  return {
    tournamentsPlayed: analysis.eventsPlayed,
    bestGross: analysis.bestGross,
    // Podiums need a cross-event history source the app does not have yet. Leave it null.
    podiums: null,
    hasPublishedCards: analysis.publishedRounds > 0,
  };
}

export interface MyGolfPerformance {
  /** Distinct events where this player has at least one published card. */
  eventsPlayed: number;
  /** Every published card on the player's portal entries, including partial and pick-up cards. */
  publishedRounds: number;
  /** Published cards with a complete gross total and no pick-ups. */
  completeRounds: number;
  /** Lowest complete gross; null when none exists. */
  bestGross: number | null;
  /** Mean gross over complete cards, rounded to one decimal; null when none exists. */
  averageGross: number | null;
  /**
   * Mean strokes vs par per round, over complete cards that carry the par of every hole; null when
   * no published card supports it.
   */
  scoringVsPar: number | null;
  /** Complete cards whose hole pars were present, the sample behind `scoringVsPar`. */
  parKnownRounds: number;
  /** True when at least one published card exists for this player. */
  hasPublishedCards: boolean;
}

/** Performance Statistics: only figures the published portal cards can honestly support. */
export function myGolfPerformance(entries: readonly PortalEntry[]): MyGolfPerformance {
  const analysis = analysePublishedCards(entries);
  return {
    ...analysis,
    hasPublishedCards: analysis.publishedRounds > 0,
  };
}

export interface MyGolfHistoryCard {
  roundId: string;
  dayNumber: number;
  playDate: string | null;
  /** Complete, pick-up-free gross total from the published card; null when the card has none. */
  grossStrokes: number | null;
  /** Published Stableford gross points, when the card carries them. */
  grossPoints: number | null;
  holesCounted: number;
  holesTotal: number;
  hasPickups: boolean;
}

export interface MyGolfHistoryEvent {
  /** Stable list key; the tournament id when the portal supplies one. */
  id: string;
  eventName: string;
  /** Valid playing dates, earliest first; empty when the club set no date. */
  dates: string[];
  /** Latest valid playing date, used only to order the list newest first. */
  latestDate: string | null;
  cards: MyGolfHistoryCard[];
  hasPublishedCard: boolean;
}

/**
 * Every event on the player's own portal entries, newest first, with real facts only. A card's
 * gross is exposed only when the published card is complete and has no pick-ups; the event link
 * opens the existing published card view. Nothing outside the portal entry's public facts is kept.
 */
function historyCard(card: PortalScorecard): MyGolfHistoryCard {
  const complete = hasCompleteGross(card);
  const grossPoints =
    typeof card.grossPoints === "number" &&
    Number.isFinite(card.grossPoints) &&
    card.grossPoints >= 0
      ? card.grossPoints
      : null;
  return {
    roundId: card.roundId,
    dayNumber: card.dayNumber,
    playDate: card.playDate,
    grossStrokes: complete ? (card.grossStrokes as number) : null,
    grossPoints,
    holesCounted: card.holesCounted,
    holesTotal: card.holesTotal,
    hasPickups: (card.pickups ?? 0) > 0 || card.holes.some((hole) => hole.pickedUp === true),
  };
}

export function myGolfHistory(entries: readonly PortalEntry[]): MyGolfHistoryEvent[] {
  return entries
    .map((entry, index): MyGolfHistoryEvent => {
      const dates = entryDates(entry);
      const cards = (entry.scorecards ?? [])
        .map(historyCard)
        .sort(
          (a, b) =>
            a.dayNumber - b.dayNumber ||
            (a.playDate ?? "").localeCompare(b.playDate ?? "") ||
            a.roundId.localeCompare(b.roundId),
        );
      return {
        id: entry.tournamentId.trim() !== "" ? entry.tournamentId : `entry-${index}`,
        eventName: entry.eventName,
        dates,
        latestDate: dates.at(-1) ?? null,
        cards,
        hasPublishedCard: cards.length > 0,
      };
    })
    .sort((a, b) => (b.latestDate ?? "").localeCompare(a.latestDate ?? ""));
}

/**
 * The public photo path for the signed-in player, only when the record says the public copy is
 * allowed. The portal's photo read is already consent-gated, and this second check keeps a stale
 * or partial row from putting a photo on the screen.
 */
export function ownPublicPhotoPath(
  profile: Pick<OwnProfile, "photo">,
  photos: Readonly<Record<string, string>>,
  playerId: string,
): string | null {
  if (!profile.photo.public) return null;
  const path = photos[playerId];
  return typeof path === "string" && path.trim() !== "" ? path : null;
}

export type MyGolfMenuId =
  | "history"
  | "scorecards"
  | "stats"
  | "achievements"
  | "partners"
  | "upcoming";

export interface MyGolfMenuItem {
  id: MyGolfMenuId;
  /** A real existing route, or null when the screen is not built yet. */
  href: string | null;
  labelKey: TranslationKey;
  descriptionKey: TranslationKey;
}

/**
 * The six menu entries the My Golf spec lists, in order. Only the achievements screen is still
 * without a data source; it renders an honest "coming soon" disclosure, never a dead link. History
 * and statistics open their own screens, built from the same published portal cards as the hub.
 */
export const MY_GOLF_MENU: readonly MyGolfMenuItem[] = [
  {
    id: "history",
    href: "/my/profile/history",
    labelKey: "golfer.profile.menuHistory",
    descriptionKey: "golfer.profile.menuHistoryBody",
  },
  {
    id: "scorecards",
    href: "/my/card",
    labelKey: "golfer.profile.menuScorecards",
    descriptionKey: "golfer.profile.menuScorecardsBody",
  },
  {
    id: "stats",
    href: "/my/profile/stats",
    labelKey: "golfer.profile.menuStats",
    descriptionKey: "golfer.profile.menuStatsBody",
  },
  {
    id: "achievements",
    href: null,
    labelKey: "golfer.profile.menuAchievements",
    descriptionKey: "golfer.profile.menuAchievementsBody",
  },
  {
    id: "partners",
    href: "/my/schedule",
    labelKey: "golfer.profile.menuPartners",
    descriptionKey: "golfer.profile.menuPartnersBody",
  },
  {
    id: "upcoming",
    href: "/events?view=open",
    labelKey: "golfer.profile.menuUpcoming",
    descriptionKey: "golfer.profile.menuUpcomingBody",
  },
];
