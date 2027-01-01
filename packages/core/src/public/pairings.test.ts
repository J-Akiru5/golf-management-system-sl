import { describe, expect, it } from "vitest";
import { openingPairingDay, pairingsForDay, parsePublicPairings } from "./pairings";

const baseRow = {
  tournament_id: "tournament-1",
  tournament_name: "24th Bamboo Tee",
  play_date: "2026-11-12",
  start_format: "shotgun",
  first_tee_time: "06:30:00",
  published_at: "2026-11-10T10:00:00Z",
  version: 3,
  group_number: 1,
  day_number: 1,
  day_label: "Day 1",
  wave: "A",
  start_hole: 1,
  tee_time: "06:30:00",
  flight_name: "Class A",
  player_id: "player-1",
  player_name: "Antonio Alcantara",
  photo_path: null,
};

describe("parsePublicPairings", () => {
  it("groups rows by day and group, ordering days and groups", () => {
    const parsed = parsePublicPairings([
      { ...baseRow, group_number: 2, start_hole: 10, player_name: "Ben Tan", player_id: "p2" },
      { ...baseRow, player_name: "Ana Reyes", player_id: "p1" },
      { ...baseRow, player_name: "Cora Lim", player_id: "p3" },
    ]);

    expect(parsed?.tournamentId).toBe("tournament-1");
    expect(parsed?.tournamentName).toBe("24th Bamboo Tee");
    expect(parsed?.startFormat).toBe("shotgun");
    expect(parsed?.firstTeeTime).toBe("06:30");
    expect(parsed?.publishedAt).toBe("2026-11-10T10:00:00Z");
    expect(parsed?.version).toBe(3);
    expect(parsed?.skippedRows).toBe(0);
    expect(parsed?.days).toHaveLength(1);
    expect(parsed?.days[0]?.groups.map((group) => group.number)).toEqual([1, 2]);
    expect(parsed?.days[0]?.groups[0]?.players).toEqual([
      { id: "p1", name: "ANA REYES", photoPath: null },
      { id: "p3", name: "CORA LIM", photoPath: null },
    ]);
    expect(parsed?.groups).toHaveLength(2);
  });

  it("keeps two days' group number one apart, each with its own label and date", () => {
    const parsed = parsePublicPairings([
      baseRow,
      {
        ...baseRow,
        group_number: 1,
        day_number: 2,
        day_label: "Day 2",
        play_date: "2026-11-13",
        start_hole: 10,
        player_name: "Elena Tan",
        player_id: "p4",
      },
    ]);
    expect(parsed?.days.map((day) => day.dayNumber)).toEqual([1, 2]);
    expect(parsed?.days[1]).toMatchObject({ label: "Day 2", playDate: "2026-11-13" });
    expect(parsed?.days[1]?.groups[0]?.number).toBe(1);
    expect(parsed?.days[1]?.groups[0]?.players[0]?.name).toBe("ELENA TAN");
    expect(parsed?.groups.map((group) => [group.number, group.startHole])).toEqual([
      [1, 1],
      [1, 10],
    ]);
  });

  it("treats an old response without day columns as day one", () => {
    const { day_number: _day, day_label: _label, ...legacy } = baseRow;
    const parsed = parsePublicPairings([legacy]);
    expect(parsed?.days).toEqual([
      {
        dayNumber: 1,
        label: "Day 1",
        playDate: "2026-11-12",
        groups: [
          {
            number: 1,
            startHole: 1,
            time: "06:30",
            wave: "A",
            flight: "Class A",
            players: [{ id: "player-1", name: "ANTONIO ALCANTARA", photoPath: null }],
          },
        ],
      },
    ]);
  });

  it("skips incomplete, contradictory or malformed rows and counts them, never guessing", () => {
    const parsed = parsePublicPairings([
      baseRow,
      // Same group, disagreeing start hole: skipped.
      { ...baseRow, start_hole: 10, player_name: "Wrong Hole" },
      // Missing player name: skipped.
      { ...baseRow, group_number: 2, player_name: null },
      // Missing published_at: skipped.
      { ...baseRow, group_number: 3, published_at: null },
      // Invalid clock: skipped.
      { ...baseRow, group_number: 4, tee_time: "99:00" },
      // Invalid start hole: skipped.
      { ...baseRow, group_number: 5, start_hole: 19 },
      // Not an object: skipped.
      "nonsense",
      // Empty group placeholder: ignored silently.
      {
        ...baseRow,
        group_number: null,
        start_hole: null,
        tee_time: null,
        flight_name: null,
        player_name: null,
      },
    ]);
    expect(parsed?.groups).toHaveLength(1);
    expect(parsed?.groups[0]?.players.map((player) => player.name)).toEqual(["ANTONIO ALCANTARA"]);
    expect(parsed?.skippedRows).toBe(6);
  });

  it("ignores placeholder rows with no group and no other data without counting them", () => {
    const parsed = parsePublicPairings([
      baseRow,
      {
        ...baseRow,
        group_number: null,
        start_hole: null,
        tee_time: null,
        flight_name: null,
        player_name: null,
      },
    ]);
    expect(parsed?.skippedRows).toBe(0);
  });

  it("returns null for empty, malformed or unusable payloads", () => {
    expect(parsePublicPairings(null)).toBeNull();
    expect(parsePublicPairings(undefined)).toBeNull();
    expect(parsePublicPairings([])).toBeNull();
    expect(parsePublicPairings({})).toBeNull();
    expect(parsePublicPairings("rows")).toBeNull();
    expect(parsePublicPairings([{ ...baseRow, player_name: null }])).toBeNull();
    expect(parsePublicPairings([{ ...baseRow, group_number: null }])).toBeNull();
    expect(parsePublicPairings([{ ...baseRow, start_format: "unknown" }])).toBeNull();
    expect(parsePublicPairings([{ ...baseRow, play_date: "2026-02-30" }])).toBeNull();
  });

  it("returns null when one response mixes two events or publications", () => {
    expect(
      parsePublicPairings([baseRow, { ...baseRow, group_number: 2, tournament_id: "other" }]),
    ).toBeNull();
    expect(
      parsePublicPairings([
        baseRow,
        { ...baseRow, group_number: 2, tournament_name: "Other event" },
      ]),
    ).toBeNull();
    expect(
      parsePublicPairings([
        baseRow,
        { ...baseRow, group_number: 2, published_at: "2026-11-11T10:00:00Z" },
      ]),
    ).toBeNull();
  });

  it("copies only allow-listed public player fields", () => {
    const parsed = parsePublicPairings([
      {
        ...baseRow,
        photo_path: "public/ana.jpg",
        birthdate: "1972-05-04",
        phone: "+63 917 000 0000",
        email: "ana@example.test",
      },
    ]);
    expect(parsed?.groups[0]?.players[0]).toEqual({
      id: "player-1",
      name: "ANTONIO ALCANTARA",
      photoPath: "public/ana.jpg",
    });
    const serialised = JSON.stringify(parsed);
    expect(serialised).not.toContain("birthdate");
    expect(serialised).not.toContain("phone");
    expect(serialised).not.toContain("ana@example.test");
  });

  it("accepts two-tee and normalises a single-digit hour clock", () => {
    const parsed = parsePublicPairings([
      { ...baseRow, start_format: "two_tee", first_tee_time: "7:00", tee_time: "07:12:00" },
    ]);
    expect(parsed?.startFormat).toBe("two_tee");
    expect(parsed?.firstTeeTime).toBe("07:00");
    expect(parsed?.groups[0]?.time).toBe("07:12");
  });
});

describe("pairing day helpers", () => {
  it("opens on today when present, otherwise the first published day", () => {
    const days = [
      { dayNumber: 1, playDate: "2026-11-12" },
      { dayNumber: 2, playDate: "2026-11-13" },
    ];
    expect(openingPairingDay(days, "2026-11-13")).toBe(2);
    expect(openingPairingDay(days, "2026-12-01")).toBe(1);
    expect(openingPairingDay(days, "not-a-day")).toBe(1);
    expect(openingPairingDay([], "2026-11-12")).toBeNull();
  });

  it("returns only the requested day, or null when it is absent", () => {
    const parsed = parsePublicPairings([
      baseRow,
      {
        ...baseRow,
        day_number: 2,
        day_label: "Day 2",
        play_date: "2026-11-13",
        group_number: 1,
      },
    ])!;
    expect(pairingsForDay(parsed, 2)?.label).toBe("Day 2");
    expect(pairingsForDay(parsed, 3)).toBeNull();
  });
});
