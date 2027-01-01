import { CalendarDays, LogIn, type LucideIcon, Map, Ticket, Trophy } from "lucide-react";
import Link from "next/link";
import type { Translate } from "@/lib/i18n/t";
import {
  GUEST_QUICK_LINKS,
  type GuestEvent,
  type GuestQuickLinkId,
  guestDatesLabel,
  guestPhaseKey,
} from "@/lib/public/guest-home";
import { VENUE_LABEL } from "@/lib/public/highlights";

const ICONS: Record<GuestQuickLinkId, LucideIcon> = {
  schedule: CalendarDays,
  course: Map,
  leaderboard: Trophy,
  events: Ticket,
};

const PHASE_TONE: Record<NonNullable<GuestEvent["phase"]>, string> = {
  upcoming: "is-upcoming",
  live: "is-live",
  completed: "is-done",
};

/**
 * The public guest event home, rendered inside the public layout: the header, guest bottom nav and
 * footer are already mounted there. It shows only the announced public event and links to the
 * public Schedule, Course Guide and Leaderboard pages; those pages keep their own release and
 * blackout gates. No player, score or pairing detail is shown here.
 */
export function GuestEventHome({ t, event }: { t: Translate; event: GuestEvent | null }) {
  const phaseKey = guestPhaseKey(event?.phase ?? null);
  const phaseTone = event?.phase ? PHASE_TONE[event.phase] : null;

  return (
    <main className="public mobile-bar-space golfer-guest-home" data-testid="guest-event-home">
      <header className="golfer-guest-hero">
        <p className="tl-pub-kicker">{t("golfer.home.guestEyebrow")}</p>
        {event ? (
          <>
            <div className="golfer-guest-hero-top">
              <h1 className="golfer-guest-event-name">{event.name}</h1>
              {phaseKey && phaseTone && (
                <span className={`tl-pub-chip golfer-guest-phase ${phaseTone}`}>{t(phaseKey)}</span>
              )}
            </div>
            <dl className="golfer-guest-facts">
              <div>
                <dt>{t("golfer.home.dates")}</dt>
                <dd>{guestDatesLabel(event.dates, t)}</dd>
              </div>
              <div>
                <dt>{t("golfer.home.venue")}</dt>
                <dd>{VENUE_LABEL}</dd>
              </div>
            </dl>
          </>
        ) : (
          <div className="golfer-guest-empty" role="status">
            <h1 className="golfer-guest-event-name">{t("golfer.home.guestEmptyTitle")}</h1>
            <p>{t("golfer.home.guestEmptyBody")}</p>
          </div>
        )}
      </header>

      <section className="golfer-guest-section" aria-labelledby="guest-links-h">
        <h2 id="guest-links-h" className="golfer-guest-section-title">
          {t("golfer.home.guestLinksTitle")}
        </h2>
        <nav aria-label={t("golfer.home.guestLinksTitle")} className="golfer-guest-links">
          {GUEST_QUICK_LINKS.map((link) => {
            const Icon = ICONS[link.id];
            return (
              <Link
                key={link.id}
                href={link.href}
                className="golfer-guest-link"
                data-testid={`guest-link-${link.id}`}
              >
                <span className="golfer-guest-link-icon">
                  <Icon aria-hidden="true" />
                </span>
                <span className="golfer-guest-link-label">{t(link.labelKey)}</span>
                <span className="golfer-guest-link-hint">{t(link.hintKey)}</span>
              </Link>
            );
          })}
        </nav>
      </section>

      <section className="golfer-guest-signin" aria-labelledby="guest-signin-h">
        <div className="golfer-guest-signin-copy">
          <h2 id="guest-signin-h" className="golfer-guest-section-title">
            {t("golfer.home.guestSignIn")}
          </h2>
          <p>{t("golfer.home.guestSignInBody")}</p>
        </div>
        <Link href="/login" className="golfer-guest-cta" data-testid="guest-signin-cta">
          <LogIn aria-hidden="true" />
          <span>{t("golfer.home.guestSignInCta")}</span>
        </Link>
      </section>
    </main>
  );
}
