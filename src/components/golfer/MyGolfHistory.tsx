import { ChevronLeft, ChevronRight, History } from "lucide-react";
import Link from "next/link";
import { shortDate } from "@/lib/format";
import type { Translate } from "@/lib/i18n/t";
import type { MyGolfHistoryCard, MyGolfHistoryEvent } from "@/lib/player/my-golf";
import { dateRange } from "@/lib/public/highlights";

/**
 * Tournament History: the signed-in player's own portal events, with real facts only.
 *
 * Each event shows its name, dates and the published cards the portal carries for it. An event
 * without a published card says so plainly instead of inventing a score; pick-up and incomplete
 * cards never show a gross total they did not earn. The only link out is the existing published
 * card view.
 */
function HistoryCardRow({ t, card }: { t: Translate; card: MyGolfHistoryCard }) {
  const figures: string[] = [];
  if (card.grossStrokes !== null) {
    figures.push(t("golfer.history.gross", { gross: card.grossStrokes }));
  } else {
    figures.push(
      card.hasPickups ? t("golfer.history.pickupCard") : t("golfer.history.incompleteCard"),
    );
  }
  if (card.grossPoints !== null) {
    figures.push(t("golfer.history.points", { points: card.grossPoints }));
  }
  const date = shortDate(card.playDate);

  return (
    <li className="mg-card-row" data-testid="my-golf-history-card">
      <span className="mg-card-day">
        {t("golfer.history.day", { day: card.dayNumber })}
        {date && <span className="mg-card-date"> · {date}</span>}
      </span>
      <span className="mg-card-figures">{figures.join(" · ")}</span>
    </li>
  );
}

export function MyGolfHistory({
  t,
  events,
  demo = false,
}: {
  t: Translate;
  events: readonly MyGolfHistoryEvent[];
  demo?: boolean;
}) {
  return (
    <div className="player-page mg" data-testid="my-golf-history">
      <header className="mg-head">
        <Link href="/my/profile" className="pf-back">
          <ChevronLeft className="size-4" aria-hidden="true" />
          {t("golfer.history.back")}
        </Link>
        <p className="overline">{t("golfer.profile.eyebrow")}</p>
        <h1 className="mg-page-title">{t("golfer.history.title")}</h1>
        <p className="mg-page-sub">{t("golfer.history.subtitle")}</p>
      </header>

      {demo && (
        <p className="notice" role="status">
          {t("golfer.profile.demoNotice")}
        </p>
      )}

      {events.length === 0 ? (
        <section
          className="mg-empty"
          aria-labelledby="my-golf-history-empty-h"
          data-testid="my-golf-history-empty"
        >
          <History className="mg-empty-icon" aria-hidden="true" />
          <h2 id="my-golf-history-empty-h" className="mg-empty-title">
            {t("golfer.history.emptyTitle")}
          </h2>
          <p className="mg-empty-body">{t("golfer.history.emptyBody")}</p>
          <Link href="/events?view=open" className="mg-event-link">
            {t("golfer.history.emptyAction")}
            <ChevronRight className="size-4" aria-hidden="true" />
          </Link>
        </section>
      ) : (
        <section className="mg-section" aria-labelledby="my-golf-history-list-h">
          <h2 id="my-golf-history-list-h" className="mg-section-title">
            {t("golfer.history.listTitle")}
          </h2>
          <ul className="mg-history-list">
            {events.map((event) => (
              <li key={event.id}>
                <article className="mg-event" data-testid="my-golf-history-event">
                  <div className="mg-event-head">
                    <h3 className="mg-event-name">{event.eventName}</h3>
                    <p className="mg-event-dates">
                      {event.dates.length > 0 ? dateRange(event.dates) : t("golfer.home.datesTbc")}
                    </p>
                  </div>
                  {event.cards.length === 0 ? (
                    <p className="mg-event-status" data-testid="my-golf-history-no-result">
                      {t("golfer.history.noResult")}
                    </p>
                  ) : (
                    <>
                      <ul className="mg-card-list" aria-label={t("golfer.history.cardsLabel")}>
                        {event.cards.map((card) => (
                          <HistoryCardRow key={card.roundId} t={t} card={card} />
                        ))}
                      </ul>
                      <Link href="/my/card" className="mg-event-link">
                        {t("golfer.history.openCard")}
                        <ChevronRight className="size-4" aria-hidden="true" />
                      </Link>
                    </>
                  )}
                </article>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
