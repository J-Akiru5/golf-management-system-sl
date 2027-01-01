#!/usr/bin/env node
/**
 * TeeLine local host: a small read-only HTTP service backed by a SQLite database on this laptop.
 *
 * The Expo golfer app calls Supabase's REST RPC endpoint (`/rest/v1/rpc/<fn>`). Docker and the
 * local Supabase stack are unreliable on the owner's laptop, so this service answers the same
 * public read-only RPCs from a real SQLite file with Node built-ins only (no npm dependencies).
 *
 * It is a SAMPLE host. The database is seeded from the fictional fixtures in
 * `packages/core/src/sample/guest.ts`: "Sample Club Championship" at "Sample Golf Club", six
 * sample players, three sample groups, three sample team pairs and 18 placeholder course holes.
 * It holds no real IGCC members, ratings or results, has no auth, no private data and no write
 * endpoints. Responses carry `sample: true` metadata where the payload shape allows it.
 *
 * Run:
 *   node scripts/local-host.mjs [--reset] [--port 54321] [--bind 0.0.0.0] [--db <path>]
 *
 * Environment (flags win):
 *   LOCAL_HOST_PORT   default 54321
 *   LOCAL_HOST_BIND   default 0.0.0.0 (phones on the same Wi-Fi can reach it)
 *   LOCAL_HOST_DB     default <repo>/.local-host/teeline.db (gitignored)
 */
import { mkdirSync } from "node:fs";
import { createServer } from "node:http";
import { networkInterfaces } from "node:os";
import { dirname, join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";

export const SERVICE_NAME = "teeline-local-host";
export const DEFAULT_PORT = 54321;
export const DEFAULT_BIND = "0.0.0.0";

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(SCRIPT_DIR, "..");
export const DEFAULT_DB_PATH = join(REPO_ROOT, ".local-host", "teeline.db");

const MAX_BODY_BYTES = 1024 * 1024;

/** Mirrors packages/core/src/sample/guest.ts. Every value here is fictional sample data. */
const SAMPLE = {
  tournamentId: "sample-club-championship",
  eventName: "Sample Club Championship",
  venueName: "Sample Golf Club",
  playDate: "2027-02-13",
  cutoffDate: "2027-02-06",
  courseId: "sample-course",
  courseName: "Sample Course (placeholder values)",
  startFormat: "two_tee",
  firstTeeTime: "07:00:00",
  publishedAt: "2027-02-10T09:00:00Z",
  publishedVersion: 1,
  rulesOfPlay: "Sample rules of play for the preview only.",
  tieBreak: {
    name: "Sample tie-break",
    procedure: "Sample countback on the last nine holes.",
    version: "1",
  },
  createdAt: "2027-01-01T00:00:00Z",
  // Fixed reference date for the sample snapshot so the sample event stays listed and entry
  // flags stay stable (the fixture's own reference date in guest.test.ts).
  sampleToday: "2027-01-01",
  roundId: "sample-round-1",
  roundPublishedAt: "2027-02-13T13:00:00Z",
  players: [
    {
      id: "sample-p1",
      name: "Sample Player A",
      flight: "Class A",
      group: 1,
      teeTime: "07:00:00",
      startHole: 1,
    },
    {
      id: "sample-p2",
      name: "Sample Player B",
      flight: "Class A",
      group: 1,
      teeTime: "07:00:00",
      startHole: 1,
    },
    {
      id: "sample-p3",
      name: "Sample Player C",
      flight: "Class A",
      group: 2,
      teeTime: "07:08:00",
      startHole: 1,
    },
    {
      id: "sample-p4",
      name: "Sample Player D",
      flight: "Class A",
      group: 2,
      teeTime: "07:08:00",
      startHole: 1,
    },
    {
      id: "sample-p5",
      name: "Sample Player E",
      flight: "Class B",
      group: 3,
      teeTime: "07:16:00",
      startHole: 10,
    },
    {
      id: "sample-p6",
      name: "Sample Player F",
      flight: "Class B",
      group: 3,
      teeTime: "07:16:00",
      startHole: 10,
    },
  ],
  groups: [
    {
      number: 1,
      startHole: 1,
      teeTime: "07:00:00",
      flight: "Class A",
      players: ["sample-p1", "sample-p2"],
    },
    {
      number: 2,
      startHole: 1,
      teeTime: "07:08:00",
      flight: "Class A",
      players: ["sample-p3", "sample-p4"],
    },
    {
      number: 3,
      startHole: 10,
      teeTime: "07:16:00",
      flight: "Class B",
      players: ["sample-p5", "sample-p6"],
    },
  ],
  leaderboardRows: [
    {
      playerId: "sample-p1",
      side: "member",
      pairNumber: 1,
      pairKey: "sample-pair-1",
      grossStrokes: 78,
      netStrokes: 70,
      grossPoints: 16,
      netPoints: 22,
    },
    {
      playerId: "sample-p2",
      side: "guest",
      pairNumber: 1,
      pairKey: "sample-pair-1",
      grossStrokes: 80,
      netStrokes: 72,
      grossPoints: 14,
      netPoints: 20,
    },
    {
      playerId: "sample-p3",
      side: "member",
      pairNumber: 2,
      pairKey: "sample-pair-2",
      grossStrokes: 82,
      netStrokes: 72,
      grossPoints: 12,
      netPoints: 19,
    },
    {
      playerId: "sample-p4",
      side: "guest",
      pairNumber: 2,
      pairKey: "sample-pair-2",
      grossStrokes: 84,
      netStrokes: 74,
      grossPoints: 11,
      netPoints: 18,
    },
    {
      playerId: "sample-p5",
      side: "member",
      pairNumber: 3,
      pairKey: "sample-pair-3",
      grossStrokes: 86,
      netStrokes: 74,
      grossPoints: 9,
      netPoints: 17,
    },
    {
      playerId: "sample-p6",
      side: "guest",
      pairNumber: 3,
      pairKey: "sample-pair-3",
      grossStrokes: 85,
      netStrokes: 73,
      grossPoints: 10,
      netPoints: 16,
    },
  ],
  settings: {
    sample_data: "true",
    sample_today: "2027-01-01",
    sample_event_id: "sample-club-championship",
    sample_venue: "Sample Golf Club",
    sample_notice:
      "Sample data. Fictional preview event, players and numbers; not IGCC data.",
    seed_version: "1",
  },
};

export const SUPPORTED_RPCS = Object.freeze([
  "public_programme",
  "public_showcase_events",
  "public_events",
  "public_open_events",
  "public_pairings_by_day",
  "public_pairings",
  "public_release_state",
  "public_team_leaderboard",
  "public_course_holes",
]);

const TABLES = [
  "course_holes",
  "tie_break_policies",
  "team_leaderboard_rows",
  "team_leaderboard_rounds",
  "pairings_players",
  "pairings_groups",
  "registrations",
  "tournament_days",
  "release_state",
  "events",
  "players",
  "courses",
  "settings",
];

const COUNT_TABLES = [
  "events",
  "players",
  "registrations",
  "pairings_groups",
  "pairings_players",
  "team_leaderboard_rounds",
  "team_leaderboard_rows",
  "course_holes",
  "release_state",
];

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS courses (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY,
  course_id TEXT NOT NULL REFERENCES courses (id),
  name TEXT NOT NULL,
  play_date TEXT NOT NULL,
  dates_json TEXT NOT NULL,
  cutoff_date TEXT NOT NULL,
  start_format TEXT NOT NULL CHECK (start_format IN ('shotgun', 'two_tee')),
  first_tee_time TEXT NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('draft', 'open', 'closed')),
  published INTEGER NOT NULL DEFAULT 0 CHECK (published IN (0, 1)),
  landing_featured INTEGER NOT NULL DEFAULT 0 CHECK (landing_featured IN (0, 1)),
  published_at TEXT,
  published_version INTEGER,
  rules_of_play TEXT,
  course_data_confirmed INTEGER NOT NULL DEFAULT 0 CHECK (course_data_confirmed IN (0, 1)),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS release_state (
  event_id TEXT PRIMARY KEY REFERENCES events (id) ON DELETE CASCADE,
  pairings INTEGER NOT NULL DEFAULT 1 CHECK (pairings IN (0, 1)),
  tee_times INTEGER NOT NULL DEFAULT 1 CHECK (tee_times IN (0, 1)),
  roster INTEGER NOT NULL DEFAULT 1 CHECK (roster IN (0, 1)),
  leaderboard INTEGER NOT NULL DEFAULT 1 CHECK (leaderboard IN (0, 1)),
  photos INTEGER NOT NULL DEFAULT 1 CHECK (photos IN (0, 1)),
  rules INTEGER NOT NULL DEFAULT 1 CHECK (rules IN (0, 1))
);

CREATE TABLE IF NOT EXISTS tournament_days (
  event_id TEXT NOT NULL REFERENCES events (id) ON DELETE CASCADE,
  day_number INTEGER NOT NULL CHECK (day_number >= 1),
  label TEXT NOT NULL,
  play_date TEXT NOT NULL,
  start_time TEXT,
  is_playing_day INTEGER NOT NULL DEFAULT 1 CHECK (is_playing_day IN (0, 1)),
  PRIMARY KEY (event_id, day_number)
);

CREATE TABLE IF NOT EXISTS players (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  home_course TEXT,
  handicap_index REAL,
  category TEXT,
  flight TEXT,
  photo_path TEXT
);

CREATE TABLE IF NOT EXISTS registrations (
  event_id TEXT NOT NULL REFERENCES events (id) ON DELETE CASCADE,
  player_id TEXT NOT NULL REFERENCES players (id),
  day_number INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'ok'
    CHECK (status IN ('ok', 'needs_review', 'ineligible', 'withdrawn')),
  selected INTEGER NOT NULL DEFAULT 1 CHECK (selected IN (0, 1)),
  tee_time TEXT,
  start_hole INTEGER CHECK (start_hole IS NULL OR start_hole BETWEEN 1 AND 18),
  tee_confirmed INTEGER NOT NULL DEFAULT 0 CHECK (tee_confirmed IN (0, 1)),
  PRIMARY KEY (event_id, player_id)
);

CREATE TABLE IF NOT EXISTS pairings_groups (
  event_id TEXT NOT NULL REFERENCES events (id) ON DELETE CASCADE,
  day_number INTEGER NOT NULL CHECK (day_number >= 1),
  day_label TEXT,
  play_date TEXT NOT NULL,
  group_number INTEGER NOT NULL CHECK (group_number >= 1),
  wave TEXT,
  start_hole INTEGER NOT NULL CHECK (start_hole BETWEEN 1 AND 18),
  tee_time TEXT NOT NULL,
  flight_name TEXT NOT NULL,
  PRIMARY KEY (event_id, day_number, group_number)
);

CREATE TABLE IF NOT EXISTS pairings_players (
  event_id TEXT NOT NULL,
  day_number INTEGER NOT NULL,
  group_number INTEGER NOT NULL,
  player_order INTEGER NOT NULL DEFAULT 0,
  player_id TEXT NOT NULL REFERENCES players (id),
  player_name TEXT NOT NULL,
  photo_path TEXT,
  PRIMARY KEY (event_id, day_number, group_number, player_order),
  FOREIGN KEY (event_id, day_number, group_number)
    REFERENCES pairings_groups (event_id, day_number, group_number) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS team_leaderboard_rounds (
  event_id TEXT NOT NULL REFERENCES events (id) ON DELETE CASCADE,
  round_id TEXT NOT NULL,
  day_number INTEGER NOT NULL,
  play_date TEXT NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('provisional', 'final')),
  version INTEGER NOT NULL,
  published_at TEXT NOT NULL,
  PRIMARY KEY (event_id, round_id)
);

CREATE TABLE IF NOT EXISTS team_leaderboard_rows (
  event_id TEXT NOT NULL,
  round_id TEXT NOT NULL,
  player_id TEXT NOT NULL REFERENCES players (id),
  player_name TEXT NOT NULL,
  side TEXT CHECK (side IN ('member', 'guest')),
  flight_name TEXT,
  category_name TEXT,
  pair_number INTEGER,
  pair_key TEXT NOT NULL,
  gross_strokes INTEGER,
  net_strokes INTEGER,
  gross_points INTEGER,
  net_points INTEGER,
  holes_counted INTEGER NOT NULL DEFAULT 0,
  holes_total INTEGER NOT NULL DEFAULT 0,
  par_total INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (event_id, round_id, player_id),
  FOREIGN KEY (event_id, round_id)
    REFERENCES team_leaderboard_rounds (event_id, round_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS tie_break_policies (
  event_id TEXT PRIMARY KEY REFERENCES events (id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  procedure TEXT NOT NULL,
  version TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS course_holes (
  course_id TEXT NOT NULL REFERENCES courses (id) ON DELETE CASCADE,
  number INTEGER NOT NULL CHECK (number BETWEEN 1 AND 18),
  par INTEGER NOT NULL CHECK (par BETWEEN 3 AND 6),
  stroke_index INTEGER NOT NULL CHECK (stroke_index BETWEEN 1 AND 18),
  PRIMARY KEY (course_id, number),
  UNIQUE (course_id, stroke_index)
);
`;

class BadRequestError extends Error {}

export function resolveDbPath(input) {
  if (!input) return DEFAULT_DB_PATH;
  if (input === ":memory:") return ":memory:";
  return resolve(process.cwd(), input);
}

function normalizePort(value) {
  const port = Number(value);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error(`Invalid port: ${value}`);
  }
  return port;
}

function dropAllTables(db) {
  db.exec("PRAGMA foreign_keys = OFF;");
  try {
    for (const table of TABLES) db.exec(`DROP TABLE IF EXISTS ${table};`);
  } finally {
    db.exec("PRAGMA foreign_keys = ON;");
  }
}

/** Creates the local host schema on first run. Idempotent. */
function ensureSchema(db) {
  db.exec(SCHEMA_SQL);
}

/**
 * Inserts the fictional sample dataset from packages/core/src/sample/guest.ts. Every insert is
 * `INSERT OR IGNORE` on a deterministic key, so running it repeatedly never duplicates rows.
 */
export function seedSampleDatabase(db) {
  db.exec("BEGIN IMMEDIATE;");
  try {
    const insertSetting = db.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)");
    for (const [key, value] of Object.entries(SAMPLE.settings)) insertSetting.run(key, value);

    db.prepare("INSERT OR IGNORE INTO courses (id, name) VALUES (?, ?)").run(
      SAMPLE.courseId,
      SAMPLE.courseName,
    );

    db.prepare(
      `INSERT OR IGNORE INTO events (
        id, course_id, name, play_date, dates_json, cutoff_date, start_format, first_tee_time,
        state, published, landing_featured, published_at, published_version, rules_of_play,
        course_data_confirmed, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'open', 1, 1, ?, ?, ?, 1, ?)`,
    ).run(
      SAMPLE.tournamentId,
      SAMPLE.courseId,
      SAMPLE.eventName,
      SAMPLE.playDate,
      JSON.stringify([SAMPLE.playDate]),
      SAMPLE.cutoffDate,
      SAMPLE.startFormat,
      SAMPLE.firstTeeTime,
      SAMPLE.publishedAt,
      SAMPLE.publishedVersion,
      SAMPLE.rulesOfPlay,
      SAMPLE.createdAt,
    );

    db.prepare(
      `INSERT OR IGNORE INTO release_state (
        event_id, pairings, tee_times, roster, leaderboard, photos, rules
      ) VALUES (?, 1, 1, 1, 1, 1, 1)`,
    ).run(SAMPLE.tournamentId);

    db.prepare(
      `INSERT OR IGNORE INTO tournament_days (
        event_id, day_number, label, play_date, start_time, is_playing_day
      ) VALUES (?, 1, 'Day 1', ?, ?, 1)`,
    ).run(SAMPLE.tournamentId, SAMPLE.playDate, SAMPLE.firstTeeTime);

    const insertPlayer = db.prepare(
      `INSERT OR IGNORE INTO players (
        id, full_name, home_course, handicap_index, category, flight, photo_path
      ) VALUES (?, ?, ?, NULL, 'Sample', ?, NULL)`,
    );
    const insertRegistration = db.prepare(
      `INSERT OR IGNORE INTO registrations (
        event_id, player_id, day_number, status, selected, tee_time, start_hole, tee_confirmed
      ) VALUES (?, ?, 1, 'ok', 1, ?, ?, 1)`,
    );
    for (const player of SAMPLE.players) {
      insertPlayer.run(player.id, player.name, SAMPLE.venueName, player.flight);
      insertRegistration.run(
        SAMPLE.tournamentId,
        player.id,
        player.teeTime,
        player.startHole,
      );
    }

    const insertGroup = db.prepare(
      `INSERT OR IGNORE INTO pairings_groups (
        event_id, day_number, day_label, play_date, group_number, wave, start_hole, tee_time,
        flight_name
      ) VALUES (?, 1, 'Day 1', ?, ?, NULL, ?, ?, ?)`,
    );
    const insertPairingPlayer = db.prepare(
      `INSERT OR IGNORE INTO pairings_players (
        event_id, day_number, group_number, player_order, player_id, player_name, photo_path
      ) VALUES (?, 1, ?, ?, ?, ?, NULL)`,
    );
    for (const group of SAMPLE.groups) {
      insertGroup.run(
        SAMPLE.tournamentId,
        SAMPLE.playDate,
        group.number,
        group.startHole,
        group.teeTime,
        group.flight,
      );
      for (const [order, playerId] of group.players.entries()) {
        const player = SAMPLE.players.find((candidate) => candidate.id === playerId);
        insertPairingPlayer.run(
          SAMPLE.tournamentId,
          group.number,
          order,
          playerId,
          player?.name ?? playerId,
        );
      }
    }

    db.prepare(
      `INSERT OR IGNORE INTO team_leaderboard_rounds (
        event_id, round_id, day_number, play_date, state, version, published_at
      ) VALUES (?, ?, 1, ?, 'final', 1, ?)`,
    ).run(SAMPLE.tournamentId, SAMPLE.roundId, SAMPLE.playDate, SAMPLE.roundPublishedAt);

    const insertLeaderboardRow = db.prepare(
      `INSERT OR IGNORE INTO team_leaderboard_rows (
        event_id, round_id, player_id, player_name, side, flight_name, category_name,
        pair_number, pair_key, gross_strokes, net_strokes, gross_points, net_points,
        holes_counted, holes_total, par_total
      ) VALUES (?, ?, ?, ?, ?, ?, 'Sample', ?, ?, ?, ?, ?, ?, 18, 18, 72)`,
    );
    const playerById = new Map(SAMPLE.players.map((player) => [player.id, player]));
    const groupByPlayerId = new Map();
    for (const group of SAMPLE.groups) {
      for (const playerId of group.players) groupByPlayerId.set(playerId, group);
    }
    for (const row of SAMPLE.leaderboardRows) {
      const player = playerById.get(row.playerId);
      const group = groupByPlayerId.get(row.playerId);
      insertLeaderboardRow.run(
        SAMPLE.tournamentId,
        SAMPLE.roundId,
        row.playerId,
        player?.name ?? row.playerId,
        row.side,
        group?.flight ?? null,
        row.pairNumber,
        row.pairKey,
        row.grossStrokes,
        row.netStrokes,
        row.grossPoints,
        row.netPoints,
      );
    }

    db.prepare(
      `INSERT OR IGNORE INTO tie_break_policies (event_id, name, procedure, version)
       VALUES (?, ?, ?, ?)`,
    ).run(
      SAMPLE.tournamentId,
      SAMPLE.tieBreak.name,
      SAMPLE.tieBreak.procedure,
      SAMPLE.tieBreak.version,
    );

    const insertHole = db.prepare(
      `INSERT OR IGNORE INTO course_holes (course_id, number, par, stroke_index)
       VALUES (?, ?, 4, ?)`,
    );
    for (let number = 1; number <= 18; number += 1) {
      insertHole.run(SAMPLE.courseId, number, number);
    }

    db.exec("COMMIT;");
  } catch (error) {
    db.exec("ROLLBACK;");
    throw error;
  }
}

/** Opens (creating if needed), migrates, seeds and returns the SQLite database. */
export function openLocalDatabase(dbPath, { reset = false } = {}) {
  const target = dbPath === ":memory:" ? ":memory:" : resolve(dbPath);
  if (target !== ":memory:") mkdirSync(dirname(target), { recursive: true });
  let db;
  try {
    db = new DatabaseSync(target);
  } catch (error) {
    throw new Error(
      `Could not open SQLite database at ${target}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  try {
    db.exec("PRAGMA foreign_keys = ON;");
    if (reset) dropAllTables(db);
    ensureSchema(db);
    seedSampleDatabase(db);
  } catch (error) {
    try {
      db.close();
    } catch {
      // Ignore close errors while reporting the original failure.
    }
    throw error;
  }
  return db;
}

export function getDatabaseCounts(db) {
  const counts = {};
  for (const table of COUNT_TABLES) {
    counts[table] = db.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get().count;
  }
  return counts;
}

/* ------------------------------------------------------------------------------------------------
 * RPC implementations: mirror the public SQL functions in supabase/migrations
 * ---------------------------------------------------------------------------------------------- */

function sampleToday(db) {
  const row = db.prepare("SELECT value FROM settings WHERE key = 'sample_today'").get();
  if (row && typeof row.value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(row.value)) {
    return row.value;
  }
  return db.prepare("SELECT date('now', 'localtime') AS today").get().today;
}

function sampleVenue(db) {
  const row = db.prepare("SELECT value FROM settings WHERE key = 'sample_venue'").get();
  if (!row || typeof row.value !== "string") return null;
  const venue = row.value.trim();
  return venue === "" ? null : venue;
}

function addIsoDays(isoDay, delta) {
  const [year, month, day] = isoDay.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + delta)).toISOString().slice(0, 10);
}

function formatHm(value) {
  if (typeof value !== "string") return null;
  const match = /^(\d{1,2}):(\d{2})/.exec(value.trim());
  if (!match) return null;
  return `${String(Number(match[1])).padStart(2, "0")}:${match[2]}`;
}

function formatHms(value) {
  if (typeof value !== "string") return null;
  const match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(value.trim());
  if (!match) return null;
  return `${String(Number(match[1])).padStart(2, "0")}:${match[2]}:${match[3] ?? "00"}`;
}

const EVENT_COLUMNS =
  "id, course_id, name, play_date, dates_json, cutoff_date, start_format, first_tee_time, " +
  "state, published, landing_featured, published_at, published_version, rules_of_play, " +
  "course_data_confirmed, created_at";

function selectEvent(db, pTournament, today) {
  if (pTournament !== null && pTournament !== undefined) {
    return (
      db.prepare(`SELECT ${EVENT_COLUMNS} FROM events WHERE id = ?`).get(String(pTournament)) ??
      null
    );
  }
  return (
    db
      .prepare(
        `SELECT ${EVENT_COLUMNS} FROM events
         ORDER BY
           CASE WHEN play_date >= ? THEN 0 ELSE 1 END,
           CASE WHEN play_date >= ? THEN play_date END ASC,
           CASE WHEN play_date < ? THEN play_date END DESC,
           created_at DESC
         LIMIT 1`,
      )
      .get(today, today, today) ?? null
  );
}

function parseEventDates(event) {
  try {
    const parsed = JSON.parse(event.dates_json);
    if (Array.isArray(parsed)) {
      const dates = parsed.filter(
        (date) => typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date),
      );
      if (dates.length > 0) return dates;
    }
  } catch {
    // Fall through to the event's play date.
  }
  return [event.play_date];
}

function countEntered(db, eventId) {
  return db
    .prepare("SELECT COUNT(*) AS count FROM registrations WHERE event_id = ? AND status = 'ok'")
    .get(eventId).count;
}

function getRelease(db, eventId) {
  const row = db
    .prepare(
      `SELECT pairings, tee_times, roster, leaderboard, photos, rules
       FROM release_state WHERE event_id = ?`,
    )
    .get(eventId);
  if (!row) {
    return {
      pairings: true,
      teeTimes: true,
      roster: true,
      leaderboard: true,
      photos: true,
      rules: true,
    };
  }
  return {
    pairings: row.pairings === 1,
    teeTimes: row.tee_times === 1,
    roster: row.roster === 1,
    leaderboard: row.leaderboard === 1,
    photos: row.photos === 1,
    rules: row.rules === 1,
  };
}

function rpcProgramme(db, pTournament) {
  const event = selectEvent(db, pTournament, sampleToday(db));
  if (!event || event.published !== 1) return null;
  const release = getRelease(db, event.id);

  const dayRows = db
    .prepare(
      `SELECT day_number, label, play_date, start_time
       FROM tournament_days
       WHERE event_id = ? AND is_playing_day = 1
       ORDER BY day_number ASC`,
    )
    .all(event.id);
  const dayPlayerStmt = db.prepare(
    `SELECT p.full_name AS name, r.tee_time AS tee_time, r.start_hole AS start_hole,
            r.tee_confirmed AS tee_confirmed
     FROM registrations r
     JOIN players p ON p.id = r.player_id
     WHERE r.event_id = ? AND r.day_number = ? AND r.status = 'ok' AND r.selected = 1
     ORDER BY CASE WHEN r.tee_confirmed = 1 THEN r.tee_time END ASC NULLS LAST,
              p.full_name ASC`,
  );
  const days = release.teeTimes
    ? dayRows.map((day) => ({
        dayNumber: day.day_number,
        label: day.label,
        playDate: day.play_date,
        startTime: formatHm(day.start_time),
        players: dayPlayerStmt.all(event.id, day.day_number).map((player) => {
          const teeTime = formatHm(player.tee_time);
          const confirmed = player.tee_confirmed === 1 && teeTime !== null;
          return {
            name: player.name,
            teeTime: confirmed ? teeTime : null,
            startHole: confirmed ? player.start_hole : null,
            confirmed,
          };
        }),
      }))
    : [];

  const rosterStmt = db.prepare(
    `SELECT p.id AS id, p.full_name AS name, p.home_course AS home_course,
            p.handicap_index AS handicap_index, p.category AS category, p.flight AS flight
     FROM registrations r
     JOIN players p ON p.id = r.player_id
     WHERE r.event_id = ? AND r.status = 'ok'
     ORDER BY p.full_name ASC`,
  );
  const players = release.roster
    ? rosterStmt.all(event.id).map((row) => ({
        id: row.id,
        name: row.name,
        homeCourse:
          typeof row.home_course === "string" && row.home_course.trim() !== ""
            ? row.home_course.trim()
            : null,
        index: typeof row.handicap_index === "number" ? row.handicap_index : null,
        category: row.category,
        flight: row.flight,
      }))
    : [];

  return {
    tournamentId: event.id,
    name: event.name,
    venue: sampleVenue(db),
    date: event.play_date,
    rulesOfPlay: release.rules ? event.rules_of_play : null,
    days,
    players,
    sample: true,
  };
}

function rpcEventList(db, variant) {
  const today = sampleToday(db);
  const venue = sampleVenue(db);
  const rows =
    variant === "open"
      ? db
          .prepare(
            `SELECT ${EVENT_COLUMNS} FROM events
             WHERE state = 'open' AND cutoff_date >= ?
             ORDER BY name`,
          )
          .all(today)
      : db.prepare(`SELECT ${EVENT_COLUMNS} FROM events WHERE state IN ('open', 'closed')`).all();

  const items = [];
  for (const row of rows) {
    const dates = parseEventDates(row);
    const lastDate = [...dates].sort().at(-1) ?? row.play_date;
    if (variant === "events" && lastDate < addIsoDays(today, -7)) continue;
    if (variant === "showcase" && lastDate < addIsoDays(today, -400)) continue;

    const payload = {
      tournamentId: row.id,
      name: row.name,
      venue,
      dates,
      startFormat: row.start_format,
      firstTeeTime: formatHm(row.first_tee_time),
      cutOffDate: row.cutoff_date,
    };
    if (variant === "events" || variant === "showcase") {
      payload.entriesOpen = row.state === "open" && row.cutoff_date >= today;
    }
    if (variant === "showcase") payload.featured = row.landing_featured === 1;
    payload.entered = countEntered(db, row.id);
    if (variant === "showcase") payload.finished = lastDate < today;
    payload.sample = true;

    items.push({ firstDate: dates[0] ?? row.play_date, name: row.name, payload });
  }
  items.sort(
    (a, b) => a.firstDate.localeCompare(b.firstDate) || a.name.localeCompare(b.name),
  );
  return items.map((item) => item.payload);
}

function rpcReleaseState(db, pTournament) {
  const event = selectEvent(db, pTournament, sampleToday(db));
  if (!event) return null;
  return { tournamentId: event.id, ...getRelease(db, event.id), sample: true };
}

function rpcTeamLeaderboard(db, pTournament) {
  const event = selectEvent(db, pTournament, sampleToday(db));
  if (!event || event.published !== 1) return null;
  const release = getRelease(db, event.id);
  if (!release.leaderboard) return null;

  const tieBreakRow = db
    .prepare("SELECT name, procedure, version FROM tie_break_policies WHERE event_id = ?")
    .get(event.id);
  const roundRows = db
    .prepare(
      `SELECT round_id, day_number, play_date, state, version, published_at
       FROM team_leaderboard_rounds
       WHERE event_id = ?
       ORDER BY day_number ASC`,
    )
    .all(event.id);
  const playerRows = db
    .prepare(
      `SELECT lr.round_id, r.day_number, r.play_date, r.state, r.version, r.published_at,
              lr.player_id, lr.player_name, lr.side, lr.flight_name, lr.category_name,
              lr.pair_number, lr.pair_key, lr.gross_strokes, lr.net_strokes, lr.gross_points,
              lr.net_points, lr.holes_counted, lr.holes_total, lr.par_total
       FROM team_leaderboard_rows lr
       JOIN team_leaderboard_rounds r
         ON r.event_id = lr.event_id AND r.round_id = lr.round_id
       WHERE lr.event_id = ?
       ORDER BY r.day_number ASC, lr.pair_key ASC,
                CASE lr.side WHEN 'member' THEN 0 WHEN 'guest' THEN 1 ELSE 2 END,
                lr.player_name ASC`,
    )
    .all(event.id);

  return {
    tournamentId: event.id,
    eventName: event.name,
    tieBreak: tieBreakRow
      ? {
          name: tieBreakRow.name,
          procedure: tieBreakRow.procedure,
          version: tieBreakRow.version,
        }
      : null,
    rounds: roundRows.map((round) => ({
      roundId: round.round_id,
      dayNumber: round.day_number,
      playDate: round.play_date,
      state: round.state,
      version: round.version,
      publishedAt: round.published_at,
    })),
    rows: playerRows.map((row) => ({
      roundId: row.round_id,
      dayNumber: row.day_number,
      playDate: row.play_date,
      state: row.state,
      version: row.version,
      publishedAt: row.published_at,
      playerId: row.player_id,
      playerName: row.player_name,
      side: row.side,
      flightName: row.flight_name,
      categoryName: row.category_name,
      pairNumber: row.pair_number,
      pairKey: row.pair_key,
      grossStrokes: row.gross_strokes,
      netStrokes: row.net_strokes,
      grossPoints: row.gross_points,
      netPoints: row.net_points,
      holesCounted: row.holes_counted,
      holesTotal: row.holes_total,
      parTotal: row.par_total,
    })),
    sample: true,
  };
}

function rpcPairings(db, pTournament, includeDay) {
  const event = selectEvent(db, pTournament, sampleToday(db));
  if (!event || event.published !== 1) return [];
  const release = getRelease(db, event.id);
  if (!release.pairings) return [];

  const rows = db
    .prepare(
      `SELECT g.day_number, g.day_label, g.play_date, g.group_number, g.wave, g.start_hole,
              g.tee_time, g.flight_name, pp.player_id, pp.player_name, pp.photo_path
       FROM pairings_groups g
       LEFT JOIN pairings_players pp
         ON pp.event_id = g.event_id
        AND pp.day_number = g.day_number
        AND pp.group_number = g.group_number
       WHERE g.event_id = ?
       ORDER BY g.day_number ASC, g.group_number ASC, pp.player_order ASC`,
    )
    .all(event.id);

  return rows.map((row) => {
    const payload = {
      tournament_id: event.id,
      tournament_name: event.name,
      play_date: row.play_date,
      start_format: event.start_format,
      first_tee_time: formatHms(event.first_tee_time),
      published_at: event.published_at,
      version: event.published_version,
      group_number: row.group_number,
      wave: row.wave,
      start_hole: row.start_hole,
      tee_time: formatHms(row.tee_time),
      flight_name: row.flight_name,
      player_id: row.player_id,
      player_name: row.player_name,
      photo_path: release.photos ? row.photo_path : null,
    };
    if (includeDay) {
      payload.day_number = row.day_number;
      payload.day_label = row.day_label;
    }
    payload.sample = true;
    return payload;
  });
}

function rpcCourseHoles(db, pTournament) {
  const event = selectEvent(db, pTournament, sampleToday(db));
  if (!event) {
    return { tournamentId: null, courseName: null, confirmed: false, holes: [], sample: true };
  }
  const course = db.prepare("SELECT id, name FROM courses WHERE id = ?").get(event.course_id);
  if (!course) {
    return { tournamentId: null, courseName: null, confirmed: false, holes: [], sample: true };
  }
  const holeRows = db
    .prepare(
      `SELECT number, par, stroke_index
       FROM course_holes WHERE course_id = ? ORDER BY number ASC`,
    )
    .all(course.id);

  const numbers = new Set(holeRows.map((hole) => hole.number));
  const strokeIndexes = new Set(holeRows.map((hole) => hole.stroke_index));
  const holesValid =
    holeRows.length === 18 &&
    numbers.size === 18 &&
    strokeIndexes.size === 18 &&
    holeRows.every(
      (hole) =>
        hole.number >= 1 &&
        hole.number <= 18 &&
        hole.par >= 3 &&
        hole.par <= 6 &&
        hole.stroke_index >= 1 &&
        hole.stroke_index <= 18,
    );

  if (event.course_data_confirmed !== 1 || !holesValid) {
    return { tournamentId: event.id, courseName: null, confirmed: false, holes: [], sample: true };
  }

  return {
    tournamentId: event.id,
    courseName: course.name,
    confirmed: true,
    holes: holeRows.map((hole) => ({
      number: hole.number,
      par: hole.par,
      strokeIndex: hole.stroke_index,
    })),
    sample: true,
  };
}

const RPC_HANDLERS = {
  public_programme: (db, args) => rpcProgramme(db, args.p_tournament),
  public_showcase_events: (db) => rpcEventList(db, "showcase"),
  public_events: (db) => rpcEventList(db, "events"),
  public_open_events: (db) => rpcEventList(db, "open"),
  public_pairings_by_day: (db, args) => rpcPairings(db, args.p_tournament, true),
  public_pairings: (db, args) => rpcPairings(db, args.p_tournament, false),
  public_release_state: (db, args) => rpcReleaseState(db, args.p_tournament),
  public_team_leaderboard: (db, args) => rpcTeamLeaderboard(db, args.p_tournament),
  public_course_holes: (db, args) => rpcCourseHoles(db, args.p_tournament),
};

/* ------------------------------------------------------------------------------------------------
 * HTTP server
 * ---------------------------------------------------------------------------------------------- */

function writeCorsHeaders(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader(
    "Access-Control-Allow-Headers",
    "apikey, authorization, content-type, accept, prefer, x-client-info, x-supabase-api-version",
  );
  res.setHeader("Access-Control-Max-Age", "86400");
}

function sendJson(res, status, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  writeCorsHeaders(res);
  for (const [name, value] of Object.entries(extraHeaders)) res.setHeader(name, value);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store",
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolveBody, rejectBody) => {
    const chunks = [];
    let size = 0;
    let tooLarge = false;
    req.on("data", (chunk) => {
      if (tooLarge) return;
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        tooLarge = true;
        chunks.length = 0;
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (tooLarge) {
        rejectBody(new BadRequestError("Request body is too large"));
        return;
      }
      const text = Buffer.concat(chunks).toString("utf8").trim();
      if (text === "") {
        resolveBody({});
        return;
      }
      let parsed;
      try {
        parsed = JSON.parse(text);
      } catch {
        rejectBody(new BadRequestError("Request body must be valid JSON"));
        return;
      }
      if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
        rejectBody(new BadRequestError("Request body must be a JSON object"));
        return;
      }
      resolveBody(parsed);
    });
    req.on("error", (error) => rejectBody(error));
  });
}

function normalizeRpcArgs(body) {
  if (!Object.prototype.hasOwnProperty.call(body, "p_tournament")) {
    return { p_tournament: null };
  }
  const value = body.p_tournament;
  if (value === null || value === undefined) return { p_tournament: null };
  if (typeof value === "string") {
    return { p_tournament: value.trim() === "" ? null : value };
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return { p_tournament: String(value) };
  }
  throw new BadRequestError("p_tournament must be a string or null");
}

function queryRpcArgs(url) {
  const value = url.searchParams.get("p_tournament");
  if (value === null || value.trim() === "" || value.trim().toLowerCase() === "null") {
    return { p_tournament: null };
  }
  return { p_tournament: value };
}

async function handleRequest(req, res, db, dbPath) {
  const method = req.method ?? "GET";

  if (method === "OPTIONS") {
    writeCorsHeaders(res);
    res.writeHead(204);
    res.end();
    return;
  }

  let url;
  try {
    url = new URL(req.url ?? "/", "http://localhost");
  } catch {
    sendJson(res, 400, { code: "LOCAL_HOST_BAD_REQUEST", message: "Invalid request URL" });
    return;
  }

  if (url.pathname === "/health") {
    if (method !== "GET") {
      sendJson(
        res,
        405,
        { code: "LOCAL_HOST_METHOD_NOT_ALLOWED", message: "Use GET /health" },
        { Allow: "GET, OPTIONS" },
      );
      return;
    }
    sendJson(res, 200, {
      ok: true,
      service: SERVICE_NAME,
      sample: true,
      database: dbPath,
      counts: getDatabaseCounts(db),
      rpcs: SUPPORTED_RPCS,
    });
    return;
  }

  const rpcMatch = /^\/rest\/v1\/rpc\/([^/]+)$/.exec(url.pathname);
  if (rpcMatch) {
    if (method !== "POST" && method !== "GET") {
      sendJson(
        res,
        405,
        { code: "LOCAL_HOST_METHOD_NOT_ALLOWED", message: "Use POST or GET" },
        { Allow: "GET, POST, OPTIONS" },
      );
      return;
    }

    let fn;
    try {
      fn = decodeURIComponent(rpcMatch[1]);
    } catch {
      sendJson(res, 400, { code: "LOCAL_HOST_BAD_REQUEST", message: "Invalid function name" });
      return;
    }

    if (!Object.prototype.hasOwnProperty.call(RPC_HANDLERS, fn)) {
      sendJson(res, 404, {
        code: "PGRST202",
        message: `Could not find the function public.${fn} in the schema cache`,
        details: `Supported local host functions: ${SUPPORTED_RPCS.join(", ")}`,
        hint: null,
      });
      return;
    }

    let args;
    try {
      if (method === "POST") {
        const body = await readJsonBody(req);
        args = normalizeRpcArgs(body);
      } else {
        args = queryRpcArgs(url);
      }
    } catch (error) {
      if (error instanceof BadRequestError) {
        sendJson(res, 400, { code: "LOCAL_HOST_BAD_REQUEST", message: error.message });
        return;
      }
      throw error;
    }

    const payload = RPC_HANDLERS[fn](db, args);
    sendJson(res, 200, payload);
    return;
  }

  sendJson(res, 404, {
    code: "LOCAL_HOST_NOT_FOUND",
    message: `Not found: ${method} ${url.pathname}`,
  });
}

function urlHostForBind(bind) {
  if (bind === "0.0.0.0" || bind === "::") return "127.0.0.1";
  if (bind.includes(":") && !bind.startsWith("[")) return `[${bind}]`;
  return bind;
}

/**
 * Starts the local host. With no options it reads LOCAL_HOST_* variables and uses the
 * documented defaults. Returns { server, db, dbPath, bind, port, url, close }.
 */
export async function startLocalHost(options = {}) {
  const rawDbPath = options.dbPath ?? process.env.LOCAL_HOST_DB;
  const dbPath = resolveDbPath(rawDbPath);
  const bind = String(options.bind ?? process.env.LOCAL_HOST_BIND ?? DEFAULT_BIND);
  const port = normalizePort(options.port ?? process.env.LOCAL_HOST_PORT ?? DEFAULT_PORT);
  const quiet = options.quiet === true;
  const reset = options.reset === true;

  const db = openLocalDatabase(dbPath, { reset });
  const server = createServer((req, res) => {
    const startedAt = Date.now();
    if (!quiet) {
      res.on("finish", () => {
        console.log(`[local-host] ${req.method} ${req.url} ${res.statusCode} ${Date.now() - startedAt}ms`);
      });
    }
    handleRequest(req, res, db, dbPath === ":memory:" ? ":memory:" : resolve(dbPath)).catch(
      (error) => {
        console.error(
          `[local-host] request failed: ${error instanceof Error ? (error.stack ?? error.message) : String(error)}`,
        );
        if (!res.headersSent) {
          sendJson(res, 500, {
            code: "LOCAL_HOST_ERROR",
            message: "Local host request failed.",
          });
        } else if (!res.writableEnded) {
          res.end();
        }
      },
    );
  });

  try {
    await new Promise((resolveListen, rejectListen) => {
      const onError = (error) => rejectListen(error);
      server.once("error", onError);
      server.listen(port, bind, () => {
        server.off("error", onError);
        resolveListen();
      });
    });
  } catch (error) {
    try {
      db.close();
    } catch {
      // Ignore close errors while reporting the listen failure.
    }
    throw error;
  }

  const address = server.address();
  const actualPort = typeof address === "object" && address !== null ? address.port : port;
  let closed = false;
  const close = async () => {
    if (closed) return;
    closed = true;
    await new Promise((resolveClose) => {
      server.close(() => resolveClose());
      if (typeof server.closeIdleConnections === "function") server.closeIdleConnections();
    });
    try {
      db.close();
    } catch {
      // The database may already be closed.
    }
  };

  return {
    server,
    db,
    dbPath: dbPath === ":memory:" ? ":memory:" : resolve(dbPath),
    bind,
    port: actualPort,
    url: `http://${urlHostForBind(bind)}:${actualPort}`,
    close,
  };
}

/* ------------------------------------------------------------------------------------------------
 * CLI
 * ---------------------------------------------------------------------------------------------- */

const USAGE = `Usage: node scripts/local-host.mjs [--port 54321] [--bind 0.0.0.0] [--db <path>] [--reset]

Serves the read-only public golfer RPCs from a local SQLite database seeded with fictional
sample data (not IGCC data).

Environment variables (flags override them):
  LOCAL_HOST_PORT   HTTP port (default 54321)
  LOCAL_HOST_BIND   Interface to bind (default 0.0.0.0, reachable on the same Wi-Fi)
  LOCAL_HOST_DB     SQLite file (default <repo>/.local-host/teeline.db)

Options:
  --port <port>     HTTP port
  --bind <address>  Interface to bind
  --db <path>       SQLite database file
  --reset           Drop the local host tables, recreate the schema and reseed sample data
  --help            Show this help`;

function parseCliArgs(argv) {
  const flags = { help: false, reset: false };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--reset") {
      flags.reset = true;
    } else if (arg === "--help" || arg === "-h") {
      flags.help = true;
    } else if (arg === "--port" || arg === "--db" || arg === "--bind") {
      const value = argv[index + 1];
      if (value === undefined) throw new Error(`${arg} needs a value`);
      flags[arg.slice(2)] = value;
      index += 1;
    } else if (arg.startsWith("--port=") || arg.startsWith("--db=") || arg.startsWith("--bind=")) {
      const separator = arg.indexOf("=");
      flags[arg.slice(2, separator)] = arg.slice(separator + 1);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return flags;
}

function listLanAddresses() {
  const addresses = [];
  for (const entries of Object.values(networkInterfaces())) {
    for (const entry of entries ?? []) {
      if ((entry.family === "IPv4" || entry.family === 4) && !entry.internal) {
        addresses.push(entry.address);
      }
    }
  }
  return [...new Set(addresses)];
}

function printBanner(host, didReset) {
  console.log(`${SERVICE_NAME} (read-only sample data)`);
  console.log(`  Listening: ${host.bind}:${host.port}`);
  console.log(`  Health:    http://localhost:${host.port}/health`);
  console.log(`  RPC base:  http://localhost:${host.port}/rest/v1/rpc`);
  if (host.bind === "0.0.0.0" || host.bind === "::") {
    const addresses = listLanAddresses();
    console.log(
      addresses.length > 0
        ? `  Wi-Fi/LAN: ${addresses.map((address) => `http://${address}:${host.port}`).join(", ")}`
        : "  Wi-Fi/LAN: no non-loopback IPv4 address found",
    );
  }
  console.log(`  Database:  ${host.dbPath}${didReset ? " (reset and reseeded)" : ""}`);
  console.log("  Sample:    fictional preview data only (not IGCC data)");
  console.log("  Press Ctrl+C to stop.");
}

async function main(argv) {
  let flags;
  try {
    flags = parseCliArgs(argv);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    console.error("");
    console.error(USAGE);
    process.exitCode = 1;
    return;
  }
  if (flags.help) {
    console.log(USAGE);
    return;
  }

  let host;
  try {
    host = await startLocalHost({
      dbPath: flags.db,
      port: flags.port,
      bind: flags.bind,
      reset: flags.reset,
      quiet: false,
    });
  } catch (error) {
    console.error(
      `Could not start the local host: ${error instanceof Error ? error.message : String(error)}`,
    );
    process.exitCode = 1;
    return;
  }

  printBanner(host, flags.reset);

  let stopping = false;
  const stop = async () => {
    if (stopping) return;
    stopping = true;
    try {
      await host.close();
    } finally {
      process.exit(0);
    }
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
}

const entryPath = process.argv[1] ? resolve(process.argv[1]).toLowerCase() : "";
if (entryPath !== "" && entryPath === fileURLToPath(import.meta.url).toLowerCase()) {
  main(process.argv.slice(2));
}
