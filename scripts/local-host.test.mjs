/**
 * Tests for the laptop local host (scripts/local-host.mjs). Node built-ins only:
 *
 *   node --test scripts/local-host.test.mjs
 *
 * Starts the host on an ephemeral port with a temporary SQLite file, checks /health, every
 * supported public RPC payload shape, unknown functions, malformed bodies, CORS and seed
 * idempotency/reset. A second suite covers the local sample personal flow: login/logout,
 * bearer sessions, /local/me profile and entry, the personal scorecard API, player isolation,
 * validation, persistence across restart and reset.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { request as httpRequest } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, test } from "node:test";
import {
  DEFAULT_DB_PATH,
  LOCAL_SAMPLE_ACCOUNTS,
  SERVICE_NAME,
  SESSION_TTL_DAYS,
  SUPPORTED_RPCS,
  getDatabaseCounts,
  getLocalCounts,
  hashLocalPin,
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

describe("local personal flow (sample accounts and scorecard API)", () => {
  let host;
  let tempDir;
  let dbPath;
  let tokenA;
  let tokenB;
  let tokenUnregistered;
  let unregisteredPlayerId;

  function emptyScorecard() {
    return {
      tournamentId: "sample-club-championship",
      roundId: "sample-round-1",
      dayNumber: 1,
      playDate: "2027-02-13",
      status: "draft",
      holes: Array.from({ length: 18 }, (_, index) => ({
        number: index + 1,
        par: 4,
        strokeIndex: index + 1,
        strokes: null,
      })),
      gross: null,
      toPar: null,
    };
  }

  function expectedCard(status, strokesByHole) {
    const card = emptyScorecard();
    let gross = null;
    let parTotal = 0;
    for (const hole of card.holes) {
      const strokes = strokesByHole[hole.number] ?? null;
      hole.strokes = strokes;
      if (strokes !== null) {
        gross = (gross ?? 0) + strokes;
        parTotal += hole.par;
      }
    }
    return { ...card, status, gross, toPar: gross === null ? null : gross - parTotal };
  }

  function allHolesStrokes(defaultStrokes, overrides = {}) {
    const strokes = {};
    for (let number = 1; number <= 18; number += 1) strokes[number] = defaultStrokes;
    return Object.assign(strokes, overrides);
  }

  function assertNoStack(text) {
    assert.doesNotMatch(text, /at Object|at async|\.mjs:/);
  }

  async function callLocal(method, path, options = {}) {
    const headers = { Accept: "application/json", ...(options.headers ?? {}) };
    if (options.token) headers.Authorization = `Bearer ${options.token}`;
    let body;
    if (options.rawBody !== undefined) {
      body = options.rawBody;
      if (headers["Content-Type"] === undefined) headers["Content-Type"] = "application/json";
    } else if (options.body !== undefined) {
      body = JSON.stringify(options.body);
      headers["Content-Type"] = "application/json";
    }
    const response = await fetch(`${host.url}${path}`, { method, headers, body });
    const text = await response.text();
    let json;
    try {
      json = JSON.parse(text);
    } catch {
      json = undefined;
    }
    return { response, text, json };
  }

  async function login(email, pin) {
    const result = await callLocal("POST", "/local/login", { body: { email, pin } });
    assert.equal(result.response.status, 200);
    return result.json;
  }

  before(async () => {
    tempDir = mkdtempSync(join(tmpdir(), "teeline-local-host-personal-"));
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

  test("seeds two sample accounts with hashed PINs and reports local counts in /health", async () => {
    const accounts = host.db
      .prepare(
        "SELECT player_id, email, pin_hash, created_at FROM local_accounts ORDER BY player_id",
      )
      .all();
    assert.equal(accounts.length, 2);
    assert.deepEqual(
      accounts.map((row) => [row.player_id, row.email]),
      [
        ["sample-p1", "a@sample.local"],
        ["sample-p2", "b@sample.local"],
      ],
    );
    for (const row of accounts) {
      const expectedPin = row.player_id === "sample-p1" ? "1111" : "2222";
      assert.match(row.pin_hash, /^[0-9a-f]{64}$/);
      assert.notEqual(row.pin_hash, expectedPin);
      assert.equal(
        row.pin_hash,
        createHash("sha256").update(`${expectedPin}:${row.email}`).digest("hex"),
      );
      assert.equal(row.pin_hash, hashLocalPin(row.email, expectedPin));
    }
    assert.deepEqual(LOCAL_SAMPLE_ACCOUNTS.map((account) => [account.email, account.playerId]), [
      ["a@sample.local", "sample-p1"],
      ["b@sample.local", "sample-p2"],
    ]);
    assert.deepEqual(getLocalCounts(host.db), { accounts: 2, sessions: 0, scorecards: 0 });

    const health = await fetch(`${host.url}/health`);
    assert.equal(health.status, 200);
    const body = await health.json();
    assert.deepEqual(body.counts, EXPECTED_COUNTS);
    assert.deepEqual(body.local, { accounts: 2, sessions: 0, scorecards: 0 });
  });

  test("POST /local/login returns a token and player profile for A and B; email is case-insensitive", async () => {
    const resultA = await callLocal("POST", "/local/login", {
      body: { email: "a@sample.local", pin: "1111" },
    });
    assert.equal(resultA.response.status, 200);
    assert.match(resultA.response.headers.get("content-type") ?? "", /application\/json/);
    assert.equal(resultA.response.headers.get("access-control-allow-origin"), "*");
    assert.deepEqual(Object.keys(resultA.json).sort(), ["player", "token"]);
    assert.match(resultA.json.token, /^[0-9a-f]{64}$/);
    assert.deepEqual(resultA.json.player, {
      id: "sample-p1",
      name: "Sample Player A",
      email: "a@sample.local",
      homeCourse: "Sample Golf Club",
      index: null,
      flight: "Class A",
      category: "Sample",
    });
    tokenA = resultA.json.token;

    const resultB = await login("b@sample.local", "2222");
    assert.deepEqual(resultB.player, {
      id: "sample-p2",
      name: "Sample Player B",
      email: "b@sample.local",
      homeCourse: "Sample Golf Club",
      index: null,
      flight: "Class A",
      category: "Sample",
    });
    tokenB = resultB.token;
    assert.notEqual(tokenA, tokenB);

    const mixedCase = await login("  A@Sample.LOCAL ", "1111");
    assert.equal(mixedCase.player.id, "sample-p1");

    const sessions = host.db
      .prepare(
        "SELECT token, player_id, created_at, expires_at FROM local_sessions WHERE token IN (?, ?)",
      )
      .all(tokenA, tokenB);
    assert.equal(sessions.length, 2);
    for (const session of sessions) {
      assert.equal(session.player_id === "sample-p1" ? tokenA : tokenB, session.token);
      const ttl = Date.parse(session.expires_at) - Date.parse(session.created_at);
      assert.equal(ttl, SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);
    }
  });

  test("POST /local/login rejects bad credentials and malformed bodies", async () => {
    const attempts = [
      { email: "a@sample.local", pin: "9999" },
      { email: "a@sample.local", pin: "" },
      { email: "a@sample.local" },
      { email: "nobody@sample.local", pin: "1111" },
      { email: "a@sample.local", pin: 1111 },
      { email: "", pin: "1111" },
      { email: 123, pin: "1111" },
      {},
    ];
    for (const body of attempts) {
      const result = await callLocal("POST", "/local/login", { body });
      assert.equal(result.response.status, 401, JSON.stringify(body));
      assert.equal(result.response.headers.get("access-control-allow-origin"), "*");
      assert.deepEqual(result.json, { error: "invalid_credentials" });
      assertNoStack(result.text);
    }

    const emptyBody = await callLocal("POST", "/local/login", { rawBody: "" });
    assert.equal(emptyBody.response.status, 401);
    assert.deepEqual(emptyBody.json, { error: "invalid_credentials" });

    const invalidJson = await callLocal("POST", "/local/login", { rawBody: "{not json" });
    assert.equal(invalidJson.response.status, 400);
    assert.equal(invalidJson.json.error, "bad_request");
    assert.equal(typeof invalidJson.json.message, "string");
    assert.equal("stack" in invalidJson.json, false);
    assertNoStack(invalidJson.text);

    const arrayBody = await callLocal("POST", "/local/login", { rawBody: "[]" });
    assert.equal(arrayBody.response.status, 400);
    assert.equal(arrayBody.json.error, "bad_request");
  });

  test("Bearer tokens are required for /local/* and expired sessions are rejected", async () => {
    for (const result of [
      await callLocal("GET", "/local/me"),
      await callLocal("GET", "/local/me", { token: "deadbeef" }),
      await callLocal("GET", "/local/me", { headers: { Authorization: "Basic abc" } }),
      await callLocal("GET", "/local/me", { headers: { Authorization: "Bearer " } }),
      await callLocal("GET", "/local/scorecard?tournamentId=x&dayNumber=1"),
      await callLocal("POST", "/local/scorecard", { body: {} }),
      await callLocal("POST", "/local/logout"),
    ]) {
      assert.equal(result.response.status, 401);
      assert.equal(result.response.headers.get("access-control-allow-origin"), "*");
      assert.deepEqual(result.json, { error: "unauthorized" });
      assertNoStack(result.text);
    }

    const shortLived = await login("a@sample.local", "1111");
    const expiredAt = new Date(Date.now() - 60_000).toISOString();
    host.db
      .prepare("UPDATE local_sessions SET expires_at = ? WHERE token = ?")
      .run(expiredAt, shortLived.token);
    const expiredMe = await callLocal("GET", "/local/me", { token: shortLived.token });
    assert.equal(expiredMe.response.status, 401);
    assert.deepEqual(expiredMe.json, { error: "unauthorized" });
    assert.equal(
      host.db
        .prepare("SELECT COUNT(*) AS count FROM local_sessions WHERE token = ?")
        .get(shortLived.token).count,
      0,
    );
    const expiredLogout = await callLocal("POST", "/local/logout", { token: shortLived.token });
    assert.equal(expiredLogout.response.status, 401);
    assert.deepEqual(expiredLogout.json, { error: "unauthorized" });

    const stillValid = await callLocal("GET", "/local/me", { token: tokenA });
    assert.equal(stillValid.response.status, 200);
  });

  test("GET /local/me returns Sample Player A's profile, event and entry with partner B", async () => {
    const result = await callLocal("GET", "/local/me", { token: tokenA });
    assert.equal(result.response.status, 200);
    assert.equal(result.response.headers.get("access-control-allow-origin"), "*");
    assert.deepEqual(result.json, {
      player: {
        id: "sample-p1",
        name: "Sample Player A",
        email: "a@sample.local",
        homeCourse: "Sample Golf Club",
        index: null,
        flight: "Class A",
        category: "Sample",
      },
      event: {
        id: "sample-club-championship",
        name: "Sample Club Championship",
        venue: "Sample Golf Club",
        dates: ["2027-02-13"],
      },
      entry: {
        tournamentId: "sample-club-championship",
        dayNumber: 1,
        date: "2027-02-13",
        teeTime: "07:00",
        startHole: 1,
        flight: "Class A",
        playingHandicap: null,
        partners: [{ name: "Sample Player B" }],
      },
    });

    const update = host.db.prepare("UPDATE settings SET value = ? WHERE key = 'sample_venue'");
    const original = host.db
      .prepare("SELECT value FROM settings WHERE key = 'sample_venue'")
      .get().value;
    try {
      update.run("  Trimmed Golf Club  ");
      const trimmed = await callLocal("GET", "/local/me", { token: tokenA });
      assert.equal(trimmed.json.event.venue, "Trimmed Golf Club");
      update.run("   ");
      const blank = await callLocal("GET", "/local/me", { token: tokenA });
      assert.equal(blank.json.event.venue, null);
    } finally {
      update.run(original);
    }
  });

  test("GET /local/me returns Sample Player B's entry with partner A", async () => {
    const result = await callLocal("GET", "/local/me", { token: tokenB });
    assert.equal(result.response.status, 200);
    assert.equal(result.json.player.id, "sample-p2");
    assert.equal(result.json.player.name, "Sample Player B");
    assert.equal(result.json.player.email, "b@sample.local");
    assert.deepEqual(result.json.entry, {
      tournamentId: "sample-club-championship",
      dayNumber: 1,
      date: "2027-02-13",
      teeTime: "07:00",
      startHole: 1,
      flight: "Class A",
      playingHandicap: null,
      partners: [{ name: "Sample Player A" }],
    });
  });

  test("GET /local/me returns the event with entry null for an account without a registration", async () => {
    unregisteredPlayerId = "sample-local-unregistered";
    host.db
      .prepare(
        `INSERT INTO players (id, full_name, home_course, handicap_index, category, flight, photo_path)
         VALUES (?, ?, ?, ?, ?, ?, NULL)`,
      )
      .run(unregisteredPlayerId, "Sample Local Visitor", null, 12.5, null, null);
    host.db
      .prepare(
        "INSERT INTO local_accounts (player_id, email, pin_hash, created_at) VALUES (?, ?, ?, ?)",
      )
      .run(
        unregisteredPlayerId,
        "unreg@sample.local",
        hashLocalPin("unreg@sample.local", "3333"),
        "2027-01-01T00:00:00Z",
      );
    const account = await login("unreg@sample.local", "3333");
    tokenUnregistered = account.token;
    assert.deepEqual(account.player, {
      id: unregisteredPlayerId,
      name: "Sample Local Visitor",
      email: "unreg@sample.local",
      homeCourse: null,
      index: 12.5,
      flight: null,
      category: null,
    });
    const me = await callLocal("GET", "/local/me", { token: tokenUnregistered });
    assert.equal(me.response.status, 200);
    assert.equal(me.json.player.id, unregisteredPlayerId);
    assert.deepEqual(me.json.event, {
      id: "sample-club-championship",
      name: "Sample Club Championship",
      venue: "Sample Golf Club",
      dates: ["2027-02-13"],
    });
    assert.equal(me.json.entry, null);
  });

  test("GET /local/scorecard returns an empty draft scorecard by default", async () => {
    const result = await callLocal(
      "GET",
      "/local/scorecard?tournamentId=sample-club-championship&dayNumber=1",
      { token: tokenA },
    );
    assert.equal(result.response.status, 200);
    assert.equal(result.response.headers.get("access-control-allow-origin"), "*");
    assert.deepEqual(result.json, emptyScorecard());
    assert.equal(
      host.db
        .prepare("SELECT COUNT(*) AS count FROM local_scorecards WHERE player_id = ?")
        .get("sample-p1").count,
      0,
    );

    const badRequests = [
      "/local/scorecard",
      "/local/scorecard?dayNumber=1",
      "/local/scorecard?tournamentId=sample-club-championship",
      "/local/scorecard?tournamentId=sample-club-championship&dayNumber=abc",
      "/local/scorecard?tournamentId=sample-club-championship&dayNumber=0",
      "/local/scorecard?tournamentId=sample-club-championship&dayNumber=1.5",
      "/local/scorecard?tournamentId=sample-club-championship&dayNumber=-1",
      "/local/scorecard?tournamentId=&dayNumber=1",
    ];
    for (const path of badRequests) {
      const bad = await callLocal("GET", path, { token: tokenA });
      assert.equal(bad.response.status, 400, path);
      assert.equal(bad.json.error, "bad_request");
      assertNoStack(bad.text);
    }

    for (const path of [
      "/local/scorecard?tournamentId=no-such-event&dayNumber=1",
      "/local/scorecard?tournamentId=sample-club-championship&dayNumber=2",
    ]) {
      const missing = await callLocal("GET", path, { token: tokenA });
      assert.equal(missing.response.status, 404, path);
      assert.deepEqual(missing.json, { error: "not_found" });
    }
  });

  test("POST /local/scorecard saves a draft, upserts holes, clears holes and recalculates gross/toPar", async () => {
    const url = "/local/scorecard";
    const base = { tournamentId: "sample-club-championship", dayNumber: 1 };

    const first = await callLocal("POST", url, {
      token: tokenA,
      body: { ...base, holes: [{ number: 1, strokes: 5 }, { number: 2, strokes: 4 }] },
    });
    assert.equal(first.response.status, 200);
    assert.deepEqual(first.json, expectedCard("draft", { 1: 5, 2: 4 }));
    assert.equal(first.json.gross, 9);
    assert.equal(first.json.toPar, 1);

    const fetched = await callLocal(
      "GET",
      "/local/scorecard?tournamentId=sample-club-championship&dayNumber=1",
      { token: tokenA },
    );
    assert.deepEqual(fetched.json, first.json);

    const row = host.db
      .prepare(
        "SELECT round_id, status, updated_at FROM local_scorecards WHERE player_id = ? AND tournament_id = ? AND day_number = 1",
      )
      .get("sample-p1", "sample-club-championship");
    assert.equal(row.round_id, "sample-round-1");
    assert.equal(row.status, "draft");
    assert.match(row.updated_at, /^\d{4}-\d{2}-\d{2}T/);
    assert.equal(
      host.db
        .prepare("SELECT COUNT(*) AS count FROM local_scorecard_holes WHERE player_id = ?")
        .get("sample-p1").count,
      2,
    );

    const second = await callLocal("POST", url, {
      token: tokenA,
      body: { ...base, holes: [{ number: 2, strokes: 3 }, { number: 3, strokes: null }] },
    });
    assert.equal(second.response.status, 200);
    assert.deepEqual(second.json, expectedCard("draft", { 1: 5, 2: 3 }));
    assert.equal(second.json.gross, 8);
    assert.equal(second.json.toPar, 0);
    assert.equal(second.json.holes[0].strokes, 5, "unmentioned hole 1 stays saved");

    const cleared = await callLocal("POST", url, {
      token: tokenA,
      body: { ...base, holes: [{ number: 1 }] },
    });
    assert.equal(cleared.response.status, 200);
    assert.deepEqual(cleared.json, expectedCard("draft", { 2: 3 }));
    assert.equal(cleared.json.gross, 3);
    assert.equal(cleared.json.toPar, -1);

    const emptied = await callLocal("POST", url, {
      token: tokenA,
      body: { ...base, holes: [{ number: 2, strokes: null }] },
    });
    assert.equal(emptied.response.status, 200);
    assert.deepEqual(emptied.json, emptyScorecard());
    assert.equal(
      host.db
        .prepare("SELECT COUNT(*) AS count FROM local_scorecard_holes WHERE player_id = ?")
        .get("sample-p1").count,
      0,
    );
  });

  test("POST /local/scorecard rejects invalid payloads and invalid holes without changing the card", async () => {
    const base = { tournamentId: "sample-club-championship", dayNumber: 1 };
    const invalidBodies = [
      {},
      { tournamentId: "sample-club-championship" },
      { ...base },
      { ...base, holes: [] },
      { ...base, holes: "not-an-array" },
      {
        ...base,
        holes: Array.from({ length: 19 }, (_, index) => ({
          number: (index % 18) + 1,
          strokes: 4,
        })),
      },
      { ...base, holes: [null] },
      { ...base, holes: [[]] },
      { ...base, holes: [{ number: 1, strokes: 0 }] },
      { ...base, holes: [{ number: 1, strokes: 21 }] },
      { ...base, holes: [{ number: 1, strokes: 4.5 }] },
      { ...base, holes: [{ number: 1, strokes: "4" }] },
      { ...base, holes: [{ number: 1, strokes: true }] },
      { ...base, holes: [{ number: 0, strokes: 4 }] },
      { ...base, holes: [{ number: 19, strokes: 4 }] },
      { ...base, holes: [{ number: 1.5, strokes: 4 }] },
      { ...base, holes: [{ number: "1", strokes: 4 }] },
      { ...base, holes: [{ strokes: 4 }] },
      { ...base, holes: [{ number: 1, strokes: 4 }, { number: 1, strokes: 5 }] },
      { tournamentId: "", dayNumber: 1, holes: [{ number: 1, strokes: 4 }] },
      { tournamentId: 123, dayNumber: 1, holes: [{ number: 1, strokes: 4 }] },
      {
        tournamentId: "sample-club-championship",
        dayNumber: "1",
        holes: [{ number: 1, strokes: 4 }],
      },
      {
        tournamentId: "sample-club-championship",
        dayNumber: 0,
        holes: [{ number: 1, strokes: 4 }],
      },
      {
        tournamentId: "sample-club-championship",
        dayNumber: 1.5,
        holes: [{ number: 1, strokes: 4 }],
      },
      { ...base, holes: [{ number: 1, strokes: 4 }], submit: "yes" },
    ];
    for (const body of invalidBodies) {
      const result = await callLocal("POST", "/local/scorecard", { token: tokenA, body });
      assert.equal(result.response.status, 400, JSON.stringify(body));
      assert.equal(result.json.error, "bad_request");
      assert.equal(typeof result.json.message, "string");
      assert.equal("stack" in result.json, false);
      assertNoStack(result.text);
      assert.equal(result.response.headers.get("access-control-allow-origin"), "*");
    }

    const invalidJson = await callLocal("POST", "/local/scorecard", {
      token: tokenA,
      rawBody: "{not json",
    });
    assert.equal(invalidJson.response.status, 400);
    assert.equal(invalidJson.json.error, "bad_request");
    assertNoStack(invalidJson.text);

    const arrayBody = await callLocal("POST", "/local/scorecard", {
      token: tokenA,
      rawBody: "[]",
    });
    assert.equal(arrayBody.response.status, 400);

    for (const body of [
      { tournamentId: "no-such-event", dayNumber: 1, holes: [{ number: 1, strokes: 4 }] },
      {
        tournamentId: "sample-club-championship",
        dayNumber: 2,
        holes: [{ number: 1, strokes: 4 }],
      },
    ]) {
      const missing = await callLocal("POST", "/local/scorecard", { token: tokenA, body });
      assert.equal(missing.response.status, 404);
      assert.deepEqual(missing.json, { error: "not_found" });
    }

    const card = await callLocal(
      "GET",
      "/local/scorecard?tournamentId=sample-club-championship&dayNumber=1",
      { token: tokenA },
    );
    assert.deepEqual(card.json, emptyScorecard());
    assert.equal(
      host.db
        .prepare("SELECT COUNT(*) AS count FROM local_scorecard_holes WHERE player_id = ?")
        .get("sample-p1").count,
      0,
    );
  });

  test("unregistered players get 403 on GET and POST /local/scorecard", async () => {
    const get = await callLocal(
      "GET",
      "/local/scorecard?tournamentId=sample-club-championship&dayNumber=1",
      { token: tokenUnregistered },
    );
    assert.equal(get.response.status, 403);
    assert.deepEqual(get.json, { error: "forbidden" });

    const post = await callLocal("POST", "/local/scorecard", {
      token: tokenUnregistered,
      body: {
        tournamentId: "sample-club-championship",
        dayNumber: 1,
        holes: [{ number: 1, strokes: 4 }],
      },
    });
    assert.equal(post.response.status, 403);
    assert.deepEqual(post.json, { error: "forbidden" });
    assert.equal(
      host.db
        .prepare("SELECT COUNT(*) AS count FROM local_scorecards WHERE player_id = ?")
        .get(unregisteredPlayerId).count,
      0,
    );
  });

  test("POST /local/scorecard submits a full card and the submit flag controls status", async () => {
    const base = { tournamentId: "sample-club-championship", dayNumber: 1 };
    const fullHoles = Array.from({ length: 18 }, (_, index) => ({
      number: index + 1,
      strokes: index === 0 ? 5 : 4,
    }));
    const submitted = await callLocal("POST", "/local/scorecard", {
      token: tokenA,
      body: { ...base, submit: true, holes: fullHoles },
    });
    assert.equal(submitted.response.status, 200);
    assert.deepEqual(submitted.json, expectedCard("submitted", allHolesStrokes(4, { 1: 5 })));
    assert.equal(submitted.json.gross, 73);
    assert.equal(submitted.json.toPar, 1);
    assert.equal(
      host.db
        .prepare(
          "SELECT status FROM local_scorecards WHERE player_id = ? AND tournament_id = ? AND day_number = 1",
        )
        .get("sample-p1", "sample-club-championship").status,
      "submitted",
    );

    const fetched = await callLocal(
      "GET",
      "/local/scorecard?tournamentId=sample-club-championship&dayNumber=1",
      { token: tokenA },
    );
    assert.deepEqual(fetched.json, submitted.json);

    const backToDraft = await callLocal("POST", "/local/scorecard", {
      token: tokenA,
      body: { ...base, submit: false, holes: [{ number: 1, strokes: 4 }] },
    });
    assert.equal(backToDraft.response.status, 200);
    assert.equal(backToDraft.json.status, "draft");
    assert.deepEqual(backToDraft.json, expectedCard("draft", allHolesStrokes(4)));

    const resubmitted = await callLocal("POST", "/local/scorecard", {
      token: tokenA,
      body: { ...base, submit: true, holes: [{ number: 1, strokes: 5 }] },
    });
    assert.equal(resubmitted.response.status, 200);
    assert.deepEqual(resubmitted.json, expectedCard("submitted", allHolesStrokes(4, { 1: 5 })));
  });

  test("one player cannot read or change another player's scorecard", async () => {
    const query = "/local/scorecard?tournamentId=sample-club-championship&dayNumber=1";
    const bDefault = await callLocal("GET", query, { token: tokenB });
    assert.equal(bDefault.response.status, 200);
    assert.deepEqual(bDefault.json, emptyScorecard());

    const aBefore = await callLocal("GET", query, { token: tokenA });
    assert.deepEqual(aBefore.json, expectedCard("submitted", allHolesStrokes(4, { 1: 5 })));

    const bSave = await callLocal("POST", "/local/scorecard?playerId=sample-p1", {
      token: tokenB,
      body: {
        tournamentId: "sample-club-championship",
        dayNumber: 1,
        playerId: "sample-p1",
        holes: [{ number: 1, strokes: 7 }, { number: 2, strokes: 6 }],
      },
    });
    assert.equal(bSave.response.status, 200);
    assert.deepEqual(bSave.json, expectedCard("draft", { 1: 7, 2: 6 }));
    assert.equal(bSave.json.gross, 13);
    assert.equal(bSave.json.toPar, 5);

    const bRead = await callLocal("GET", `${query}&playerId=sample-p1`, { token: tokenB });
    assert.deepEqual(bRead.json, bSave.json);
    const aAfter = await callLocal("GET", query, { token: tokenA });
    assert.deepEqual(aAfter.json, aBefore.json);
    assert.equal(aAfter.json.status, "submitted");
    assert.equal(aAfter.json.holes[0].strokes, 5);
    assert.equal(aAfter.json.holes[1].strokes, 4);

    const rows = host.db
      .prepare(
        "SELECT player_id, status FROM local_scorecards WHERE tournament_id = ? AND day_number = 1 ORDER BY player_id",
      )
      .all("sample-club-championship");
    assert.deepEqual(
      rows.map((row) => [row.player_id, row.status]),
      [
        ["sample-p1", "submitted"],
        ["sample-p2", "draft"],
      ],
    );
    assert.equal(
      host.db
        .prepare("SELECT COUNT(*) AS count FROM local_scorecard_holes WHERE player_id = ?")
        .get("sample-p1").count,
      18,
    );
    assert.equal(
      host.db
        .prepare("SELECT COUNT(*) AS count FROM local_scorecard_holes WHERE player_id = ?")
        .get("sample-p2").count,
      2,
    );

    const bSubmit = await callLocal("POST", "/local/scorecard", {
      token: tokenB,
      body: {
        tournamentId: "sample-club-championship",
        dayNumber: 1,
        submit: true,
        holes: [{ number: 3, strokes: 5 }],
      },
    });
    assert.equal(bSubmit.response.status, 200);
    assert.deepEqual(bSubmit.json, expectedCard("submitted", { 1: 7, 2: 6, 3: 5 }));
    assert.equal(bSubmit.json.gross, 18);
    assert.equal(bSubmit.json.toPar, 6);
  });

  test("POST /local/logout revokes the token without touching other sessions", async () => {
    const extra = await login("b@sample.local", "2222");
    const logout = await callLocal("POST", "/local/logout", { token: extra.token });
    assert.equal(logout.response.status, 200);
    assert.equal(logout.response.headers.get("access-control-allow-origin"), "*");
    assert.deepEqual(logout.json, { ok: true });
    assert.equal(
      host.db
        .prepare("SELECT COUNT(*) AS count FROM local_sessions WHERE token = ?")
        .get(extra.token).count,
      0,
    );

    const meAfter = await callLocal("GET", "/local/me", { token: extra.token });
    assert.equal(meAfter.response.status, 401);
    assert.deepEqual(meAfter.json, { error: "unauthorized" });

    const secondLogout = await callLocal("POST", "/local/logout", { token: extra.token });
    assert.equal(secondLogout.response.status, 401);
    assert.deepEqual(secondLogout.json, { error: "unauthorized" });

    const bStillWorks = await callLocal("GET", "/local/me", { token: tokenB });
    assert.equal(bStillWorks.response.status, 200);
    const aStillWorks = await callLocal("GET", "/local/me", { token: tokenA });
    assert.equal(aStillWorks.response.status, 200);
  });

  test("sessions and scorecards persist across a host restart without duplicating seeds", async () => {
    await host.close();
    host = await startLocalHost({ dbPath, port: 0, bind: "127.0.0.1", quiet: true });

    const meA = await callLocal("GET", "/local/me", { token: tokenA });
    assert.equal(meA.response.status, 200);
    assert.equal(meA.json.player.id, "sample-p1");
    assert.deepEqual(meA.json.entry.partners, [{ name: "Sample Player B" }]);

    const cardA = await callLocal(
      "GET",
      "/local/scorecard?tournamentId=sample-club-championship&dayNumber=1",
      { token: tokenA },
    );
    assert.equal(cardA.response.status, 200);
    assert.deepEqual(cardA.json, expectedCard("submitted", allHolesStrokes(4, { 1: 5 })));
    assert.equal(cardA.json.gross, 73);
    assert.equal(cardA.json.toPar, 1);

    const cardB = await callLocal(
      "GET",
      "/local/scorecard?tournamentId=sample-club-championship&dayNumber=1",
      { token: tokenB },
    );
    assert.equal(cardB.response.status, 200);
    assert.deepEqual(cardB.json, expectedCard("submitted", { 1: 7, 2: 6, 3: 5 }));

    const health = await fetch(`${host.url}/health`);
    const healthBody = await health.json();
    // Six seeded players plus the extra unregistered player created by an earlier test.
    assert.deepEqual(healthBody.counts, { ...EXPECTED_COUNTS, players: 7 });
    // Two seeded accounts plus the test-only unregistered account created by an earlier test.
    assert.equal(healthBody.local.accounts, 3);
    assert.equal(
      host.db
        .prepare(
          "SELECT COUNT(*) AS count FROM local_accounts WHERE player_id IN ('sample-p1', 'sample-p2')",
        )
        .get().count,
      2,
    );
    assert.ok(healthBody.local.sessions >= 2);
    assert.equal(healthBody.local.scorecards, 2);

    const freshLogin = await login("a@sample.local", "1111");
    assert.equal(freshLogin.player.id, "sample-p1");

    const programme = await fetch(`${host.url}/rest/v1/rpc/public_programme`, {
      method: "POST",
      headers: { apikey: "local-host-key", "Content-Type": "application/json" },
      body: JSON.stringify({ p_tournament: null }),
    });
    assert.equal(programme.status, 200);
    const programmeBody = await programme.json();
    assert.equal(programmeBody.tournamentId, "sample-club-championship");
    assert.equal(programmeBody.players.length, 6);
  });

  test("reset drops local sessions and scorecards and reseeds the two sample accounts", () => {
    const resetPath = join(tempDir, "reset.db");
    const db = openLocalDatabase(resetPath);
    try {
      assert.deepEqual(getLocalCounts(db), { accounts: 2, sessions: 0, scorecards: 0 });
      db.prepare(
        "INSERT INTO local_sessions (token, player_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
      ).run(
        "session-token",
        "sample-p1",
        "2027-01-02T00:00:00Z",
        "2099-01-01T00:00:00Z",
      );
      db.prepare(
        `INSERT INTO local_scorecards
           (player_id, tournament_id, day_number, round_id, status, updated_at)
         VALUES (?, ?, 1, ?, 'submitted', ?)`,
      ).run("sample-p1", "sample-club-championship", "sample-round-1", "2027-01-02T00:00:00Z");
      db.prepare(
        `INSERT INTO local_scorecard_holes
           (player_id, tournament_id, day_number, hole_number, strokes)
         VALUES (?, ?, 1, 1, 4)`,
      ).run("sample-p1", "sample-club-championship");
      seedSampleDatabase(db);
      seedSampleDatabase(db);
      assert.deepEqual(getLocalCounts(db), { accounts: 2, sessions: 1, scorecards: 1 });
      assert.equal(
        db.prepare("SELECT COUNT(*) AS count FROM local_scorecard_holes").get().count,
        1,
      );
    } finally {
      db.close();
    }

    const reset = openLocalDatabase(resetPath, { reset: true });
    try {
      assert.deepEqual(getDatabaseCounts(reset), EXPECTED_COUNTS);
      assert.deepEqual(getLocalCounts(reset), { accounts: 2, sessions: 0, scorecards: 0 });
      assert.equal(
        reset.prepare("SELECT COUNT(*) AS count FROM local_scorecard_holes").get().count,
        0,
      );
      const accounts = reset
        .prepare("SELECT player_id, email, pin_hash FROM local_accounts ORDER BY player_id")
        .all();
      assert.deepEqual(
        accounts.map((row) => [row.player_id, row.email]),
        [
          ["sample-p1", "a@sample.local"],
          ["sample-p2", "b@sample.local"],
        ],
      );
      assert.equal(accounts[0].pin_hash, hashLocalPin("a@sample.local", "1111"));
      assert.equal(accounts[1].pin_hash, hashLocalPin("b@sample.local", "2222"));
    } finally {
      reset.close();
    }
  });

  test("local endpoints support CORS preflight and return 405 with Allow for wrong methods", async () => {
    const preflight = await fetch(`${host.url}/local/login`, {
      method: "OPTIONS",
      headers: {
        Origin: "http://localhost:8081",
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "authorization, content-type",
      },
    });
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get("access-control-allow-origin"), "*");
    assert.match(preflight.headers.get("access-control-allow-methods") ?? "", /POST/);
    assert.match(preflight.headers.get("access-control-allow-headers") ?? "", /authorization/i);
    assert.equal(await preflight.text(), "");

    const cases = [
      ["GET", "/local/login", "POST, OPTIONS"],
      ["GET", "/local/logout", "POST, OPTIONS"],
      ["POST", "/local/me", "GET, OPTIONS"],
      ["DELETE", "/local/scorecard", "GET, POST, OPTIONS"],
    ];
    for (const [method, path, allow] of cases) {
      const result = await callLocal(method, path);
      assert.equal(result.response.status, 405, `${method} ${path}`);
      assert.equal(result.response.headers.get("allow"), allow);
      assert.equal(result.response.headers.get("access-control-allow-origin"), "*");
      assert.deepEqual(result.json, { error: "method_not_allowed" });
      assertNoStack(result.text);
    }

    const unknown = await callLocal("GET", "/local/does-not-exist");
    assert.equal(unknown.response.status, 404);
    assert.equal(unknown.json.code, "LOCAL_HOST_NOT_FOUND");
  });
});
