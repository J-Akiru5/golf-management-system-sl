import {
  CalendarDays,
  Check,
  CircleAlert,
  List,
  type LucideIcon,
  Map,
  MapPin,
  SquarePen,
  Trophy,
  Users,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Avatar } from "@/components/bits";
import { PlayerOfflineNotice, RememberPortal } from "@/components/player/OfflinePortal";
import type { Translate } from "@/lib/i18n/t";
import { publicPhotoUrl } from "@/lib/photo";
import {
  eventDatesLabel,
  type FlightPartner,
  greetingLine,
  HOME_QUICK_LINKS,
  type HomeQuickLink,
  homeEntry,
  partnerRoleLabel,
  type TeeOffCardModel,
  teeOffCardModel,
} from "@/lib/player/home";
import type { PortalState } from "@/lib/player/portal";
import { VENUE_LABEL } from "@/lib/public/highlights";

const QUICK_ICONS: Record<HomeQuickLink["id"], LucideIcon> = {
  course: Map,
  score: SquarePen,
  leaderboard: Trophy,
  schedule: Users,
};

function EventHero({ t, entry }: { t: Translate; entry: PortalState["entries"][number] | null }) {
  return (
    <section className="hero-card golfer-home-event" aria-labelledby="home-event-h">
      <p className="overline !text-gold-on-forest">{t("golfer.home.eyebrow")}</p>
      {entry ? (
        <>
          <h1 id="home-event-h" className="golfer-home-event-name">
            {entry.eventName}
          </h1>
          <div className="golfer-home-event-meta">
            <p>
              <MapPin aria-hidden="true" />
              <span>{VENUE_LABEL}</span>
            </p>
            <p>
              <CalendarDays aria-hidden="true" />
              <span>{eventDatesLabel(entry, t)}</span>
            </p>
          </div>
        </>
      ) : (
        <>
          <h1 id="home-event-h" className="golfer-home-event-name">
            {t("golfer.home.noEventTitle")}
          </h1>
          <p className="hero-meta">{t("golfer.home.noEventBody")}</p>
          <Link href="/pairings" className="btn gold min-h-12 w-fit justify-center no-underline">
            {t("golfer.home.browsePairings")}
          </Link>
        </>
      )}
    </section>
  );
}

function TeeOffCard({
  t,
  model,
  activeRound,
}: {
  t: Translate;
  model: TeeOffCardModel;
  activeRound: boolean;
}) {
  return (
    <section
      className="hero-card golfer-teeoff"
      aria-labelledby="tee-off-h"
      data-testid="tee-off-card"
    >
      <div className="golfer-teeoff-head">
        <h2 id="tee-off-h" className="overline !text-gold-on-forest">
          {t("golfer.home.teeOffTitle")}
        </h2>
        {model.statusText && (
          <span className={`golfer-badge golfer-badge-${model.tone}`} data-testid="teeoff-status">
            {model.confirmed ? (
              <Check className="size-3.5" aria-hidden="true" />
            ) : (
              <CircleAlert className="size-3.5" aria-hidden="true" />
            )}
            {model.statusText}
          </span>
        )}
      </div>

      <div className="grid gap-1">
        <p className="hero-label">{t("golfer.home.teeTime")}</p>
        <p
          className={
            model.timeIsEmpty ? "golfer-home-time golfer-home-time-empty" : "golfer-home-time tnum"
          }
          data-testid={model.timeIsEmpty ? "tee-time-empty" : "tee-time"}
        >
          {model.timeText}
        </p>
        {model.timeNote && <p className="hero-meta">{model.timeNote}</p>}
      </div>

      <dl className="golfer-teeoff-facts">
        <div>
          <dt className="hero-label">{t("golfer.home.startingHole")}</dt>
          <dd data-empty={model.startingHoleIsEmpty ? "true" : undefined}>
            {model.startingHoleText}
          </dd>
        </div>
        <div>
          <dt className="hero-label">{t("golfer.home.flight")}</dt>
          <dd data-empty={model.flightIsEmpty ? "true" : undefined}>{model.flightText}</dd>
        </div>
        <div>
          <dt className="hero-label">{t("golfer.home.class")}</dt>
          <dd data-empty={model.classIsEmpty ? "true" : undefined}>{model.classText}</dd>
        </div>
      </dl>

      {model.reasons.length > 0 && (
        <p className="hero-meta" role="status">
          {model.reasons.join(" ")}
        </p>
      )}

      <Link
        href={activeRound ? "/my/score" : "/my/schedule"}
        className="btn gold min-h-12 w-full justify-center gap-2 no-underline sm:w-auto"
        data-testid="teeoff-action"
      >
        {activeRound ? (
          <SquarePen className="size-[18px]" aria-hidden="true" />
        ) : (
          <CalendarDays className="size-[18px]" aria-hidden="true" />
        )}
        <span>{activeRound ? t("golfer.home.openScore") : t("golfer.home.openSchedule")}</span>
      </Link>
    </section>
  );
}

function PartnersCard({ t, partners }: { t: Translate; partners: readonly FlightPartner[] }) {
  return (
    <section
      className="card golfer-home-card golfer-home-partners"
      aria-labelledby="flight-partners-h"
      data-testid="flight-partners"
    >
      <h2 id="flight-partners-h" className="golfer-home-section-title">
        {t("golfer.home.partnersTitle")}
      </h2>

      {partners.length === 0 ? (
        <div className="golfer-home-empty" role="status" data-testid="partners-empty">
          <p className="font-semibold">{t("golfer.home.partnersEmptyTitle")}</p>
          <p className="hint">{t("golfer.home.partnersEmptyBody")}</p>
        </div>
      ) : (
        <ul className="plain golfer-home-partner-list">
          {partners.map((partner, index) => (
            <li key={`${partner.name}-${index}`} className="golfer-home-partner">
              <Avatar name={partner.name} photo={publicPhotoUrl(partner.photoPath)} />
              <div className="golfer-home-partner-meta">
                <p className="golfer-home-partner-name">{partner.name}</p>
                <p
                  className="hint golfer-home-partner-role"
                  data-empty={partner.role === null ? "true" : undefined}
                >
                  {partnerRoleLabel(t, partner.role)}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="golfer-home-partner-links">
        <Link href="/my/schedule" className="btn ghost min-h-11 no-underline">
          <Users className="size-4" aria-hidden="true" />
          {t("golfer.home.partnersSchedule")}
        </Link>
        <Link href="/pairings" className="btn ghost min-h-11 no-underline">
          <List className="size-4" aria-hidden="true" />
          {t("golfer.home.partnersPairings")}
        </Link>
      </div>
    </section>
  );
}

function QuickTiles({ t }: { t: Translate }) {
  return (
    <section
      className="golfer-home-quick-section"
      aria-labelledby="quick-links-h"
      data-testid="quick-tiles"
    >
      <h2 id="quick-links-h" className="golfer-home-section-title">
        {t("golfer.home.quickTitle")}
      </h2>
      <nav aria-label={t("golfer.home.quickTitle")} className="app-tiles">
        {HOME_QUICK_LINKS.map((link) => {
          const Icon = QUICK_ICONS[link.id];
          return (
            <Link
              key={link.id}
              href={link.href}
              className="app-tile no-underline"
              data-testid={`quick-${link.id}`}
            >
              <span className="app-tile-icon">
                <Icon className="size-[18px]" aria-hidden="true" />
              </span>
              <span>{t(link.labelKey)}</span>
            </Link>
          );
        })}
      </nav>
    </section>
  );
}

/**
 * The signed-in golfer Home (My Tournament).
 *
 * Data comes from the portal entry the page already loads and the published pairings group read.
 * Nothing is inferred: a missing time, hole, flight, class or partner is shown as a labeled empty
 * state. The `(player)` layout owns the top bar and the five tabs; this is the page body only.
 */
export function GolferHome({
  t,
  state,
  today,
  hour,
  activeRound,
  partners,
  demo = false,
  notice = null,
  linkedMessage = null,
  children,
}: {
  t: Translate;
  state: PortalState;
  today: string;
  hour: number;
  activeRound: boolean;
  partners: readonly FlightPartner[];
  demo?: boolean;
  notice?: string | null;
  linkedMessage?: string | null;
  children?: ReactNode;
}) {
  const entry = homeEntry(state, today);
  const model = teeOffCardModel(entry, t);
  const greeting = greetingLine(t, hour, state.player?.name);

  return (
    <div className="player-page golfer-home" data-help="my-entry">
      <PlayerOfflineNotice />
      <RememberPortal state={state} />

      {demo && (
        <p className="notice" role="status">
          {t("home.desktop.demo")}{" "}
          <Link href="/pairings" className="font-semibold underline underline-offset-2">
            {t("player.demo.link")}
          </Link>
          .
        </p>
      )}
      {linkedMessage && (
        <p className="notice ok" role="status">
          {linkedMessage}
        </p>
      )}
      {notice && (
        <p className="notice bad" role="alert">
          {notice}
        </p>
      )}

      <EventHero t={t} entry={entry} />
      <p className="golfer-home-greeting">{greeting}</p>

      <div className="golfer-home-grid">
        <div className="golfer-home-col">
          <TeeOffCard t={t} model={model} activeRound={activeRound} />
          <PartnersCard t={t} partners={partners} />
        </div>
        <div className="golfer-home-col">
          <QuickTiles t={t} />
        </div>
      </div>

      {children}
    </div>
  );
}
