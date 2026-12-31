"use client";

import { CalendarPlus, MapPin, MessageCircle } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";
import { useI18n } from "@/lib/i18n/context";
import { buildCalendarFile, type CalendarStart, calendarFileName } from "@/lib/player/calendar";

/**
 * The three actions under the flight card. Add to Calendar builds the .ics on the device and
 * downloads it as a data URL: no server, no external calendar service. Directions is a plain map
 * link only when the event has a venue, and disabled with the visible reason when it does not.
 * Contact Tournament uses the existing feedback path (Teeo's fallback) so it works without scripts.
 */
export function FlightActions({
  calendarStart,
  directionsUrl,
  contactHref,
}: {
  calendarStart: CalendarStart | null;
  directionsUrl: string | null;
  contactHref: string;
}) {
  const { t } = useI18n();
  const [notice, setNotice] = useState<string | null>(null);
  const baseId = useId();
  const calendarReasonId = `${baseId}-calendar-reason`;
  const directionsReasonId = `${baseId}-directions-reason`;

  const addToCalendar = () => {
    if (!calendarStart) return;
    const ics = buildCalendarFile(calendarStart);
    if (!ics) {
      setNotice(t("golfer.schedule.calendarFailed"));
      return;
    }
    try {
      const link = document.createElement("a");
      link.href = `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`;
      link.download = calendarFileName(calendarStart);
      document.body.appendChild(link);
      link.click();
      link.remove();
      setNotice(t("golfer.schedule.calendarAdded"));
    } catch {
      setNotice(t("golfer.schedule.calendarFailed"));
    }
  };

  return (
    <div className="gs-actions">
      <div className="gs-action">
        {calendarStart ? (
          <button
            type="button"
            className="btn gold gs-action-btn"
            onClick={addToCalendar}
            data-testid="schedule-add-calendar"
          >
            <CalendarPlus className="size-[18px] shrink-0" aria-hidden="true" />
            <span>{t("golfer.schedule.actionCalendar")}</span>
          </button>
        ) : (
          <button
            type="button"
            className="btn ghost gs-action-btn"
            disabled
            aria-describedby={calendarReasonId}
            data-testid="schedule-add-calendar-disabled"
          >
            <CalendarPlus className="size-[18px] shrink-0" aria-hidden="true" />
            <span>{t("golfer.schedule.actionCalendar")}</span>
          </button>
        )}
        <p id={calendarReasonId} className="hint gs-action-hint">
          {calendarStart ? t("golfer.schedule.calendarHint") : t("golfer.schedule.calendarMissing")}
        </p>
      </div>

      <div className="gs-action">
        {directionsUrl ? (
          <a
            href={directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn ghost gs-action-btn"
            data-testid="schedule-directions"
          >
            <MapPin className="size-[18px] shrink-0" aria-hidden="true" />
            <span>{t("golfer.schedule.actionDirections")}</span>
          </a>
        ) : (
          <button
            type="button"
            className="btn ghost gs-action-btn"
            disabled
            aria-describedby={directionsReasonId}
            data-testid="schedule-directions-disabled"
          >
            <MapPin className="size-[18px] shrink-0" aria-hidden="true" />
            <span>{t("golfer.schedule.actionDirections")}</span>
          </button>
        )}
        <p id={directionsReasonId} className="hint gs-action-hint">
          {directionsUrl
            ? t("golfer.schedule.directionsMapHint")
            : t("golfer.schedule.directionsMissing")}
        </p>
      </div>

      <div className="gs-action">
        <Link href={contactHref} className="btn ghost gs-action-btn" data-testid="schedule-contact">
          <MessageCircle className="size-[18px] shrink-0" aria-hidden="true" />
          <span>{t("golfer.schedule.actionContact")}</span>
        </Link>
        <p className="hint gs-action-hint">{t("golfer.schedule.contactHint")}</p>
      </div>

      <p className="sr-only" aria-live="polite">
        {notice ?? ""}
      </p>
      {notice && (
        <p className="notice ok gs-action-notice" role="status">
          {notice}
        </p>
      )}
    </div>
  );
}
