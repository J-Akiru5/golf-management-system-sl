"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { PlayerMap } from "@/components/player/PlayerMap";
import {
  type CourseHoles,
  type CourseHolesConfirmed,
  courseTotals,
  groupStartsAt,
  type PlayerStart,
  playerStartsAt,
  type StartHoleInfo,
} from "@/lib/course/course-explorer";
import { fmtTime } from "@/lib/format";
import { useI18n } from "@/lib/i18n/context";

export interface CourseExplorerProps {
  course: CourseHoles;
  startInfo: StartHoleInfo;
}

/**
 * Course Explorer v1, shared by the signed-in `/my/course` page and the guest `/course-guide` page.
 *
 * Only confirmed hole rows are shown: hole number, par, stroke index and the derived OUT/IN/Total
 * par, plus start-hole facts from published data. There are no yardages, no GPS and no external
 * tiles or scripts. Until the course data is confirmed and complete, the labelled illustration is
 * the only course content and no par, stroke index or yardage appears anywhere.
 *
 * A published map is rendered only when a `status = 'published'` map with verified data can
 * actually be read. No player or guest read path for `course_maps` exists yet, so the map section
 * is the honest empty panel; the illustrative routing is never placed beside verified numbers.
 */
export function CourseExplorer({ course, startInfo }: CourseExplorerProps) {
  const { t } = useI18n();

  if (course.status !== "confirmed") {
    return (
      <div
        className="ce ce-unconfirmed grid gap-4"
        data-testid="course-explorer"
        data-state="unconfirmed"
      >
        <p className="notice warn" role="note">
          {t("player.course.placeholder")}
        </p>
        <PlayerMap />
        <p className="hint m-0">{t("player.course.numbersOnly")}</p>
        <p className="hint m-0">
          <Link
            href="/pairings"
            className="inline-flex min-h-11 items-center font-semibold underline"
          >
            {t("player.app.openPairings")}
          </Link>
        </p>
      </div>
    );
  }

  return <ConfirmedCourse course={course} startInfo={startInfo} />;
}

function displayStartTime(time: string): string {
  return /^\d{1,2}:\d{2}/.test(time) ? fmtTime(time.slice(0, 5)) : time;
}

function ConfirmedCourse({
  course,
  startInfo,
}: {
  course: CourseHolesConfirmed;
  startInfo: StartHoleInfo;
}) {
  const { t } = useI18n();
  const baseId = useId();
  const holes = course.holes;
  const totals = courseTotals(holes);
  const firstPlayerStart = startInfo.playerStarts[0];
  const [selectedNumber, setSelectedNumber] = useState<number>(
    firstPlayerStart?.hole ?? holes[0]?.number ?? 1,
  );
  const selectedHole = holes.find((hole) => hole.number === selectedNumber) ?? holes[0];
  if (!selectedHole) return null;

  const listId = `${baseId}-list`;
  const detailId = `${baseId}-detail`;
  const mapId = `${baseId}-map`;

  const startTag = (hole: number) => {
    if (playerStartsAt(startInfo, hole).length > 0) {
      return <span className="ce-start-tag is-you">{t("golfer.course.yourStart")}</span>;
    }
    if (groupStartsAt(startInfo, hole) > 0) {
      return <span className="ce-start-tag">{t("golfer.course.startHoleMarker")}</span>;
    }
    return null;
  };

  return (
    <div className="ce grid gap-4" data-testid="course-explorer" data-state="confirmed">
      <p className="notice ok m-0" role="note">
        {t("golfer.course.verifiedNote")}
      </p>

      <section className="card ce-card grid gap-3" aria-labelledby={listId}>
        <h2 id={listId} className="ce-title">
          {t("golfer.course.holeList")}
        </h2>
        <div
          className="table-wrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          role="region"
          tabIndex={0}
          aria-label={t("golfer.course.tableCaption")}
        >
          <table className="ce-table">
            <caption className="sr-only">{t("golfer.course.tableCaption")}</caption>
            <thead>
              <tr>
                <th scope="col">{t("golfer.course.colHole")}</th>
                <th scope="col">{t("golfer.course.colPar")}</th>
                <th scope="col">{t("golfer.course.colSi")}</th>
              </tr>
            </thead>
            <tbody>
              {holes.map((hole) => (
                <tr key={hole.number}>
                  <th scope="row">
                    <span className="tnum">{hole.number}</span>
                    {startTag(hole.number)}
                  </th>
                  <td className="tnum">{hole.par}</td>
                  <td className="tnum">{hole.strokeIndex}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr data-testid="course-total-out">
                <th scope="row">{t("golfer.course.out")}</th>
                <td className="tnum">{totals.out}</td>
                <td aria-hidden="true">—</td>
              </tr>
              <tr data-testid="course-total-in">
                <th scope="row">{t("golfer.course.in")}</th>
                <td className="tnum">{totals.in}</td>
                <td aria-hidden="true">—</td>
              </tr>
              <tr data-testid="course-total-total">
                <th scope="row">{t("golfer.course.total")}</th>
                <td className="tnum">{totals.total}</td>
                <td aria-hidden="true">—</td>
              </tr>
            </tfoot>
          </table>
        </div>
        <p className="hint m-0">{t("golfer.course.yardagesNote")}</p>
      </section>

      <section className="card ce-card grid gap-3" aria-labelledby={detailId}>
        <h2 id={detailId} className="ce-title">
          {t("golfer.course.holeDetail")}
        </h2>
        <div className="hole-grid ce-hole-grid" role="group" aria-label={t("player.course.list")}>
          {holes.map((hole) => {
            const own = playerStartsAt(startInfo, hole.number).length > 0;
            const hasStart = groupStartsAt(startInfo, hole.number) > 0;
            const marker = own
              ? t("golfer.course.yourStart")
              : hasStart
                ? t("golfer.course.startHoleMarker")
                : null;
            const label = marker
              ? `${t("player.course.hole", { hole: hole.number })} · ${marker}`
              : t("player.course.hole", { hole: hole.number });
            return (
              <button
                key={hole.number}
                type="button"
                className={`hole-chip ce-hole-chip min-h-11 tnum${own ? " is-your-start" : ""}`}
                aria-pressed={selectedHole.number === hole.number}
                aria-label={label}
                onClick={() => setSelectedNumber(hole.number)}
              >
                {hole.number}
              </button>
            );
          })}
        </div>

        <div className="ce-detail" aria-live="polite" data-testid="course-hole-detail">
          <h3 className="ce-hole-title">
            {t("player.course.hole", { hole: selectedHole.number })}
          </h3>
          <dl className="ce-stats">
            <div className="ce-stat">
              <dt>{t("golfer.course.parLabel")}</dt>
              <dd>{selectedHole.par}</dd>
            </div>
            <div className="ce-stat">
              <dt>{t("golfer.course.strokeIndexLabel")}</dt>
              <dd>{selectedHole.strokeIndex}</dd>
            </div>
          </dl>
          <p className="ce-yardage-note">{t("golfer.course.yardagesNote")}</p>
          <StartHoleDetail startInfo={startInfo} hole={selectedHole.number} />
        </div>
      </section>

      <section
        className="card ce-card ce-map-empty grid gap-2"
        aria-labelledby={mapId}
        data-testid="course-map-panel"
      >
        <h2 id={mapId} className="ce-title">
          {t("golfer.course.mapHeading")}
        </h2>
        <p className="m-0">{t("golfer.course.mapNotPublished")}</p>
      </section>
    </div>
  );
}

function StartHoleDetail({ startInfo, hole }: { startInfo: StartHoleInfo; hole: number }) {
  const { t } = useI18n();
  const ownStarts = playerStartsAt(startInfo, hole);
  const groups = groupStartsAt(startInfo, hole);

  const when = (start: PlayerStart): string => {
    const parts: string[] = [];
    if (start.dayNumber !== null) parts.push(t("golfer.course.day", { day: start.dayNumber }));
    if (start.time !== null) parts.push(displayStartTime(start.time));
    return parts.join(" · ");
  };

  return (
    <div className="ce-start">
      <h4 className="ce-detail-label">{t("golfer.course.startingHole")}</h4>
      {ownStarts.map((start, index) => {
        const detail = when(start);
        return (
          <p key={`${start.hole}-${start.dayNumber ?? "x"}-${index}`} className="ce-your-start">
            <span>{t("golfer.course.yourStart")}</span>
            {detail !== "" && <span className="ce-start-when"> · {detail}</span>}
          </p>
        );
      })}
      {!startInfo.drawPublished ? (
        <p className="ce-start-line">{t("golfer.course.startsNotPublished")}</p>
      ) : groups > 0 ? (
        <p className="ce-start-line">
          {groups === 1
            ? t("golfer.course.publishedStartsOne")
            : t("golfer.course.publishedStartsMany", { count: groups })}
        </p>
      ) : (
        <p className="ce-start-line">{t("golfer.course.noStartHere")}</p>
      )}
    </div>
  );
}
