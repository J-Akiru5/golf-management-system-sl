import { describe, expect, it } from "vitest";
import { parsePublicProgramme, programmeDates } from "./programme";

describe("parsePublicProgramme", () => {
  it("accepts the database projection, including the event header, and normalises its values", () => {
    const out = parsePublicProgramme({
      tournamentId: "t-1",
      name: "  24th Bamboo Tee  ",
      venue: "  Iloilo Golf and Country Club  ",
      date: "2026-11-12",
      days: [
        {
          dayNumber: 2,
          label: "Day 2",
          playDate: "2026-11-13",
          startTime: "07:00:00",
          players: [
            { name: "  Maria Santos ", teeTime: "12:30:00", startHole: 10, confirmed: true },
            { name: "Antonio Alcantara", teeTime: "06:30:00", startHole: 1, confirmed: false },
          ],
        },
      ],
      players: [
        {
          id: "p-2",
          name: "Maria Santos",
          homeCourse: "IGCC",
          index: "8.2",
          category: "Ladies",
          flight: "Ladies A",
        },
        { name: "Antonio Alcantara", homeCourse: null, index: null, category: null, flight: null },
      ],
      rulesOfPlay: "  Local rules apply.  ",
    });

    expect(out?.tournamentId).toBe("t-1");
    expect(out?.name).toBe("24th Bamboo Tee");
    expect(out?.venue).toBe("Iloilo Golf and Country Club");
    expect(out?.date).toBe("2026-11-12");
    expect(out?.days[0]?.startTime).toBe("07:00");
    // The unconfirmed row keeps the player but loses the tentative time and hole.
    expect(out?.days[0]?.players).toEqual([
      { name: "MARIA SANTOS", teeTime: "12:30", startHole: 10, confirmed: true },
      { name: "ANTONIO ALCANTARA", teeTime: null, startHole: null, confirmed: false },
    ]);
    expect(out?.players[0]).toEqual({
      id: null,
      name: "ANTONIO ALCANTARA",
      homeCourse: null,
      index: null,
      category: null,
      flight: null,
    });
    expect(out?.players[1]?.id).toBe("p-2");
    expect(out?.players[1]?.index).toBe(8.2);
    expect(out?.rulesOfPlay).toBe("Local rules apply.");
  });

  it("sorts days and players deterministically", () => {
    const out = parsePublicProgramme({
      days: [
        {
          dayNumber: 2,
          label: "Day 2",
          playDate: "2026-11-13",
          startTime: null,
          players: [{ name: "Zoe", teeTime: null, startHole: null, confirmed: false }],
        },
        {
          dayNumber: 1,
          label: "Day 1",
          playDate: "2026-11-12",
          startTime: null,
          players: [
            { name: "Zoe", teeTime: "06:30", startHole: 1, confirmed: true },
            { name: "Amy", teeTime: "06:30", startHole: 2, confirmed: true },
          ],
        },
      ],
      players: [{ name: "Zoe" }, { name: "Amy" }],
    });
    expect(out?.days.map((day) => day.dayNumber)).toEqual([1, 2]);
    expect(out?.days[0]?.players.map((player) => player.name)).toEqual(["AMY", "ZOE"]);
    expect(out?.players.map((player) => player.name)).toEqual(["AMY", "ZOE"]);
  });

  it("withholds a tee time, hole or confirmed flag unless the literal boolean is true", () => {
    const out = parsePublicProgramme({
      days: [
        {
          dayNumber: 1,
          label: "Day 1",
          playDate: "2026-11-12",
          startTime: null,
          players: [
            { name: "Ana", teeTime: "06:30", startHole: 1, confirmed: "true" },
            { name: "Ben", teeTime: "06:30", startHole: 19, confirmed: true },
            { name: "Cat", teeTime: "not-a-time", startHole: 1, confirmed: true },
          ],
        },
      ],
      players: [],
    });
    // Only the literal boolean true with a readable time confirms a tee time. An out-of-range
    // start hole is withheld while the confirmed time stays; a bad time clears the confirmation.
    expect(out?.days[0]?.players).toEqual([
      { name: "BEN", teeTime: "06:30", startHole: null, confirmed: true },
      { name: "ANA", teeTime: null, startHole: null, confirmed: false },
      { name: "CAT", teeTime: null, startHole: null, confirmed: false },
    ]);
  });

  it("returns null for malformed or missing responses", () => {
    expect(parsePublicProgramme(null)).toBeNull();
    expect(parsePublicProgramme(undefined)).toBeNull();
    expect(parsePublicProgramme([])).toBeNull();
    expect(parsePublicProgramme("nope")).toBeNull();
    expect(parsePublicProgramme({ days: [], players: "nope" })).toBeNull();
    expect(parsePublicProgramme({ days: "nope", players: [] })).toBeNull();
    expect(parsePublicProgramme({ days: [{ dayNumber: 1 }], players: [] })).toBeNull();
    expect(
      parsePublicProgramme({
        days: [{ dayNumber: 1, label: "Day 1", playDate: "2026-11-12", players: "x" }],
        players: [],
      }),
    ).toBeNull();
    expect(
      parsePublicProgramme({
        days: [
          {
            dayNumber: 1,
            label: "Day 1",
            playDate: "2026-11-12",
            players: [{ name: "   " }],
          },
        ],
        players: [],
      }),
    ).toBeNull();
    expect(parsePublicProgramme({ days: [{ dayNumber: 0 }], players: [] })).toBeNull();
  });

  it("treats a held or older payload with missing sections as empty, not as an error", () => {
    expect(parsePublicProgramme({})).toEqual({
      tournamentId: null,
      name: null,
      venue: null,
      date: null,
      days: [],
      players: [],
      rulesOfPlay: null,
    });
    expect(parsePublicProgramme({ rulesOfPlay: "Local rules apply." })).toEqual({
      tournamentId: null,
      name: null,
      venue: null,
      date: null,
      days: [],
      players: [],
      rulesOfPlay: "Local rules apply.",
    });
    // An unconfirmed event with no dates or name is still a valid, empty programme.
    expect(parsePublicProgramme({ days: [], players: [], rulesOfPlay: "   " })).toEqual({
      tournamentId: null,
      name: null,
      venue: null,
      date: null,
      days: [],
      players: [],
      rulesOfPlay: null,
    });
    expect(parsePublicProgramme({ date: "not-a-date" })?.date).toBeNull();
  });

  it("keeps a trimmed venue string and treats missing, blank or non-string venues as null", () => {
    const base = { days: [], players: [] };
    expect(parsePublicProgramme({ ...base, venue: "  Sample Golf Club  " })?.venue).toBe(
      "Sample Golf Club",
    );
    expect(parsePublicProgramme({ ...base, venue: "   " })?.venue).toBeNull();
    expect(parsePublicProgramme({ ...base, venue: 42 })?.venue).toBeNull();
    expect(parsePublicProgramme({ ...base, venue: true })?.venue).toBeNull();
    expect(parsePublicProgramme({ ...base, venue: { name: "Club" } })?.venue).toBeNull();
    expect(parsePublicProgramme({ ...base, venue: ["Club"] })?.venue).toBeNull();
    expect(parsePublicProgramme({ ...base, venue: null })?.venue).toBeNull();
    expect(parsePublicProgramme(base)?.venue).toBeNull();
  });

  it("drops unknown/private fields instead of passing them through", () => {
    const out = parsePublicProgramme({
      tournamentId: "t-1",
      name: "Bamboo Tee",
      date: "2026-11-12",
      days: [],
      players: [
        {
          id: "p-1",
          name: "Ana",
          birthdate: "1972-05-04",
          email: "ana@example.test",
          phone: "+63 917 000 0000",
          photoPath: "private/photo.jpg",
        },
      ],
      rulesOfPlay: null,
    });
    expect(out?.players[0]).toEqual({
      id: "p-1",
      name: "ANA",
      homeCourse: null,
      index: null,
      category: null,
      flight: null,
    });
    const serialised = JSON.stringify(out);
    expect(serialised).not.toContain("birthdate");
    expect(serialised).not.toContain("ana@example.test");
    expect(serialised).not.toContain("private/photo.jpg");
  });
});

describe("programmeDates", () => {
  it("collects unique valid day dates, else the single event date", () => {
    expect(
      programmeDates({
        date: "2026-11-12",
        days: [
          { dayNumber: 2, label: "Day 2", playDate: "2026-11-13", startTime: null, players: [] },
          { dayNumber: 1, label: "Day 1", playDate: "2026-11-12", startTime: null, players: [] },
          { dayNumber: 3, label: "Day 3", playDate: "bad-date", startTime: null, players: [] },
          { dayNumber: 4, label: "Day 4", playDate: "2026-11-12", startTime: null, players: [] },
        ],
      }),
    ).toEqual(["2026-11-12", "2026-11-13"]);
    expect(
      programmeDates({
        date: "2026-11-12",
        days: [{ dayNumber: 1, label: "Day 1", playDate: "", startTime: null, players: [] }],
      }),
    ).toEqual(["2026-11-12"]);
    expect(programmeDates({ date: "nope", days: [] })).toEqual([]);
  });
});
