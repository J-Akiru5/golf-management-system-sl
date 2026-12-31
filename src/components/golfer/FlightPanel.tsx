"use client";

import { Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Avatar } from "@/components/bits";
import type { PublicPairings, PublicPlayerProfile } from "@/lib/data/types";
import { fmtIndex, fmtTime } from "@/lib/format";
import { useI18n } from "@/lib/i18n/context";
import type { Translate } from "@/lib/i18n/t";
import { publicPhotoUrl } from "@/lib/photo";
import {
  contactTournamentHref,
  defaultScheduleDayNumber,
  flightPartners,
  partnerMessageKey,
  type ScheduleEntry,
  type SchedulePartner,
  scheduleCalendarStart,
  scheduleDays,
  scheduleGaps,
  startPlaceLabelKey,
  venueMapUrl,
} from "@/lib/player/schedule";
import { FlightActions } from "./FlightActions";

function PartnerRow({ partner, t }: { partner: SchedulePartner; t: Translate }) {
  const photo = publicPhotoUrl(partner.photoPath);
  return (
    <li className="gs-partner" data-testid="schedule-partner">
      <Avatar name={partner.name} photo={photo} />
      <div className="gs-partner-text">
        <span className="gs-partner-name">{partner.name}</span>
        {partner.index !== null && (
          <span className="gs-partner-meta">
            {t("golfer.schedule.partnerIndex", { index: fmtIndex(partner.index) })}
          </span>
        )}
      </div>
    </li>
  );
}

/**
 * My Flight: the player's own published start, flight, class and flight partners.
 *
 * Every value comes from the player's portal entry or the frozen published draw. Missing tee time,
 * hole, flight, class, partners or venue each get a named empty state; none is filled in.
 */
export function FlightPanel({
  entry,
  player,
  pairings,
  programmePlayers = null,
  venue = null,
  today,
}: {
  entry: ScheduleEntry | null;
  player: { id: string; name: string } | null;
  pairings: PublicPairings | null;
  programmePlayers?: readonly PublicPlayerProfile[] | null;
  venue?: string | null;
  today: string;
}) {
  const { t } = useI18n();
  const days = entry ? scheduleDays(entry, today) : [];
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const activeNumber = days.some((day) => day.dayNumber === selectedDay)
    ? selectedDay
    : defaultScheduleDayNumber(days, today);
  const activeDay = days.find((day) => day.dayNumber === activeNumber) ?? days[0] ?? null;

  if (!entry) {
    return (
      <section className="card gs-empty" role="status" data-testid="schedule-no-entry">
        <h2 className="gs-section-title">{t("golfer.schedule.noEntryTitle")}</h2>
        <p className="hint">{t("golfer.schedule.noEntryBody")}</p>
        <div className="gs-empty-actions">
          <Link href="/my" className="btn gold no-underline">
            {t("golfer.schedule.noEntryAction")}
          </Link>
          <Link href="/pairings" className="btn ghost no-underline">
            {t("golfer.schedule.noEntryPairings")}
          </Link>
        </div>
      </section>
    );
  }

  const gaps = scheduleGaps(entry, activeDay, venue);
  const holeLabel =
    activeDay && activeDay.hole !== null
      ? t(startPlaceLabelKey(entry.startFormat), { hole: activeDay.hole })
      : null;
  const partnersState = flightPartners({
    pairings,
    player,
    day: activeDay,
    programmePlayers,
  });
  const partnersMessage = partnerMessageKey(partnersState);
  const groupNumber =
    partnersState.status === "ready" || partnersState.status === "alone"
      ? partnersState.groupNumber
      : null;
  const title =
    days.length > 1 && activeDay
      ? `${entry.eventName} · ${t("golfer.schedule.day", { day: activeDay.dayNumber })}`
      : entry.eventName;
  const calendarStart = activeDay
    ? scheduleCalendarStart({
        title,
        date: activeDay.date || null,
        time: activeDay.time,
        venue,
        holeLabel,
        flight: entry.flight,
        category: entry.category,
      })
    : null;
  const directionsUrl = venueMapUrl(venue);
  const contactHref = contactTournamentHref({
    from: "/my/schedule",
    tournamentId: entry.tournamentId,
  });

  return (
    <div className="gs-flight grid gap-4">
      <section
        className="hero-card gs-hero"
        aria-labelledby="schedule-flight-heading"
        data-testid="schedule-flight-card"
      >
        <div className="grid gap-1">
          <p className="overline !text-gold-on-forest">{t("golfer.schedule.tabFlight")}</p>
          <h2 id="schedule-flight-heading" className="hero-event">
            {entry.eventName}
          </h2>
          <p className="hero-meta" data-testid="schedule-date">
            {activeDay?.dateText || t("golfer.schedule.dateMissing")}
          </p>
        </div>

        {days.length > 1 && (
          <div
            className="day-chips no-print"
            role="tablist"
            aria-label={t("golfer.schedule.daysLabel")}
            data-testid="schedule-days"
          >
            {days.map((day) => {
              const on = day.dayNumber === activeDay?.dayNumber;
              return (
                <button
                  key={day.dayNumber}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  className="day-chip"
                  onClick={() => setSelectedDay(day.dayNumber)}
                >
                  <b>{t("golfer.schedule.day", { day: day.dayNumber })}</b>
                  <span>{day.dateText || t("golfer.schedule.dateMissing")}</span>
                </button>
              );
            })}
          </div>
        )}

        <div className="gs-hero-time">
          <p className="hero-label">{t("golfer.schedule.teeOff")}</p>
          {!gaps.teeTime && activeDay?.time ? (
            <p className="hero-time tnum" data-testid="schedule-tee-time">
              {fmtTime(activeDay.time)}
            </p>
          ) : (
            <p className="hero-time hero-time-empty" data-testid="schedule-tee-time-missing">
              {entry.published
                ? t("golfer.schedule.teeTimeMissing")
                : t("golfer.schedule.entryNotPublished")}
            </p>
          )}
        </div>

        <dl className="gs-facts">
          <div className="gs-fact">
            <dt>{t("golfer.schedule.startingHole")}</dt>
            <dd className={gaps.hole ? "is-missing" : undefined} data-testid="schedule-hole">
              {holeLabel ?? t("golfer.schedule.holeMissing")}
            </dd>
          </div>
          <div className="gs-fact">
            <dt>{t("golfer.schedule.flight")}</dt>
            <dd className={gaps.flight ? "is-missing" : undefined} data-testid="schedule-flight">
              {entry.flight?.trim() || t("golfer.schedule.notAssigned")}
            </dd>
          </div>
          <div className="gs-fact">
            <dt>{t("golfer.schedule.class")}</dt>
            <dd className={gaps.category ? "is-missing" : undefined} data-testid="schedule-class">
              {entry.category?.trim() || t("golfer.schedule.notAssigned")}
            </dd>
          </div>
        </dl>
      </section>

      <FlightActions
        calendarStart={calendarStart}
        directionsUrl={directionsUrl}
        contactHref={contactHref}
      />

      <section
        className="card gs-partners"
        aria-labelledby="schedule-partners-heading"
        data-testid="schedule-partners"
      >
        <div className="gs-partners-head">
          <h2 id="schedule-partners-heading" className="gs-section-title">
            <Users className="size-4 shrink-0" aria-hidden="true" />
            <span>{t("golfer.schedule.partnersTitle")}</span>
          </h2>
          {groupNumber !== null && groupNumber > 0 && (
            <span className="gs-group-meta">
              {t("golfer.schedule.partnersGroup", { number: groupNumber })}
            </span>
          )}
        </div>

        {partnersState.status === "ready" ? (
          <ul className="gs-partner-list">
            {partnersState.partners.map((partner) => (
              <PartnerRow key={partner.id ?? partner.name} partner={partner} t={t} />
            ))}
          </ul>
        ) : (
          <p className="hint" role="status" data-testid="schedule-partners-empty">
            {partnersMessage ? t(partnersMessage) : t("golfer.schedule.partnersNone")}
          </p>
        )}
      </section>
    </div>
  );
}
