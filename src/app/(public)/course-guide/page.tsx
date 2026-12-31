import type { Metadata } from "next";
import Link from "next/link";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("golfer.tab.course") };
}

/**
 * Public guest course placeholder for T2.2 (Course Explorer). `/course` is the desk's course map,
 * so the guest guide lives at `/course-guide`; the guest shell sits in the public layout.
 */
export default async function PublicCourseGuidePage() {
  const { t } = await getI18n();
  return (
    <main className="public mobile-bar-space">
      <header className="public-head tl-pub-page-head">
        <p className="tl-pub-kicker">{t("golfer.tab.course")}</p>
        <h1 className="tl-pub-title">{t("golfer.placeholder.courseTitle")}</h1>
      </header>
      <section className="card grid gap-3" role="status">
        <p className="m-0">{t("golfer.placeholder.courseBody")}</p>
        <div className="flex flex-wrap gap-2">
          <Link href="/pairings" className="btn ghost no-underline">
            {t("player.app.openPairings")}
          </Link>
        </div>
      </section>
    </main>
  );
}
