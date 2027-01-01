/**
 * Tests for the laptop local host (scripts/local-host.mjs). Node built-ins only:
 *
 *   node --test scripts/local-host.test.mjs
 *
 * Starts the host on an ephemeral port with a temporary SQLite file, checks /health, every
 * supported public RPC payload shape, unknown functions, malformed bodies, CORS and seed
 * idempotency/reset.
 */
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { request as httpRequest } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, test } from "node:test";
import {
  DEFAULT_DB_PATH,
  SERVICE_NAME,
  SUPPORTED_RPCS,
  getDatabaseCounts,
  openLocalDatabase,
  seedSampleDatabase,
  startLocalHost,
} from "./local-host.mjs";

const EXPECTED_COUNTS = {
  events: 1,
  players: 6,
  registrations: 6,
  pairings_groups: 3,
  pairings_players: 6,
  team_leaderboard_rounds: 1,
  team_leaderboard_rows: 6,
  course_holes: 18,
  release_state: 1,
};

describe("local host", () => {
  let host;
  let tempDir;
  let dbPath;

  async function callRpc(fn, body = {}, init = {}) {
    const response = await fetch(`${host.url}/rest/v1/rpc/${fn}`, {
      method: "POST",
      headers: {
        apikey: "local-host-key",
        Authorization: "Bearer local-host-key",
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(init.headers ?? {}),
      },
      body: init.rawBody ?? JSON.stringify(body),
    });
    const text = await response.text();
    let json;
    try {
      json = JSON.parse(text);
    } catch {
      json = undefined;
    }
    return { response, text, json };
  }

  before(async () => {
    tempDir = mkdtempSync(join(tmpdir(), "teeline-local-host-"));
    dbPath = join(tempDir, "teeline.db");
    host = await startLocalHost({
      dbPath,
      port: 0,
      bind: "127.0.0.1",
      quiet: true,
    });
  });

  after(async () => {
    if (host) await host.close();
    if (tempDir) rmSync(tempDir, { recursive: true, force: true });
  });

  test("starts on an ephemeral port with a temp database and default path is under .local-host", () => {
    assert.ok(host.port > 0);
    assert.equal(host.url, `http://127.0.0.1:${host.port}`);
    assert.equal(host.dbPath, dbPath);
    assert.equal(existsSync(dbPath), true);
    assert.equal(DEFAULT_DB_PATH.endsWith(join(".local-host", "teeline.db")), true);
  });

  test("GET /health returns service, database and sample counts with CORS", async () => {
    const response = await fetch(`${host.url}/health`);
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type") ?? "", /application\/json/);
    assert.equal(response.headers.get("access-control-allow-origin"), "*");

    const body = await response.json();
    assert.equal(body.ok, true);
    assert.equal(body.service, SERVICE_NAME);
    assert.equal(body.sample, true);
    assert.equal(body.database, dbPath);
    assert.deepEqual(body.counts, EXPECTED_COUNTS);
    assert.deepEqual(body.rpcs, [...SUPPORTED_RPCS]);
    assert.ok(Array.isArray(body.rpcs));
  });

  test("public_programme returns the sample event, day, six players and rules", async () => {
    const { response, json } = await callRpc("public_programme", { p_tournament: null });
    assert.equal(response.status, 200);
    assert.equal(json.tournamentId, "sample-club-championship");
    assert.equal(json.name, "Sample Club Championship");
    assert.equal(json.venue, "Sample Golf Club");
    assert.equal(json.date, "2027-02-13");
    assert.match(json.rulesOfPlay, /^Sample rules of play/);
    assert.equal(json.sample, true);

    assert.equal(json.days.length, 1);
    const day = json.days[0];
    assert.equal(day.dayNumber, 1);
    assert.equal(day.label, "Day 1");
    assert.equal(day.playDate, "2027-02-13");
    assert.equal(day.startTime, "07:00");
    assert.deepEqual(
      day.players.map((player) => [
        player.name,
        player.teeTime,
        player.startHole,
        player.confirmed,
      ]),
      [
        ["Sample Player A", "07:00", 1, true],
        ["Sample Player B", "07:00", 1, true],
        ["Sample Player C", "07:08", 1, true],
        ["Sample Player D", "07:08", 1, true],
        ["Sample Player E", "07:16", 10, true],
        ["Sample Player F", "07:16", 10, true],
      ],
    );

    assert.equal(json.players.length, 6);
    assert.deepEqual(
      json.players.map((player) => player.id),
      ["sample-p1", "sample-p2", "sample-p3", "sample-p4", "sample-p5", "sample-p6"],
    );
    for (const player of json.players) {
      assert.equal(player.category, "Sample");
      assert.equal(player.homeCourse, "Sample Golf Club");
      assert.equal(player.index, null);
      assert.match(player.name, /^Sample Player [A-F]$/);
    }
    assert.equal(json.players.find((player) => player.id === "sample-p1").flight, "Class A");
    assert.equal(json.players.find((player) => player.id === "sample-p6").flight, "Class B");
    assert.doesNotMatch(JSON.stringify(json), /IGCC|Iloilo/i);
  });

  test("public_showcase_events returns the featured sample event with fixture flags", async () => {
    const { response, json } = await callRpc("public_showcase_events");
    assert.equal(response.status, 200);
    assert.ok(Array.isArray(json));
    assert.equal(json.length, 1);
    const [event] = json;
    assert.deepEqual(event, {
      tournamentId: "sample-club-championship",
      name: "Sample Club Championship",
      venue: "Sample Golf Club",
      dates: ["2027-02-13"],
      startFormat: "two_tee",
      firstTeeTime: "07:00",
      cutOffDate: "2027-02-06",
      entriesOpen: true,
      featured: true,
      entered: 6,
      finished: false,
      sample: true,
    });
  });

  test("public_events returns the sample event with the public_events shape", async () => {
    const { response, json } = await callRpc("public_events", {});
    assert.equal(response.status, 200);
    assert.ok(Array.isArray(json));
    assert.equal(json.length, 1);
    const [event] = json;
    assert.deepEqual(event, {
      tournamentId: "sample-club-championship",
      name: "Sample Club Championship",
      venue: "Sample Golf Club",
      dates: ["2027-02-13"],
      startFormat: "two_tee",
      firstTeeTime: "07:00",
      cutOffDate: "2027-02-06",
      entriesOpen: true,
      entered: 6,
      sample: true,
    });
    assert.equal("featured" in event, false);
    assert.equal("finished" in event, false);
  });

  test("public_open_events returns the open sample event with the open_events shape", async () => {
    const { response, json } = await callRpc("public_open_events", {});
    assert.equal(response.status, 200);
    assert.ok(Array.isArray(json));
    assert.equal(json.length, 1);
    const [event] = json;
    assert.deepEqual(event, {
      tournamentId: "sample-club-championship",
      name: "Sample Club Championship",
      venue: "Sample Golf Club",
      dates: ["2027-02-13"],
      startFormat: "two_tee",
      firstTeeTime: "07:00",
      cutOffDate: "2027-02-06",
      entered: 6,
      sample: true,
    });
    assert.equal("entriesOpen" in event, false);
  });

  test("venue is read from the sample_venue setting, trimmed, and null when blank", async () => {
    const statement = host.db.prepare("SELECT value FROM settings WHERE key = 'sample_venue'");
    const original = statement.get()?.value ?? "Sample Golf Club";
    const update = host.db.prepare("UPDATE settings SET value = ? WHERE key = 'sample_venue'");
    try {
      update.run("  Trimmed Golf Club  ");
      const programme = await callRpc("public_programme", { p_tournament: null });
      assert.equal(programme.json.venue, "Trimmed Golf Club");
      const showcase = await callRpc("public_showcase_events");
      assert.equal(showcase.json[0].venue, "Trimmed Golf Club");
      const events = await callRpc("public_events", {});
      assert.equal(events.json[0].venue, "Trimmed Golf Club");
      const open = await callRpc("public_open_events", {});
      assert.equal(open.json[0].venue, "Trimmed Golf Club");

      update.run("   ");
      const blankProgramme = await callRpc("public_programme", { p_tournament: null });
      assert.equal(blankProgramme.json.venue, null);
      const blankShowcase = await callRpc("public_showcase_events");
      assert.equal(blankShowcase.json[0].venue, null);
      const blankEvents = await callRpc("public_events", {});
      assert.equal(blankEvents.json[0].venue, null);
      const blankOpen = await callRpc("public_open_events", {});
      assert.equal(blankOpen.json[0].venue, null);
    } finally {
      update.run(original);
    }
  });

  test("public_pairings_by_day returns six rows for one day, three two-player groups", async () => {
    const { response, json } = await callRpc("public_pairings_by_day", { p_tournament: null });
    assert.equal(response.status, 200);
    assert.ok(Array.isArray(json));
    assert.equal(json.length, 6);

    for (const row of json) {
      assert.equal(row.tournament_id, "sample-club-championship");
      assert.equal(row.tournament_name, "Sample Club Championship");
      assert.equal(row.play_date, "2027-02-13");
      assert.equal(row.start_format, "two_tee");
      assert.equal(row.first_tee_time, "07:00:00");
      assert.equal(row.published_at, "2027-02-10T09:00:00Z");
      assert.equal(row.version, 1);
      assert.equal(row.day_number, 1);
      assert.equal(row.day_label, "Day 1");
      assert.equal(row.wave, null);
      assert.equal(row.photo_path, null);
      assert.equal(row.sample, true);
    }

    const byGroup = new Map();
    for (const row of json) {
      const entry = byGroup.get(row.group_number) ?? [];
      entry.push(row);
      byGroup.set(row.group_number, entry);
    }
    assert.deepEqual([...byGroup.keys()].sort(), [1, 2, 3]);
    const summary = [...byGroup.values()].map((rows) => [
      rows[0].group_number,
      rows[0].start_hole,
      rows[0].tee_time,
      rows[0].flight_name,
      rows.map((row) => row.player_name),
    ]);
    assert.deepEqual(summary, [
      [1, 1, "07:00:00", "Class A", ["Sample Player A", "Sample Player B"]],
      [2, 1, "07:08:00", "Class A", ["Sample Player C", "Sample Player D"]],
      [3, 10, "07:16:00", "Class B", ["Sample Player E", "Sample Player F"]],
    ]);
  });

  test("public_pairings returns the older shape without day columns", async () => {
    const { response, json } = await callRpc("public_pairings", { p_tournament: null });
    assert.equal(response.status, 200);
    assert.ok(Array.isArray(json));
    assert.equal(json.length, 6);
    assert.equal("day_number" in json[0], false);
    assert.equal("day_label" in json[0], false);
    assert.equal(json[0].group_number, 1);
    assert.equal(json[0].start_hole, 1);
    assert.equal(json[0].tee_time, "07:00:00");
    assert.equal(json[0].player_name, "Sample Player A");
    assert.equal(json[0].tournament_name, "Sample Club Championship");
    assert.equal(json[0].sample, true);
  });

  test("public_release_state returns all six surfaces released for the sample event", async () => {
    const { response, json } = await callRpc("public_release_state", { p_tournament: null });
    assert.equal(response.status, 200);
    assert.deepEqual(json, {
      tournamentId: "sample-club-championship",
      pairings: true,
      teeTimes: true,
      roster: true,
      leaderboard: true,
      photos: true,
      rules: true,
      sample: true,
    });
  });

  test("public_team_leaderboard returns one final round and three sample pairs", async () => {
    const { response, json } = await callRpc("public_team_leaderboard", { p_tournament: null });
    assert.equal(response.status, 200);
    assert.equal(json.tournamentId, "sample-club-championship");
    assert.equal(json.eventName, "Sample Club Championship");
    assert.equal(json.sample, true);
    assert.deepEqual(json.tieBreak, {
      name: "Sample tie-break",
      procedure: "Sample countback on the last nine holes.",
      version: "1",
    });
    assert.deepEqual(json.rounds, [
      {
        roundId: "sample-round-1",
        dayNumber: 1,
        playDate: "2027-02-13",
        state: "final",
        version: 1,
        publishedAt: "2027-02-13T13:00:00Z",
      },
    ]);
    assert.equal(json.rows.length, 6);
    const playerA = json.rows.find((row) => row.playerId === "sample-p1");
    assert.deepEqual(playerA, {
      roundId: "sample-round-1",
      dayNumber: 1,
      playDate: "2027-02-13",
      state: "final",
      version: 1,
      publishedAt: "2027-02-13T13:00:00Z",
      playerId: "sample-p1",
      playerName: "Sample Player A",
      side: "member",
      flightName: "Class A",
      categoryName: "Sample",
      pairNumber: 1,
      pairKey: "sample-pair-1",
      grossStrokes: 78,
      netStrokes: 70,
      grossPoints: 16,
      netPoints: 22,
      holesCounted: 18,
      holesTotal: 18,
      parTotal: 72,
    });
    assert.equal(json.rows.every((row) => row.holesCounted === 18 && row.parTotal === 72), true);

    const pairNetPoints = new Map();
    for (const row of json.rows) {
      pairNetPoints.set(
        row.pairKey,
        (pairNetPoints.get(row.pairKey) ?? 0) + row.netPoints,
      );
    }
    assert.deepEqual([...pairNetPoints.entries()], [
      ["sample-pair-1", 42],
      ["sample-pair-2", 37],
      ["sample-pair-3", 33],
    ]);
  });

  test("public_course_holes returns 18 placeholder holes labelled as sample", async () => {
    const { response, json } = await callRpc("public_course_holes", { p_tournament: null });
    assert.equal(response.status, 200);
    assert.equal(json.tournamentId, "sample-club-championship");
    assert.equal(json.courseName, "Sample Course (placeholder values)");
    assert.equal(json.confirmed, true);
    assert.equal(json.sample, true);
    assert.equal(json.holes.length, 18);
    assert.deepEqual(json.holes[0], { number: 1, par: 4, strokeIndex: 1 });
    assert.deepEqual(json.holes[17], { number: 18, par: 4, strokeIndex: 18 });
    for (const [index, hole] of json.holes.entries()) {
      assert.equal(hole.number, index + 1);
      assert.equal(hole.par, 4);
      assert.equal(hole.strokeIndex, index + 1);
    }
  });

  test("every advertised RPC answers 200 with JSON", async () => {
    for (const fn of SUPPORTED_RPCS) {
      const { response, text, json } = await callRpc(fn, { p_tournament: null });
      assert.equal(response.status, 200, `${fn} should return 200`);
      assert.match(response.headers.get("content-type") ?? "", /application\/json/);
      assert.notEqual(json, undefined, `${fn} should return JSON: ${text.slice(0, 120)}`);
      assert.equal(response.headers.get("access-control-allow-origin"), "*");
    }
  });

  test("explicit p_tournament works on POST and GET; unknown id mirrors SQL empty results", async () => {
    const post = await callRpc("public_programme", { p_tournament: "sample-club-championship" });
    assert.equal(post.response.status, 200);
    assert.equal(post.json.name, "Sample Club Championship");

    const getResponse = await fetch(
      `${host.url}/rest/v1/rpc/public_release_state?p_tournament=sample-club-championship`,
    );
    assert.equal(getResponse.status, 200);
    assert.equal((await getResponse.json()).tournamentId, "sample-club-championship");

    const unknownProgramme = await callRpc("public_programme", { p_tournament: "no-such-event" });
    assert.equal(unknownProgramme.response.status, 200);
    assert.equal(unknownProgramme.text, "null");

    const unknownPairings = await callRpc("public_pairings_by_day", {
      p_tournament: "no-such-event",
    });
    assert.equal(unknownPairings.response.status, 200);
    assert.deepEqual(unknownPairings.json, []);

    const unknownCourse = await callRpc("public_course_holes", { p_tournament: "no-such-event" });
    assert.equal(unknownCourse.response.status, 200);
    assert.deepEqual(unknownCourse.json, {
      tournamentId: null,
      courseName: null,
      confirmed: false,
      holes: [],
      sample: true,
    });
  });

  test("unknown RPC returns 404 JSON with a missing-function code", async () => {
    const { response, json } = await callRpc("public_not_a_real_function", {});
    assert.equal(response.status, 404);
    assert.equal(response.headers.get("access-control-allow-origin"), "*");
    assert.equal(json.code, "PGRST202");
    assert.match(json.message, /Could not find the function public\.public_not_a_real_function/);
  });

  test("malformed bodies return 400 JSON without a stack trace", async () => {
    const invalidJson = await callRpc("public_programme", {}, { rawBody: "{not json" });
    assert.equal(invalidJson.response.status, 400);
    assert.equal(invalidJson.json.code, "LOCAL_HOST_BAD_REQUEST");
    assert.match(invalidJson.json.message, /valid JSON/);
    assert.equal("stack" in invalidJson.json, false);
    assert.doesNotMatch(invalidJson.text, /at Object|at async|\.mjs:/);

    const arrayBody = await callRpc("public_programme", {}, { rawBody: "[]" });
    assert.equal(arrayBody.response.status, 400);
    assert.match(arrayBody.json.message, /JSON object/);

    const badArg = await callRpc("public_programme", { p_tournament: { nope: true } });
    assert.equal(badArg.response.status, 400);
    assert.match(badArg.json.message, /p_tournament/);
  });

  test("OPTIONS preflight (including OPTIONS *) returns 204 with CORS headers", async () => {
    const preflight = await fetch(`${host.url}/rest/v1/rpc/public_programme`, {
      method: "OPTIONS",
      headers: {
        Origin: "http://localhost:8081",
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "apikey, authorization, content-type",
      },
    });
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get("access-control-allow-origin"), "*");
    assert.match(preflight.headers.get("access-control-allow-methods") ?? "", /POST/);
    assert.match(preflight.headers.get("access-control-allow-headers") ?? "", /apikey/i);
    assert.match(preflight.headers.get("access-control-allow-headers") ?? "", /authorization/i);
    assert.equal(await preflight.text(), "");

    const wildcard = await new Promise((resolveRequest, rejectRequest) => {
      const req = httpRequest(
        { host: "127.0.0.1", port: host.port, method: "OPTIONS", path: "*" },
        (res) => {
          res.resume();
          res.on("end", () => resolveRequest(res));
        },
      );
      req.on("error", rejectRequest);
      req.end();
    });
    assert.equal(wildcard.statusCode, 204);
    assert.equal(wildcard.headers["access-control-allow-origin"], "*");
    assert.match(wildcard.headers["access-control-allow-methods"] ?? "", /OPTIONS/);
  });

  test("seed is idempotent across reopening and repeated seeding; reset restores sample counts", () => {
    const idempotentPath = join(tempDir, "idempotent.db");
    const first = openLocalDatabase(idempotentPath);
    try {
      assert.deepEqual(getDatabaseCounts(first), EXPECTED_COUNTS);
      seedSampleDatabase(first);
      seedSampleDatabase(first);
      assert.deepEqual(getDatabaseCounts(first), EXPECTED_COUNTS);
    } finally {
      first.close();
    }

    const reopened = openLocalDatabase(idempotentPath);
    try {
      assert.deepEqual(getDatabaseCounts(reopened), EXPECTED_COUNTS);
      reopened
        .prepare("INSERT INTO players (id, full_name) VALUES (?, ?)")
        .run("manual-player", "Manual Player");
      assert.equal(getDatabaseCounts(reopened).players, 7);
    } finally {
      reopened.close();
    }

    const reset = openLocalDatabase(idempotentPath, { reset: true });
    try {
      assert.deepEqual(getDatabaseCounts(reset), EXPECTED_COUNTS);
      assert.equal(
        reset.prepare("SELECT COUNT(*) AS count FROM players WHERE id = ?").get("manual-player")
          .count,
        0,
      );
    } finally {
      reset.close();
    }
  });
});
