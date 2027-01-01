import Link from "next/link";
import { type ArchivedEvent, type ArchivePhase } from "@/lib/data/supabase/event-archive";
import type { Translate, TranslationKey } from "@/lib/i18n/t";
import {
  EVENT_LIST_VIEWS,
  type EventListView,
  eventsForView,
  eventViewHref,
} from "@/lib/public/event-listing";
import { dateRange, VENUE_LABEL } from "@/lib/public/highlights";

const PHASE_TONE: Record<ArchivePhase, string> = {
  upcoming: "is-upcoming",
  live: "is-live",
  completed: "is-done",
};

function phaseLabelKey(phase: ArchivePhase): TranslationKey {
  if (phase === "live") return "events.phaseLive";
  if (phase === "completed") return "events.phaseCompleted";
  return "events.phaseUpcoming";
}

function viewLabelKey(view: EventListView): TranslationKey {
  return view === "open" ? "events.viewOpen" : "events.viewAll";
}

function countLabelKey(view: EventListView, count: number): TranslationKey {
  if (view === "open") return count === 1 ? "events.openCountOne" : "events.openCountMany";
  return count === 1 ? "events.allCountOne" : "events.allCountMany";
}

function enteredText(entered: number, t: Translate): string {
  if (entered <= 0) return t("events.enteredNone");
  return t("events.enteredCount", { count: entered });
}

/**
 * The public events listing: an "Open for entry" view filtered by the archive's real `entriesOpen`
 * flag, plus the full archive. The view is a pair of ordinary links, so it is keyboard friendly,
 * deep-linkable and works before hydration. Open events keep the existing Enter action; closed and
 * completed events stay in the archive and link only to their own page.
 */
export function EventsBrowser({
  t,
  view,
  events,
  failed,
}: {
  t: Translate;
  view: EventListView;
  events: readonly ArchivedEvent[];
  failed: boolean;
}) {
  const visible = eventsForView(events, view);
  const heading = failed
    ? t("events.listHeading")
    : t(countLabelKey(view, visible.length), { count: visible.length });

  return (
    <div className="tl-pub-page">
      <header className="tl-pub-section">
        <p className="tl-pub-kicker">{t("events.kicker")}</p>
        <h1 className="tl-pub-title">{t("events.title")}</h1>
        <p>{t("events.intro")}</p>
      </header>

      <section className="tl-pub-section" aria-labelledby="events-list-title">
        <nav className="tl-events-views" aria-label={t("events.viewLabel")}>
          {EVENT_LIST_VIEWS.map((item) => (
            <Link
              key={item}
              href={eventViewHref(item)}
              aria-current={item === view ? "page" : undefined}
              data-testid={`events-view-${item}`}
            >
              {t(viewLabelKey(item))}
            </Link>
          ))}
        </nav>

        <h2 id="events-list-title" className="tl-pub-title">
          {heading}
        </h2>

        {failed ? (
          <p className="tl-pub-card tl-events-notice" role="status">
            {t("events.loadFailed")}
          </p>
        ) : visible.length === 0 ? (
          <div className="tl-pub-card tl-events-notice" role="status">
            {view === "open" ? (
              <>
                <p>{t("events.openEmptyTitle")}</p>
                <p>{t("events.openEmptyBody")}</p>
                {events.length > 0 ? (
                  <p>
                    <Link className="tl-pub-action" href={eventViewHref("all")}>
                      {t("events.seeAll")}
                    </Link>
                  </p>
                ) : (
                  <p>
                    <Link href="/">{t("events.backHome")}</Link>
                  </p>
                )}
              </>
            ) : (
              <>
                <p>{t("events.allEmptyTitle")}</p>
                <p>{t("events.allEmptyBody")}</p>
                <p>
                  <Link href="/">{t("events.backHome")}</Link>
                </p>
              </>
            )}
          </div>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {visible.map((event) => (
              <li key={event.tournamentId}>
                <article className="tl-pub-card tl-events-card">
                  <div className="tl-events-card-top">
                    <span className={`tl-pub-chip ${PHASE_TONE[event.phase]}`}>
                      {t(phaseLabelKey(event.phase))}
                    </span>
                    <span className={event.entriesOpen ? "tl-pub-chip is-live" : "tl-pub-chip"}>
                      {event.entriesOpen ? t("events.openBadge") : t("events.entriesClosed")}
                    </span>
                  </div>
                  <Link className="tl-events-card-main" href={`/events/${event.tournamentId}`}>
                    <span className="tl-pub-title">{event.name}</span>
                    <span>{dateRange(event.dates)}</span>
                    <span>{VENUE_LABEL}</span>
                    <span>{enteredText(event.entered, t)}</span>
                  </Link>
                  {event.entriesOpen && (
                    <Link
                      className="tl-pub-action tl-events-card-enter"
                      href={`/enter/${event.tournamentId}`}
                    >
                      {t("events.enter")}
                      <span className="sr-only"> {event.name}</span>
                    </Link>
                  )}
                </article>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
