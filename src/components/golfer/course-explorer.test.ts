import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  type CourseHole,
  type CourseHoles,
  type CourseHolesConfirmed,
  type StartHoleInfo,
  unconfirmedCourseHoles,
} from "@/lib/course/course-explorer";
import { CourseExplorer } from "./CourseExplorer";

const PAR_PLACEHOLDERS = [4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 5];

const holes: CourseHole[] = PAR_PLACEHOLDERS.map((par, index) => ({
  number: index + 1,
  par,
  strokeIndex: index + 1,
}));

const confirmedCourse: CourseHolesConfirmed = {
  status: "confirmed",
  confirmed: true,
  tournamentId: "t-1",
  courseName: "Placeholder Course",
  holes,
};

const noStarts: StartHoleInfo = {
  drawPublished: false,
  startHoles: [],
  playerStarts: [],
};

function render(course: CourseHoles = confirmedCourse, startInfo: StartHoleInfo = noStarts) {
  return renderToStaticMarkup(createElement(CourseExplorer, { course, startInfo }));
}

const count = (html: string, needle: string) => html.split(needle).length - 1;

describe("CourseExplorer confirmed state", () => {
  it("renders all 18 holes with par, stroke index and derived totals", () => {
    const html = render();

    expect(html).toContain('data-state="confirmed"');
    expect(html).toContain("<table");
    expect(html).toContain("Hole list");
    expect(html).toContain("Par");
    expect(html).toContain("SI");

    const rowCount = count(html, "<tr>") - 1; // minus the header row
    expect(rowCount).toBeGreaterThanOrEqual(18);

    // The placeholder pars total 36 on the front nine and 37 on the back: 73 in all.
    expect(html).toMatch(/<tr data-testid="course-total-out">[\s\S]*?<td class="tnum">36<\/td>/);
    expect(html).toMatch(/<tr data-testid="course-total-in">[\s\S]*?<td class="tnum">37<\/td>/);
    expect(html).toMatch(/<tr data-testid="course-total-total">[\s\S]*?<td class="tnum">73<\/td>/);
    expect(html).toContain("Hole 1");
    expect(html).toContain("Par and stroke index come from the club");
  });

  it("shows the yardage note in the table and in the hole detail, with no yardage numbers", () => {
    const html = render();

    expect(count(html, "Yardages are not available yet.")).toBeGreaterThanOrEqual(2);
    expect(html).not.toMatch(/\byds\b|\byards\b/i);
    expect(html).not.toContain("433");
    expect(html).not.toMatch(/\bgps\b/i);
  });

  it("shows the honest map empty panel and never the illustration beside verified numbers", () => {
    const html = render();

    expect(html).toContain('data-testid="course-map-panel"');
    expect(html).toContain("Course map not published yet.");
    expect(html).not.toContain("Illustration only");
    expect(html).not.toContain("player-map");
    expect(html).not.toContain("<svg");
    expect(html).not.toContain("<img");
  });

  it("marks the player's own starting hole and the published start holes", () => {
    const html = render(confirmedCourse, {
      drawPublished: true,
      startHoles: [
        { hole: 1, groups: 2 },
        { hole: 10, groups: 1 },
      ],
      playerStarts: [{ hole: 10, dayNumber: 1, time: "07:00" }],
    });

    // The player's published start is the opening selection.
    expect(html).toContain("Hole 10");
    expect(html).toContain("Your group starts here");
    expect(html).toContain("Day 1");
    expect(html).toContain("7:00 AM");
    expect(html).toContain("1 published group starts here");
    expect(html).toContain("Starting hole");
    expect(count(html, "Your group starts here")).toBeGreaterThanOrEqual(2);
  });

  it("uses the plural published-group count", () => {
    const html = render(confirmedCourse, {
      drawPublished: true,
      startHoles: [{ hole: 1, groups: 2 }],
      playerStarts: [],
    });

    // Hole 1 opens the detail when there is no player start.
    expect(html).toContain("Hole 1");
    expect(html).toContain("2 published groups start here");
  });

  it("says start holes are not published when no draw is available", () => {
    const html = render();

    expect(html).toContain("Start holes are not published yet.");
    expect(html).not.toContain("Your group starts here");
  });

  it("says no published group starts on a hole without a start when the draw is published", () => {
    const html = render(confirmedCourse, {
      drawPublished: true,
      startHoles: [{ hole: 10, groups: 1 }],
      playerStarts: [],
    });

    expect(html).toContain("Hole 1");
    expect(html).toContain("No published group starts on this hole.");
    expect(html).toContain("Starting hole");
  });

  it("gives every hole button a 44px minimum and an accessible name", () => {
    const html = render();
    expect(count(html, "min-h-11")).toBeGreaterThanOrEqual(18);
    expect(html).toContain('aria-label="Hole 1"');
    expect(html).toContain('aria-pressed="true"');
  });
});

describe("CourseExplorer unconfirmed state", () => {
  it("keeps the labelled illustration and renders no par, stroke index or yardage", () => {
    const html = render(unconfirmedCourseHoles());

    expect(html).toContain('data-state="unconfirmed"');
    expect(html).toContain("Illustration only");
    expect(html).toContain("player-map");
    expect(html).toContain("Hole numbers only. Par and stroke index are not confirmed yet.");
    expect(html).not.toContain("<table");
    expect(html).not.toContain("Stroke index</");
    expect(html).not.toContain("Yardages are not available yet.");
    expect(html).not.toContain("Course map not published yet.");
    expect(html).not.toContain("course-total-");
    expect(html).not.toMatch(/\byds\b|\byards\b/i);
  });
});
