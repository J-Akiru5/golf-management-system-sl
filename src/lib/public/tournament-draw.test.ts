import { describe, expect, it } from "vitest";
import type { PublicPairings } from "@/lib/data/types";
import { drawDays, drawSections, openingDrawDay } from "./tournament-draw";

const multiDay: PublicPairings = {
  tournamentName: "Bamboo Tee",
  dateLabel: "12 to 15 November",
  startFormat: "shotgun",
  firstTeeTime: "06:30",
  groups: [
    // Group order is deliberately out of order: the sections sort by start time and hole.
    {
      number: 2,
      startHole: 10,
      time: "06:42",
      flight: "Flight B",
      dayNumber: 1,
      dayLabel: "Day 1",
      playDate: "2026-11-12",
      players: [
        { id: "p2", name: "BENJAMIN BAUTISTA", photoPath: null },
        { id: "p3", name: "CARLOS CASTILLO", photoPath: null },
      ],
    },
    {
      number: 1,
      startHole: 1,
      time: "06:42",
      flight: "Flight A",
      dayNumber: 1,
      dayLabel: "Day 1",
      playDate: "2026-11-12",
      players: [
        { id: "p1", name: "ANTONIO ALCANTARA", photoPath: null },
        { id: "p4", name: "FELIPE MARQUEZ", photoPath: null },
      ],
    },
    {
      number: 3,
      startHole: 10,
      time: "12:42",
      flight: "Flight C",
      dayNumber: 1,
      dayLabel: "Day 1",
      playDate: "2026-11-12",
      players: [{ id: "p5", name: "GLORIA RAMOS", photoPath: null }],
    },
    {
      number: 1,
      startHole: 1,
      time: "06:30",
      flight: "Flight A",
      dayNumber: 2,
      dayLabel: "Day 2",
      playDate: "2026-11-13",
      players: [{ id: "p6", name: "DAY TWO PLAYER", photoPath: null }],
    },
  ],
  days: [
    {
      dayNumber: 1,
      label: "Day 1",
      playDate: "2026-11-12",
      groups: [
        {
          number: 2,
          startHole: 10,
          time: "06:42",
          flight: "Flight B",
          dayNumber: 1,
          dayLabel: "Day 1",
          playDate: "2026-11-12",
          players: [
            { id: "p2", name: "BENJAMIN BAUTISTA", photoPath: null },
            { id: "p3", name: "CARLOS CASTILLO", photoPath: null },
          ],
        },
        {
          number: 1,
          startHole: 1,
          time: "06:42",
          flight: "Flight A",
          dayNumber: 1,
          dayLabel: "Day 1",
          playDate: "2026-11-12",
          players: [
            { id: "p1", name: "ANTONIO ALCANTARA", photoPath: null },
            { id: "p4", name: "FELIPE MARQUEZ", photoPath: null },
          ],
        },
        {
          number: 3,
          startHole: 10,
          time: "12:42",
          flight: "Flight C",
          dayNumber: 1,
          dayLabel: "Day 1",
          playDate: "2026-11-12",
          players: [{ id: "p5", name: "GLORIA RAMOS", photoPath: null }],
        },
      ],
    },
    {
      dayNumber: 2,
      label: "Day 2",
      playDate: "2026-11-13",
      groups: [
        {
          number: 1,
          startHole: 1,
          time: "06:30",
          flight: "Flight A",
          dayNumber: 2,
          dayLabel: "Day 2",
          playDate: "2026-11-13",
          players: [{ id: "p6", name: "DAY TWO PLAYER", photoPath: null }],
        },
      ],
    },
  ],
};

describe("tournament draw", () => {
  it("lists the snapshot's days in order, with one fallback day for old snapshots", () => {
    expect(drawDays(multiDay).map((day) => day.dayNumber)).toEqual([1, 2]);
    const legacy: PublicPairings = {
      tournamentName: "Old snapshot",
      dateLabel: "12 November 2026",
      startFormat: "shotgun",
      firstTeeTime: "06:30",
      groups: [
        {
          number: 1,
          startHole: 1,
          time: "06:30",
          flight: "Flight A",
          players: [{ id: null, name: "PLAYER ONE", photoPath: null }],
        },
      ],
    };
    expect(drawDays(legacy)).toHaveLength(1);
    expect(drawDays(legacy)[0]).toMatchObject({ dayNumber: 1, label: "", playDate: "" });
    expect(drawDays({ ...legacy, groups: [] })).toEqual([]);
  });

  it("opens on today when present, otherwise the first published day", () => {
    const days = drawDays(multiDay);
    expect(openingDrawDay(days, "2026-11-13")).toBe(2);
    expect(openingDrawDay(days, "2026-11-10")).toBe(1);
    expect(openingDrawDay([], "2026-11-10")).toBeNull();
  });

  it("groups a day by AM/PM session and orders groups by start time, hole and number", () => {
    const sections = drawSections(multiDay, { dayNumber: 1 });
    expect(sections.map((section) => section.session)).toEqual(["AM", "PM"]);
    const am = sections[0];
    expect(am?.groups.map((group) => `${group.time}-${group.startHole}-${group.number}`)).toEqual([
      "06:30-1-1",
      "06:30-10-2",
    ]);
    expect(am?.groups.map((group) => group.flight)).toEqual(["Flight A", "Flight B"]);
    const pm = sections[1];
    expect(pm?.groups).toHaveLength(1);
    expect(pm?.groups[0]).toMatchObject({
      number: 3,
      startHole: 10,
      time: "12:30",
      storedTime: "12:42",
    });
  });

  it("keeps an unconfirmed start in its own TBC bucket instead of inventing a time", () => {
    const draw: PublicPairings = {
      tournamentName: "Bamboo Tee",
      dateLabel: "12 November 2026",
      startFormat: "two_tee",
      firstTeeTime: "06:30",
      groups: [
        {
          number: 1,
          startHole: 1,
          time: "",
          flight: "Flight A",
          players: [{ id: "p1", name: "ANTONIO ALCANTARA", photoPath: null }],
        },
      ],
    };
    const sections = drawSections(draw, { dayNumber: 1 });
    expect(sections).toHaveLength(1);
    expect(sections[0]?.session).toBe("TBC");
    expect(sections[0]?.groups[0]).toMatchObject({ time: "", storedTime: "" });
  });

  it("marks the signed-in player's own group by id or name, without changing the player list", () => {
    const sections = drawSections(multiDay, {
      dayNumber: 1,
      you: { id: "p1", name: "Antonio Alcantara" },
    });
    const groups = sections.flatMap((section) => section.groups);
    const own = groups.find((group) => group.isOwn);
    expect(own?.number).toBe(1);
    expect(own?.players.map((player) => [player.name, player.isYou])).toEqual([
      ["ANTONIO ALCANTARA", true],
      ["FELIPE MARQUEZ", false],
    ]);
    const byName = drawSections(multiDay, {
      dayNumber: 1,
      you: { id: null, name: "Gloria Ramos" },
    });
    expect(byName[1]?.groups[0]?.isOwn).toBe(true);
  });

  it("returns nothing for an unknown day and only the asked-for day's groups", () => {
    const day2 = drawSections(multiDay, { dayNumber: 2 });
    expect(day2.flatMap((section) => section.groups).map((group) => group.key)).toEqual(["2-1"]);
    const unknown = drawSections(multiDay, { dayNumber: 99 });
    expect(unknown.flatMap((section) => section.groups).map((group) => group.dayNumber)).toEqual([
      1, 1, 1,
    ]);
  });
});
