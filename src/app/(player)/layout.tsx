import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { GolferNav } from "@/components/golfer/GolferNav";
import { OnboardingGate } from "@/components/onboarding";
import { InstallPrompt } from "@/components/pwa/InstallPrompt";
import { SignOutForm } from "@/components/SignOutForm";
import { AppTopBar } from "@/components/ui/AppTopBar";
import { I18nProvider } from "@/lib/i18n/context";
import { getI18n } from "@/lib/i18n/server";
import { loadShellActiveRound } from "@/lib/player/shell";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const metadata: Metadata = {
  title: { default: "My golf", template: "%s | TeeLine Golf" },
  description: "Your entry, your tee and your start, for the events you are in.",
};

/**
 * The player area. No desk chrome and no desk data: everything on these pages comes from the
 * signed-in player's own record through the portal functions. The language is read once here and
 * handed to the provider, so the header and the page inside speak the same language.
 *
 * The phone header is one short row: wordmark, help and language. Everything else moved out of it
 * on purpose. Pairings has a tab, and signing out lives on Me, so the header never wraps and never
 * pushes the page down. Sign-out deliberately stays reachable to a player whose record is not
 * linked: Me still renders for them.
 */
export default async function PlayerLayout({ children }: { children: ReactNode }) {
  const [{ locale, t }, activeRound] = await Promise.all([getI18n(), loadShellActiveRound()]);
  return (
    <I18nProvider locale={locale}>
      <div lang={locale} className="player-shell grid min-h-dvh content-start">
        {/* The same top bar as the organizer desk and the staff app: wordmark, Help, the theme
            control, language and a round account chip that opens My Golf. "All pairings" and
            sign-out only appear where there is room; the golfer tab bar covers the rest. */}
        <AppTopBar
          homeHref="/"
          help={{ audience: "player", screen: "my" }}
          language
          account={{ label: t("golfer.tab.myGolf"), href: "/my/profile" }}
          extra={
            <>
              <Link
                href="/pairings"
                data-help="my-pairings"
                className="hidden min-h-11 items-center px-2 text-sm text-on-forest no-underline hover:underline lg:inline-flex"
              >
                {t("player.nav.allPairings")}
              </Link>
              {isSupabaseConfigured() && (
                <SignOutForm className="btn small ghost hidden !border-on-forest-muted lg:inline-flex" />
              )}
            </>
          }
        />
        {/* Five golfer tabs on a phone bottom bar and the same row on a wide screen. During an
            active round Score replaces Course, staying one tap away. */}
        <GolferNav audience="player" activeRound={activeRound} />
        <main className="public player-main mobile-bar-space">{children}</main>
        <OnboardingGate role="player" />
        <InstallPrompt />
      </div>
    </I18nProvider>
  );
}
