"use client";

import { CalendarDays, CircleUserRound, House, LogIn, Map, SquarePen, Trophy } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useI18n } from "@/lib/i18n/context";
import { cn } from "@/lib/ui/cn";
import {
  activeGolferTabId,
  type GolferAudience,
  type GolferIcon,
  golferNavLabelKey,
  golferTabs,
  golferTestId,
} from "@/lib/ui/golfer-nav";

const ICONS: Record<GolferIcon, typeof House> = {
  home: House,
  schedule: CalendarDays,
  course: Map,
  score: SquarePen,
  leaderboard: Trophy,
  myGolf: CircleUserRound,
  signIn: LogIn,
};

/**
 * The golfer shell's navigation: a fixed forest tab bar on phones and a wide-screen row for the
 * same five tabs. The player layout renders it signed in; the public shell renders it for guests.
 * Active tab comes from the shared pure helpers in `src/lib/ui/golfer-nav.ts`.
 */
export function GolferNav({
  audience,
  activeRound = false,
}: {
  audience: GolferAudience;
  activeRound?: boolean;
}) {
  const pathname = usePathname() ?? "/";
  const { t } = useI18n();
  const tabs = golferTabs({ audience, activeRound });
  const current = activeGolferTabId(pathname, tabs);
  const label = t(golferNavLabelKey(audience));
  const isPlayer = audience === "player";
  const prefix = isPlayer ? "player" : "public";

  return (
    <>
      <nav
        aria-label={label}
        className={cn(
          "golfer-desktop-nav",
          isPlayer ? "player-desktop-nav" : "golfer-guest-desktop-nav",
        )}
        data-testid={`${prefix}-desktop-nav`}
      >
        {tabs.map((tab) => {
          const Icon = ICONS[tab.icon];
          const on = tab.id === current;
          return (
            <Link
              key={tab.id}
              href={tab.href}
              aria-current={on ? "page" : undefined}
              className={isPlayer ? "player-desktop-nav-item" : "golfer-guest-desktop-nav-item"}
              data-testid={`${tab.testId}-desktop`}
            >
              <Icon aria-hidden="true" />
              <span>{t(tab.labelKey)}</span>
            </Link>
          );
        })}
      </nav>

      <nav
        aria-label={label}
        className="mobile-tabbar golfer-tabbar"
        data-testid={golferTestId(audience)}
        data-onboard={isPlayer ? "tab-bar" : undefined}
      >
        {tabs.map((tab) => {
          const Icon = ICONS[tab.icon];
          const on = tab.id === current;
          return (
            <Link
              key={tab.id}
              href={tab.href}
              aria-current={on ? "page" : undefined}
              className={cn("mobile-tabbar-item no-underline", on && "is-current")}
              data-testid={tab.testId}
              data-onboard={isPlayer ? `tab-${tab.id}` : undefined}
            >
              <span className="mobile-tabbar-icon">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <span>{t(tab.labelKey)}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
