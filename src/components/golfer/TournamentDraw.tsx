"use client";

import { useId, useState } from "react";
import type { PublicPairings } from "@/lib/data/types";
import { fmtTime, shortDate } from "@/lib/format";
import { useI18n } from "@/lib/i18n/context";
import { type DrawYou, drawDays, drawSections, openingDrawDay } from "@/lib/public/tournament-draw";

/**
 * Read-only Tournament Draw for the published snapshot, grouped by day, session and start/hole.
 *
 * It reads the same `PublicPairings` snapshot and public session time as `/pairings`, so the
 * signed-in Schedule screen and the public guest view can both render it without duplicating or
 * touching the public pairings page's own controls. No score, start or name is invented.
 */
export function TournamentDraw({
  pairings,
  today,
  you = null,
  skippedRows = 0,
}: {
  pairings: PublicPairings;
  /** Today in the club's time zone, ISO. Passed in so server and client open the same day. */
  today: string;
  you?: DrawYou | null;
  skippedRows?: number;
}) {
  const { t } = useI18n();
  const baseId = useId();
  const days = drawDays(pairings);
  const initialDay = openingDrawDay(days, today) ?? days[0]?.dayNumber ?? null;
  const [selectedDay, setSelectedDay] = useState<number | null>(initialDay);
  const activeDayNumber = days.some((day) => day.dayNumber === selectedDay)
    ? selectedDay
    : initialDay;
  const activeDay = days.find((day) => day.dayNumber === activeDayNumber) ?? days[0] ?? null;
  const sections = activeDay ? drawSections(pairings, { dayNumber: activeDay.dayNumber, you }) : [];
  const multiDay = days.length > 1;

  const holeLabel = (hole: number): string | null => {
    if (!(hole > 0)) return null;
    return t(
      pairings.startFormat === "two_tee" ? "golfer.schedule.teeLabel" : "golfer.schedule.holeLabel",
      { hole },
    );
  };

  const dayHeading = activeDay
    ? activeDay.label && activeDay.playDate
      ? `${activeDay.label} · ${shortDate(activeDay.playDate) ?? activeDay.playDate}`
      : activeDay.label ||
        (activeDay.playDate ? (shortDate(activeDay.playDate) ?? activeDay.playDate) : "") ||
        pairings.dateLabel
    : pairings.dateLabel;

  return (
    <section
      className="gs-draw grid gap-3"
      aria-labelledby={`${baseId}-draw-heading`}
      data-testid="tournament-draw"
    >
      <div className="gs-draw-head">
        <h2 id={`${baseId}-draw-heading`} className="gs-section-title">
          {t("golfer.schedule.drawTitle")}
        </h2>
        <p className="hint">{pairings.tournamentName}</p>
      </div>

      {multiDay && (
        <label className="field gs-draw-day">
          <span>{t("golfer.schedule.drawDay")}</span>
          <select
            value={String(activeDayNumber ?? "")}
            onChange={(event) => setSelectedDay(Number(event.target.value))}
            data-testid="schedule-draw-day"
          >
            {days.map((day) => {
              const date = shortDate(day.playDate);
              return (
                <option key={day.dayNumber} value={String(day.dayNumber)}>
                  {day.label
                    ? `${day.label}${date ? ` · ${date}` : ""}`
                    : (date ?? t("golfer.schedule.day", { day: day.dayNumber }))}
                </option>
              );
            })}
          </select>
        </label>
      )}

      {skippedRows > 0 && (
        <p className="notice warn" role="status" data-testid="schedule-draw-skipped">
          {skippedRows === 1
            ? t("golfer.schedule.drawSkippedOne")
            : t("golfer.schedule.drawSkippedMany", { count: skippedRows })}
        </p>
      )}

      {sections.length === 0 ? (
        <p className="notice" role="status" data-testid="schedule-draw-empty">
          {t("golfer.schedule.drawEmptyDay")}
        </p>
      ) : (
        <div className="gs-draw-body grid gap-3">
          <h3 className="gs-day-head">{dayHeading}</h3>
          {sections.map((section) => {
            const headingId = `${baseId}-session-${section.key}`;
            return (
              <section
                key={section.key}
                className="gs-draw-session"
                aria-labelledby={headingId}
                data-testid="draw-session"
              >
                <h4 id={headingId} className="gs-session-head">
                  {section.session === "AM"
                    ? t("golfer.schedule.sessionAm")
                    : section.session === "PM"
                      ? t("golfer.schedule.sessionPm")
                      : t("golfer.schedule.sessionTbc")}
                </h4>
                <div className="gs-draw-groups">
                  {section.groups.map((group) => {
                    const hole = holeLabel(group.startHole);
                    return (
                      <article
                        key={group.key}
                        className={`gs-draw-group${group.isOwn ? " is-own" : ""}`}
                        data-testid="draw-group"
                        data-own={group.isOwn ? "true" : undefined}
                      >
                        <div className="gs-draw-group-top">
                          <b className="gs-draw-time tnum">
                            {group.time ? fmtTime(group.time) : t("golfer.schedule.drawTimeTbd")}
                          </b>
                          <div className="gs-draw-tags">
                            {hole && <span className="gs-tag gs-tag-hole">{hole}</span>}
                            {group.flight.trim() && <span className="gs-tag">{group.flight}</span>}
                          </div>
                        </div>
                        <ul className="gs-draw-players">
                          {group.players.map((player, index) => (
                            <li
                              key={`${player.id ?? player.name}-${index}`}
                              className={player.isYou ? "is-you" : undefined}
                            >
                              <span>{player.name}</span>
                              {player.isYou && (
                                <span className="gs-you">{t("golfer.schedule.drawYou")}</span>
                              )}
                            </li>
                          ))}
                        </ul>
                      </article>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </section>
  );
}
