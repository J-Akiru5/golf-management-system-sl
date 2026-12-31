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
import { isSupabaseConfigured } from "@/lib/supabase/env";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("golfer.course.title") };
}

function PublicCourseGuideView({
  kicker,
  title,
  courseName,
  course,
  startInfo,
}: {
  kicker: string;
  title: string;
  courseName: string | null;
  course: CourseHoles;
  startInfo: StartHoleInfo;
}) {
  return (
    <main className="public mobile-bar-space" data-testid="public-course-page">
      <header className="public-head tl-pub-page-head">
        <p className="tl-pub-kicker">{kicker}</p>
        <h1 className="tl-pub-title">{title}</h1>
        {courseName && <p className="tl-pub-intro">{courseName}</p>}
      </header>
      <CourseExplorer course={course} startInfo={startInfo} />
    </main>
  );
}

/**
 * Public guest Course Explorer. `/course` is the desk's course map, so the guest guide lives at
 * `/course-guide` inside the public shell and its mounted guest navigation.
 *
 * It shows the same verified read-only content as `/my/course` through the anonymous client: the
 * course name and holes only when `public_course_holes` reports the event's data confirmed and all
 * 18 holes valid, start holes only from the frozen published pairings, and no private fields. A
 * missing or failed RPC keeps the labelled illustration state.
 */
export default async function PublicCourseGuidePage() {
  const { t } = await getI18n();
  const kicker = t("golfer.tab.course");
  const title = t("golfer.course.title");

  if (!isSupabaseConfigured()) {
    return (
      <PublicCourseGuideView
        kicker={kicker}
        title={title}
        courseName={null}
        course={unconfirmedCourseHoles()}
        startInfo={EMPTY_START_INFO}
      />
    );
  }

  const [courseResult, pairingsResult, releaseResult] = await Promise.allSettled([
    readPublicCourseHoles(null),
    readPublicPairings(null),
    readPublicReleaseState(null),
  ]);
  const course =
    courseResult.status === "fulfilled" ? courseResult.value : unconfirmedCourseHoles();
  const pairingsData = pairingsResult.status === "fulfilled" ? pairingsResult.value : null;
  const release = releaseResult.status === "fulfilled" ? releaseResult.value : null;
  const groups = release?.pairings === false ? null : (pairingsData?.published?.groups ?? null);

  const startInfo = buildStartHoleInfo({
    groups,
    entryPublished: false,
    playerStarts: null,
  });

  return (
    <PublicCourseGuideView
      kicker={kicker}
      title={title}
      courseName={course.status === "confirmed" ? course.courseName : null}
      course={course}
      startInfo={startInfo}
    />
  );
}
