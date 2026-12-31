import Link from "next/link";
import { redirect } from "next/navigation";
import { GolferHome } from "@/components/golfer/GolferHome";
import { readPublicPairings } from "@/lib/data/supabase/public-cache";
import { getI18n } from "@/lib/i18n/server";
import type { Translate } from "@/lib/i18n/t";
import { claimPlayerRecord } from "@/lib/player/actions";
import { activeRoundFor } from "@/lib/player/active-round";
import { claimMessage } from "@/lib/player/claim";
import { manilaToday } from "@/lib/player/dashboard";
import { demoGroupMates, demoPortalState } from "@/lib/player/demo";
import { type FlightPartner, flightPartners, homeEntry, manilaHour } from "@/lib/player/home";
import {
  loadPortal,
  type PortalEntry,
  type PortalState,
  portalErrorMessage,
} from "@/lib/player/portal";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: t("golfer.home.metaTitle") };
}

/** The claim codes the page can be sent back with, in the reader's language. */
const claimNotice = (t: Translate, code: string): { tone: "ok" | "bad"; text: string } | null => {
  if (code === "linked") return { tone: "ok", text: t("player.claim.linked") };
  if (code === "start") return null;
  if (code === "not_ready") return { tone: "bad", text: t("player.claim.notReady") };
  if (code === "failed") return { tone: "bad", text: t("player.claim.failed") };
  const message = claimMessage(t, code);
  return message ? { tone: "bad", text: message } : null;
};

/**
 * Linking a record, without making the NGAP number look like the only door.
 *
 * The account's own verified email is tried first with one tap. The NGAP and birthdate route stays
 * available underneath, in a disclosure the player opens only if they need it. Nothing here gates
 * the rest of the player app: pairings, the board and the course stay open.
 */
function ClaimCard({
  t,
  notice,
  defaultNgap,
}: {
  t: Translate;
  notice: string | null;
  /** Carried by a scorecard's QR code, so the form opens with the number already in it. */
  defaultNgap: string;
}) {
  return (
    <section className="card grid gap-4" aria-labelledby="claim-h" data-help="my-claim">
      <div className="grid gap-1">
        <h2 id="claim-h" className="text-[19px]">
          {t("player.claim.heading")}
        </h2>
        <p className="hint">{t("player.claim.notLinked")}</p>
      </div>

      {notice && (
        <p className="notice bad" role="alert">
          {notice}
        </p>
      )}

      {/* The account's own verified email is the first proof: no NGAP number needed when the club
          already holds that address on the record. The database does the match and refuses a shared
          address rather than guessing. */}
      <form action={claimPlayerRecord} className="grid gap-2">
        <button type="submit" className="btn min-h-12 w-full">
          {t("player.claim.emailSubmit")}
        </button>
        <p className="hint">{t("player.claim.emailBody")}</p>
      </form>

      <details className="claim-more border-t border-line pt-3">
        <summary className="flex min-h-11 cursor-pointer items-center text-[14px] font-semibold">
          {t("player.claim.orNgap")}
        </summary>
        <form action={claimPlayerRecord} className="mt-3 grid gap-3">
          <label className="field">
            <span>{t("player.claim.ngapId")}</span>
            <input
              name="ngapId"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              className="text-[16px]"
              defaultValue={defaultNgap}
            />
          </label>
          <label className="field">
            <span>{t("player.claim.birthdate")}</span>
            <input name="birthdate" type="date" autoComplete="bday" className="text-[16px]" />
          </label>
          <p className="hint">{t("player.claim.help")}</p>
          <button type="submit" className="btn ghost min-h-12 w-full justify-center">
            {t("player.claim.submit")}
          </button>
        </form>
      </details>
    </section>
  );
}

/** The group around the player, from the same published pairings a guest can open. */
async function loadPartners(
  pairings: Promise<Awaited<ReturnType<typeof readPublicPairings>>>,
  entry: PortalEntry | null,
  player: { id: string; name: string } | null,
): Promise<FlightPartner[]> {
  if (!entry?.start || !player || !entry.start.time || entry.start.hole === null) return [];
  const data = await pairings;
  if (!data?.published) return [];
  return flightPartners(
    data.published.groups,
    {
      name: player.name,
      id: player.id,
      time: entry.start.time,
      hole: entry.start.hole,
    },
    data.photoByPlayerId,
  );
}

/** Sample partners for the demo build: fictional names, labelled as sample data by the page. */
function demoPartners(): FlightPartner[] {
  return demoGroupMates().map((name) => ({ name, photoPath: null, role: null }));
}

export default async function MyTournamentPage({
  searchParams,
}: {
  searchParams: Promise<{ claim?: string; ngap?: string; demo?: string }>;
}) {
  const { t } = await getI18n();
  const params = await searchParams;
  const code = params.claim ?? "";
  // A printed card's QR code carries the NGAP number, so the claim form opens with it filled in.
  const defaultNgap = (params.ngap ?? "").replace(/[^0-9A-Za-z-]/g, "").slice(0, 40);
  const parsedNotice = code ? claimNotice(t, code) : null;
  const notice = parsedNotice?.tone === "bad" ? parsedNotice.text : null;
  const linkedMessage = parsedNotice?.tone === "ok" ? parsedNotice.text : null;
  const now = new Date();
  const today = manilaToday(now);
  const hour = manilaHour(now);

  if (!isSupabaseConfigured()) {
    // `?demo=unlinked` shows the screen before the club has linked a record. Demo builds only:
    // with Supabase configured the normal signed-in path runs and this block is never reached.
    if (params.demo === "unlinked") {
      const { demoUnlinkedState } = await import("@/components/player/desktop/demo-data");
      return (
        <GolferHome
          t={t}
          state={demoUnlinkedState}
          today={today}
          hour={hour}
          activeRound={false}
          partners={[]}
          linkedMessage={linkedMessage}
          demo
        >
          <ClaimCard t={t} notice={notice} defaultNgap={defaultNgap} />
        </GolferHome>
      );
    }

    // The demo build is what the owner reviews, so it gets the same Home as a signed-in player,
    // with fictional sample data and the sample-data notice.
    const state = demoPortalState(now);
    const entry = homeEntry(state, today);
    return (
      <GolferHome
        t={t}
        state={state}
        today={today}
        hour={hour}
        activeRound={activeRoundFor(state.entries, today) !== null}
        partners={entry ? demoPartners() : []}
        demo
      />
    );
  }

  const client = await createSupabaseServerClient();
  // Started here so the public group read runs alongside the session check and the portal read
  // instead of after them. A failure is silent: it only costs the partner names on Home.
  const pairings = readPublicPairings().catch(() => null);
  const { data: user } = await client.auth.getUser();
  if (!user.user) {
    redirect("/login?next=%2Fmy&error=sign_in_required");
  }

  let state: PortalState;
  try {
    state = await loadPortal(client);
  } catch (error) {
    return (
      <div className="player-page grid gap-4" data-help="my-entry">
        <h1 className="font-serif text-[28px] leading-8 font-semibold">
          {t("golfer.home.metaTitle")}
        </h1>
        <p className="notice bad" role="alert">
          {portalErrorMessage(error, t)}
        </p>
        <Link href="/my" className="btn ghost justify-self-start no-underline">
          {t("pairings.retry")}
        </Link>
      </div>
    );
  }

  if (!state.linked || !state.player) {
    // Not linked is not a locked door. The player pages stay open and say what is missing; only
    // the entries wait for the club to link the record.
    return (
      <GolferHome
        t={t}
        state={state}
        today={today}
        hour={hour}
        activeRound={false}
        partners={[]}
        linkedMessage={linkedMessage}
      >
        <ClaimCard t={t} notice={notice} defaultNgap={defaultNgap} />
      </GolferHome>
    );
  }

  const entry = homeEntry(state, today);
  const partners = await loadPartners(pairings, entry, state.player);
  const activeRound = activeRoundFor(state.entries, today) !== null;

  return (
    <GolferHome
      t={t}
      state={state}
      today={today}
      hour={hour}
      activeRound={activeRound}
      partners={partners}
      notice={notice}
      linkedMessage={linkedMessage}
    />
  );
}
