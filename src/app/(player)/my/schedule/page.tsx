import type { Metadata } from "next";
import { FlightPanel } from "@/components/golfer/FlightPanel";
import { ScheduleTabs } from "@/components/golfer/ScheduleTabs";
import { TournamentDraw } from "@/components/golfer/TournamentDraw";
import { HeldNotice } from "@/components/public/HeldNotice";
import { fmtDateLabel, fmtRange } from "@/lib/data/labels";
import { toPublicPairings } from "@/lib/data/public";
import {
  readPublicPairings,
  readPublicProgramme,
  readPublicReleaseState,
} from "@/lib/data/supabase/public-cache";
import type { PublicPairings, PublicPlayerProfile } from "@/lib/data/types";
import { getI18n } from "@/lib/i18n/server";
import type { Translate } from "@/lib/i18n/t";
import { manilaToday, nextUp } from "@/lib/player/dashboard";
import { demoPairings, demoPortalState } from "@/lib/player/demo";
import {
  loadPortal,
  type PortalEntry,
  type PortalState,
  portalErrorMessage,
} from "@/lib/player/portal";
import { type ScheduleEntry, toScheduleEntry } from "@/lib/player/schedule";
import { signedInClient } from "@/lib/player/session";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("golfer.schedule.title") };
}

export const dynamic = "force-dynamic";

type DrawState = "ready" | "held" | "unavailable" | "not-published";

/**
 * The demo build has no accounts. The sample player and draw are the existing demo fixtures, with
 * the sample player put in the sample's first group so the flight card, partners and draw line up;
 * the screen says it is sample data.
 */
function demoSchedule(
  rawEntry: PortalEntry | null,
  player: PortalState["player"],
): { entry: ScheduleEntry | null; pairings: PublicPairings } {
  const base = demoPairings();
  const first = base.groups[0];
  if (!rawEntry || !first) {
    return { entry: rawEntry ? toScheduleEntry(rawEntry) : null, pairings: base };
  }
  const start = rawEntry.start
    ? { ...rawEntry.start, dayNumber: 1, hole: first.startHole, time: first.time }
    : null;
  const entry = toScheduleEntry({
    ...rawEntry,
    start,
    starts: start ? [start] : [],
  });
  const pairings: PublicPairings = {
    ...base,
    groups: base.groups.map((group, index) =>
      index === 0 && player
        ? {
            ...group,
            players: [{ id: player.id, name: player.name, photoPath: null }, ...group.players],
          }
        : group,
    ),
  };
  return { entry, pairings };
}

function DrawFallback({
  title,
  body,
  actionLabel,
}: {
  title: string;
  body: string;
  actionLabel: string;
}) {
  return (
    <section className="card gs-empty" role="status" data-testid="schedule-draw-empty-state">
      <h2 className="gs-section-title">{title}</h2>
      <p className="hint">{body}</p>
      <a href="/my/schedule" className="btn ghost justify-self-start no-underline">
        {actionLabel}
      </a>
    </section>
  );
}

function ScheduleScreen({
  t,
  entry,
  player,
  pairings,
  programmePlayers,
  skippedRows = 0,
  drawState,
  demo = false,
  today,
}: {
  t: Translate;
  entry: ScheduleEntry | null;
  player: { id: string; name: string } | null;
  pairings: PublicPairings | null;
  programmePlayers: readonly PublicPlayerProfile[] | null;
  skippedRows?: number;
  drawState: DrawState;
  demo?: boolean;
  today: string;
}) {
  const eventName = entry?.eventName ?? t("golfer.schedule.title");
  // Only these two identity fields cross to the client components; the portal's NGAP id and the
  // rest of the record stay on the server.
  const clientPlayer = player ? { id: player.id, name: player.name } : null;
  const drawPanel =
    drawState === "held" ? (
      <HeldNotice testId="schedule-draw-held" />
    ) : drawState === "ready" && pairings ? (
      <TournamentDraw
        pairings={pairings}
        today={today}
        you={clientPlayer}
        skippedRows={skippedRows}
      />
    ) : (
      <DrawFallback
        title={
          drawState === "unavailable"
            ? t("golfer.schedule.drawFailedTitle")
            : t("golfer.schedule.drawNotOutTitle")
        }
        body={
          drawState === "unavailable"
            ? t("golfer.schedule.drawFailedBody")
            : t("golfer.schedule.drawNotOutBody")
        }
        actionLabel={t("golfer.schedule.retry")}
      />
    );

  return (
    <div className="player-page player-column grid gap-4">
      <header className="grid gap-1">
        <p className="overline">{t("golfer.schedule.overline")}</p>
        <h1 className="font-serif text-[28px] leading-8 font-semibold">{eventName}</h1>
      </header>

      {demo && (
        <p className="notice" role="note">
          {t("golfer.schedule.demoNotice")}
        </p>
      )}

      <ScheduleTabs
        ariaLabel={t("golfer.schedule.tabsLabel")}
        tabs={[
          {
            id: "flight",
            label: t("golfer.schedule.tabFlight"),
            panel: (
              <FlightPanel
                entry={entry}
                player={clientPlayer}
                pairings={drawState === "ready" ? pairings : null}
                programmePlayers={programmePlayers}
                // The published event and portal payloads carry no venue or address field yet.
                // Passing null makes the Directions action honestly disabled until one exists.
                venue={null}
                today={today}
              />
            ),
          },
          {
            id: "draw",
            label: t("golfer.schedule.tabDraw"),
            panel: drawPanel,
          },
        ]}
      />
    </div>
  );
}

export default async function PlayerSchedulePage() {
  const { t } = await getI18n();
  const today = manilaToday();

  if (!isSupabaseConfigured()) {
    const state = demoPortalState();
    const rawEntry = state.entries[0] ?? null;
    const demo = demoSchedule(rawEntry, state.player);
    return (
      <ScheduleScreen
        t={t}
        entry={demo.entry}
        player={state.player}
        pairings={demo.pairings}
        programmePlayers={null}
        drawState="ready"
        demo
        today={today}
      />
    );
  }

  const client = await signedInClient("/my/schedule");
  let state: PortalState;
  try {
    state = await loadPortal(client);
  } catch (error) {
    return (
      <div className="player-page player-column grid gap-4">
        <header className="grid gap-1">
          <p className="overline">{t("golfer.schedule.overline")}</p>
          <h1 className="font-serif text-[28px] leading-8 font-semibold">
            {t("golfer.schedule.title")}
          </h1>
        </header>
        <p className="notice bad" role="alert">
          {portalErrorMessage(error, t)}
        </p>
        <a href="/my/schedule" className="btn ghost justify-self-start no-underline">
          {t("golfer.schedule.retry")}
        </a>
      </div>
    );
  }

  const rawEntry = nextUp(state.entries, today)?.entry ?? state.entries[0] ?? null;
  const entry = rawEntry ? toScheduleEntry(rawEntry) : null;
  const tournamentId = rawEntry?.tournamentId ?? null;

  const [pairingsResult, programmeResult, releaseResult] = await Promise.allSettled([
    readPublicPairings(tournamentId),
    readPublicProgramme(tournamentId),
    readPublicReleaseState(tournamentId),
  ]);
  const pairingsData = pairingsResult.status === "fulfilled" ? pairingsResult.value : null;
  const pairingsFailed = pairingsResult.status === "rejected";
  const programme = programmeResult.status === "fulfilled" ? programmeResult.value : null;
  const release = releaseResult.status === "fulfilled" ? releaseResult.value : null;

  const published = pairingsData?.published ?? null;
  const dates = pairingsData?.days.length
    ? pairingsData.days.map((day) => day.playDate)
    : pairingsData
      ? [pairingsData.date]
      : [];
  const dateLabel = dates.length > 1 ? fmtRange(dates) : fmtDateLabel(dates);
  const pairings =
    pairingsData && published
      ? toPublicPairings({
          published,
          tournamentName: pairingsData.name,
          dateLabel,
          startFormat: pairingsData.startFormat,
          firstTeeTime: pairingsData.firstTeeTime,
          photoByPlayerId: pairingsData.photoByPlayerId,
        })
      : null;
  const held = release?.pairings === false;
  const drawState: DrawState = held
    ? "held"
    : pairingsFailed
      ? "unavailable"
      : pairings
        ? "ready"
        : "not-published";

  return (
    <ScheduleScreen
      t={t}
      entry={entry}
      player={state.player}
      pairings={pairings}
      programmePlayers={programme?.players ?? null}
      skippedRows={pairingsData?.skippedRows ?? 0}
      drawState={drawState}
      today={today}
    />
  );
}
