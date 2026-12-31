import type { Metadata } from "next";
import { CourseExplorer } from "@/components/golfer/CourseExplorer";
import {
  buildStartHoleInfo,
  type CourseHoles,
  EMPTY_START_INFO,
  type StartHoleInfo,
  unconfirmedCourseHoles,
} from "@/lib/course/course-explorer";
import {
  readPublicCourseHoles,
  readPublicPairings,
  readPublicReleaseState,
} from "@/lib/data/supabase/public-cache";
import { getI18n } from "@/lib/i18n/server";
import { manilaToday, nextUp } from "@/lib/player/dashboard";
import { loadPortal, type PortalState } from "@/lib/player/portal";
import { signedInClient } from "@/lib/player/session";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("player.course.title") };
}

function CoursePageBody({
  title,
  overline,
  course,
  startInfo,
}: {
  title: string;
  overline: string;
  course: CourseHoles;
  startInfo: StartHoleInfo;
}) {
  return (
    <div className="player-page player-column grid gap-4" data-testid="player-course-page">
      <header className="grid gap-1">
        <p className="overline">{overline}</p>
        <h1 className="font-serif text-[30px] leading-9 font-semibold">{title}</h1>
      </header>
      <CourseExplorer course={course} startInfo={startInfo} />
    </div>
  );
}

/**
 * Course Explorer for signed-in players.
 *
 * Verified holes come only from the additive `public_course_holes` RPC, which answers with par and
 * stroke index only while the event confirms its course data and all 18 holes are valid. The
 * player's own starting hole comes from their published portal start (frozen published snapshot),
 * and the public start holes come from the public pairings. When the RPC is missing or unreachable
 * the page falls back to the labelled illustration state, never to guessed numbers.
 */
export default async function PlayerCoursePage() {
  const { t } = await getI18n();
  const title = t("player.course.title");

  // The demo build has no accounts and no verified course data: keep the labelled illustration.
  if (!isSupabaseConfigured()) {
    return (
      <CoursePageBody
        title={title}
        overline={t("player.course.subtitle")}
        course={unconfirmedCourseHoles()}
        startInfo={EMPTY_START_INFO}
      />
    );
  }

  const client = await signedInClient("/my/course");
  const today = manilaToday();

  let portal: PortalState | null = null;
  try {
    portal = await loadPortal(client);
  } catch {
    // A failed portal read costs the player's own start marker only. The course itself is public
    // verified data and the page still loads from the current event.
    portal = null;
  }

  const entry = portal ? (nextUp(portal.entries, today)?.entry ?? portal.entries[0] ?? null) : null;
  const tournamentId = entry?.tournamentId || null;

  const [courseResult, pairingsResult, releaseResult] = await Promise.allSettled([
    readPublicCourseHoles(tournamentId),
    readPublicPairings(tournamentId),
    readPublicReleaseState(tournamentId),
  ]);
  const course =
    courseResult.status === "fulfilled" ? courseResult.value : unconfirmedCourseHoles(tournamentId);
  const pairingsData = pairingsResult.status === "fulfilled" ? pairingsResult.value : null;
  const release = releaseResult.status === "fulfilled" ? releaseResult.value : null;
  const groups = release?.pairings === false ? null : (pairingsData?.published?.groups ?? null);

  const startInfo = buildStartHoleInfo({
    groups,
    entryPublished: entry?.published === true,
    playerStarts: entry?.starts ?? null,
  });

  return (
    <CoursePageBody
      title={title}
      overline={course.status === "confirmed" ? course.courseName : t("player.course.subtitle")}
      course={course}
      startInfo={startInfo}
    />
  );
}
