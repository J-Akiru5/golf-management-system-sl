import type { TranslationKey } from "@/lib/i18n/t";

/**
 * The golfer shell's five tabs, for both signed-in players and public guests.
 *
 * Player:  Home (/my), Schedule (/my/schedule), Course (/my/course), Leaderboard
 *          (/my/leaderboard), My Golf (/my/profile). During an active round Course is replaced by
 *          Score (/my/score) so score entry is one tap away from every screen.
 * Guest:   Home (/), Schedule (/pairings), Course (/course-guide), Leaderboard (/leaderboard),
 *          Sign in (/login). A guest has no My Golf tab; the last tab is the way in.
 *
 * Pure functions only: the component and the browser checks both read the same list and matching
 * rule. Labels are dictionary keys so every locale names all five tabs.
 */
export type GolferAudience = "player" | "guest";

export type GolferTabId =
  | "home"
  | "schedule"
  | "course"
  | "score"
  | "leaderboard"
  | "myGolf"
  | "signIn";

export type GolferIcon =
  | "home"
  | "schedule"
  | "course"
  | "score"
  | "leaderboard"
  | "myGolf"
  | "signIn";

export interface GolferTab {
  id: GolferTabId;
  href: string;
  labelKey: TranslationKey;
  icon: GolferIcon;
  /** Stable target for the browser checks and the "Show me" tour. */
  testId: string;
  /** Matches this path only, not its children. Home needs it so /my is not current everywhere. */
  exact?: boolean;
  /** Other paths that belong to the same destination, such as the existing /my/board. */
  aliases?: readonly string[];
}

export function golferNavLabelKey(audience: GolferAudience): TranslationKey {
  return audience === "guest" ? "golfer.nav.guest" : "golfer.nav.player";
}

export function golferTestId(audience: GolferAudience): string {
  return audience === "guest" ? "public-bottom-bar" : "player-bottom-bar";
}

export function golferTabs({
  audience,
  activeRound = false,
}: {
  audience: GolferAudience;
  activeRound?: boolean;
}): readonly GolferTab[] {
  if (audience === "guest") {
    return [
      {
        id: "home",
        href: "/event",
        labelKey: "golfer.tab.home",
        icon: "home",
        testId: "public-bar-home",
        exact: true,
      },
      {
        id: "schedule",
        href: "/pairings",
        labelKey: "golfer.tab.schedule",
        icon: "schedule",
        testId: "public-bar-schedule",
      },
      {
        id: "course",
        href: "/course-guide",
        labelKey: "golfer.tab.course",
        icon: "course",
        testId: "public-bar-course",
      },
      {
        id: "leaderboard",
        href: "/leaderboard",
        labelKey: "golfer.tab.leaderboard",
        icon: "leaderboard",
        testId: "public-bar-leaderboard",
        aliases: ["/results/all"],
      },
      {
        id: "signIn",
        href: "/login",
        labelKey: "golfer.tab.signIn",
        icon: "signIn",
        testId: "public-bar-sign-in",
      },
    ];
  }

  return [
    {
      id: "home",
      href: "/my",
      labelKey: "golfer.tab.home",
      icon: "home",
      testId: "player-bar-home",
      exact: true,
    },
    {
      id: "schedule",
      href: "/my/schedule",
      labelKey: "golfer.tab.schedule",
      icon: "schedule",
      testId: "player-bar-schedule",
    },
    activeRound
      ? {
          id: "score",
          href: "/my/score",
          labelKey: "golfer.tab.score",
          icon: "score",
          testId: "player-bar-score",
        }
      : {
          id: "course",
          href: "/my/course",
          labelKey: "golfer.tab.course",
          icon: "course",
          testId: "player-bar-course",
        },
    {
      id: "leaderboard",
      href: "/my/leaderboard",
      labelKey: "golfer.tab.leaderboard",
      icon: "leaderboard",
      testId: "player-bar-leaderboard",
      aliases: ["/my/board"],
    },
    {
      id: "myGolf",
      href: "/my/profile",
      labelKey: "golfer.tab.myGolf",
      icon: "myGolf",
      testId: "player-bar-my-golf",
    },
  ];
}

function normalizePath(pathname: string): string {
  const bare = (pathname.split(/[?#]/)[0] ?? "/") || "/";
  return bare.length > 1 && bare.endsWith("/") ? bare.slice(0, -1) : bare;
}

function matches(pathname: string, href: string, exact = false): boolean {
  if (exact || href === "/") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Which tab, if any, the current path belongs to. */
export function activeGolferTabId(
  pathname: string,
  tabs: readonly GolferTab[],
): GolferTabId | null {
  const path = normalizePath(pathname);
  for (const tab of tabs) {
    if (matches(path, tab.href, tab.exact)) return tab.id;
    for (const alias of tab.aliases ?? []) {
      if (matches(path, alias)) return tab.id;
    }
  }
  return null;
}
