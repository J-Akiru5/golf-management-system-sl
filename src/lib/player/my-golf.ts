import type { TranslationKey } from "@/lib/i18n/t";
import type { PortalEntry } from "./portal";
import type { OwnProfile } from "./profile";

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
function hasCompleteGross(card: PortalEntry["scorecards"][number]): boolean {
  if (card.grossStrokes === null || !Number.isFinite(card.grossStrokes) || card.grossStrokes <= 0) {
    return false;
  }
  if (card.holesTotal <= 0 || card.holesCounted !== card.holesTotal) return false;
  if ((card.pickups ?? 0) > 0) return false;
  return !card.holes.some((hole) => hole.pickedUp === true);
}

export function myGolfStats(entries: readonly PortalEntry[]): MyGolfStats {
  const events = new Set<string>();
  let bestGross: number | null = null;
  let cards = 0;

  entries.forEach((entry, index) => {
    if ((entry.scorecards ?? []).length > 0) {
      events.add(entry.tournamentId || `entry-${index}`);
    }
    for (const card of entry.scorecards ?? []) {
      cards += 1;
      if (!hasCompleteGross(card)) continue;
      const gross = card.grossStrokes as number;
      bestGross = bestGross === null ? gross : Math.min(bestGross, gross);
    }
  });

  return {
    tournamentsPlayed: events.size,
    bestGross,
    // Podiums need a cross-event history source the app does not have yet. Leave it null.
    podiums: null,
    hasPublishedCards: cards > 0,
  };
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
 * The six menu entries the My Golf spec lists, in order. Only routes that already exist get an
 * href; the rest render an honest "coming soon" state, never a dead link or a fake screen.
 */
export const MY_GOLF_MENU: readonly MyGolfMenuItem[] = [
  {
    id: "history",
    href: null,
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
    href: null,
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
