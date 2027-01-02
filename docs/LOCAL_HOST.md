# Local host service (laptop SQLite database)

The TeeLine golfer app needs a database. Docker and the local Supabase stack are unreliable on
this laptop because their data lives on the failing `S:` drive. This local host is a small HTTP
service that runs with Node and SQLite on the laptop, answers the same public Supabase REST RPC
calls the Expo app already makes, and adds a local sample personal API (`/local/*`) for trying a
signed-in flow without cloud Supabase.

It is a **sample host**. The SQLite file holds only the fictional sample data from
`packages/core/src/sample/guest.ts` plus two fixed local sample accounts. It is not the club
database, has no real sign-in and no connection to Supabase. No real IGCC members, course
ratings or results are in it. Public RPCs accept any `apikey` header; `/local/*` uses local
sample bearer tokens.

## What it serves

- `GET /health`: health, database path, public row counts, local account/session/scorecard counts
  and supported RPC names.
- `OPTIONS *` (and any `OPTIONS` request): CORS preflight, `204`.
- `POST /rest/v1/rpc/<fn>` (and `GET` with `?p_tournament=<id>`): the public read-only RPCs the
  Expo guest screens call:
  `public_programme`, `public_showcase_events`, `public_events`, `public_open_events`,
  `public_pairings_by_day`, `public_pairings`, `public_release_state`, `public_team_leaderboard`,
  `public_course_holes`.
- Unknown functions return `404` JSON with Supabase's missing-function code `PGRST202`, so the
  app's existing fallback logic works.
- Malformed request bodies return `400` JSON. Server errors return `500` JSON without a stack
  trace in the response.
- `/local/*`: local sample personal endpoints (login, logout, own profile and entry, own
  scorecard) for the two seeded sample accounts. See "Local sample accounts and personal API"
  below.

The public RPCs remain read-only. The only local writes are sample sessions (login/logout) and
the signed-in sample player's own scorecard. There is no connection to Supabase or Postgres.

## Prerequisites

- Node.js 24 or newer on the laptop. The script uses Node's built-in `node:sqlite`, `node:http`
  and `node:test`, so there is nothing to install and no `pnpm install` is needed for the host.
  Node 24 prints a one-line `ExperimentalWarning: SQLite is an experimental feature`; it is
  harmless.
- The phone and the laptop on the same Wi-Fi network.

## Start the host

From the repository root, start it and leave the terminal open while testing:

```powershell
node scripts/local-host.mjs
```

By default it binds `0.0.0.0:54321` so phones on the same Wi-Fi can reach it. The terminal prints
the local URL, the detected Wi-Fi/LAN address(es) and the database path. Stop it with `Ctrl+C`.

Check it from the laptop:

```powershell
Invoke-RestMethod http://localhost:54321/health
```

or open `http://localhost:54321/health` in a browser. From a phone on the same Wi-Fi, open
`http://192.168.1.142:54321/health`. The answer looks like:

```json
{
  "ok": true,
  "service": "teeline-local-host",
  "sample": true,
  "database": "C:\\Dev\\...\\.local-host\\teeline.db",
  "counts": {
    "events": 1,
    "players": 6,
    "registrations": 6,
    "pairings_groups": 3,
    "pairings_players": 6,
    "team_leaderboard_rounds": 1,
    "team_leaderboard_rows": 6,
    "course_holes": 18,
    "release_state": 1
  },
  "local": {
    "accounts": 2,
    "sessions": 0,
    "scorecards": 0
  },
  "rpcs": ["public_programme", "..."]
}
```

The `counts` object is unchanged. `local` reports the local personal tables: seeded accounts,
active/expired session rows and saved scorecard rows.

### Options and environment

| Setting | Default | Meaning |
| --- | --- | --- |
| `--port <n>` / `LOCAL_HOST_PORT` | `54321` | HTTP port |
| `--bind <addr>` / `LOCAL_HOST_BIND` | `0.0.0.0` | Interface to bind; `0.0.0.0` listens on localhost and Wi-Fi |
| `--db <path>` / `LOCAL_HOST_DB` | `<repo>/.local-host/teeline.db` | SQLite database file |
| `--reset` | off | Drop the local host tables (including local sessions and scorecards), recreate the schema and reseed sample data |

Flags override environment variables. A relative `--db` path resolves from the current directory.
The database directory is created automatically and `.local-host/` is gitignored.

```powershell
# Reset the sample database (stop the host first with Ctrl+C)
node scripts/local-host.mjs --reset

# Use a different port or keep the database off the S: drive
node scripts/local-host.mjs --port 54321 --db C:\teeline-local\teeline.db
```

## Database file and reset

- Default path: `<repo>\.local-host\teeline.db` (gitignored). The folder, schema and seed data are
  created on first run.
- The schema has real tables: `settings`, `courses`, `events`, `release_state`, `tournament_days`,
  `players`, `registrations`, `pairings_groups`, `pairings_players`, `team_leaderboard_rounds`,
  `team_leaderboard_rows`, `tie_break_policies`, `course_holes`, and the local personal tables
  `local_accounts`, `local_sessions`, `local_scorecards` and `local_scorecard_holes`.
- Seeding is idempotent: starting the host again keeps the same rows, never duplicates them and
  never recreates the two sample accounts if they already exist.
- `--reset` (or deleting the `.local-host` folder) drops every table, including local sessions
  and scorecards, recreates the schema and reseeds the sample event, six players and the two
  sample accounts. Reset is destructive for this local sample file only.
- If the repository or worktree sits on the unreliable `S:` drive, point `--db` or
  `LOCAL_HOST_DB` at a path on `C:` so SQLite writes stay off `S:`.

The seed matches the bundled sample fixtures:

- Event "Sample Club Championship" at "Sample Golf Club", single day 2027-02-13, entry cut-off
  2027-02-06, two-tee start, first tee 07:00, state open, published, featured.
- Six players, Sample Player A to F, all category "Sample", index null.
- Three two-player groups on Day 1: group 1 at 07:00 from hole 1 (Class A, A and B), group 2 at
  07:08 from hole 1 (Class A, C and D), group 3 at 07:16 from hole 10 (Class B, E and F).
- Three team pairs with one final round (18/18 holes, par 72): pair 1 A/B (net 42), pair 2 C/D
  (net 37), pair 3 E/F (net 33). Tie-break: "Sample countback on the last nine holes."
- 18 placeholder course holes labelled "Sample Course (placeholder values)": every par 4 and
  stroke index equal to the hole number. These are placeholders, not IGCC's real ratings.
- All six public release keys are released (`true`).
- The sample snapshot date is fixed at 2027-01-01 in `settings.sample_today` so the sample event
  stays listed and entry flags stay stable regardless of when the host is started.

## Local sample accounts and personal API

This is a local sample personal flow so the app can be tried end to end without cloud Supabase.
It is not production authentication and holds only the fictional sample dataset.

### Sample login credentials

| Email | PIN | Player | Player id |
| --- | --- | --- | --- |
| `a@sample.local` | `1111` | Sample Player A | `sample-p1` |
| `b@sample.local` | `2222` | Sample Player B | `sample-p2` |

- The startup banner also prints these two sample logins.
- Email lookup is trimmed and case-insensitive (`A@Sample.LOCAL` works).
- Only a PIN hash is stored: `sha256(pin + ":" + lowercase email)`, 64 hex characters in
  `local_accounts.pin_hash`. The raw PIN is never stored in the database.
- Sessions are random 32-byte hex tokens stored in `local_sessions` for 30 days. Send them as
  `Authorization: Bearer <token>`. Logout deletes the session row.
- Security note: these fixed sample PINs, long-lived bearer tokens and plain HTTP are for the
  laptop sample host only. Do not reuse real PINs or real emails, do not treat this as production
  auth, and do not expose this host to the internet. Anyone on the same Wi-Fi who knows a sample
  login can read and change that sample player's card.

### Endpoints

All responses are JSON with CORS headers (`Access-Control-Allow-Origin: *`); `OPTIONS` answers
`204`. Error responses carry an `error` code and never a stack trace. Wrong methods return `405`
with an `Allow` header and `{ "error": "method_not_allowed" }`.

#### `POST /local/login`

Body `{ "email": "a@sample.local", "pin": "1111" }`.

- `200`: `{ "token": "<64 hex>", "player": { "id", "name", "email", "homeCourse", "index",
  "flight", "category" } }`. Sample Player A's profile is `id: "sample-p1"`, `name: "Sample
  Player A"`, `email: "a@sample.local"`, `homeCourse: "Sample Golf Club"`, `index: null`,
  `flight: "Class A"`, `category: "Sample"`. Sample Player B has `id: "sample-p2"`, `name:
  "Sample Player B"`, `email: "b@sample.local"`, `flight: "Class A"`.
- `401`: `{ "error": "invalid_credentials" }` for an unknown email, wrong PIN, or missing or
  non-string email/PIN.
- `400`: `{ "error": "bad_request", "message": "..." }` for malformed JSON or a non-object body.

#### `POST /local/logout`

Requires `Authorization: Bearer <token>`.

- `200`: `{ "ok": true }` and the session is deleted.
- `401`: `{ "error": "unauthorized" }` if the token is missing, invalid, expired or already
  revoked. A second logout with the same token returns `401`.

#### `GET /local/me`

Requires `Authorization: Bearer <token>`.

- `200`: `{ "player", "event", "entry" }`.
  - `player`: the same profile shape as login.
  - `event`: `{ "id", "name", "venue", "dates": [play_date] }` for the sample event
    `sample-club-championship` (`venue` comes from the `sample_venue` setting, `dates` is
    `["2027-02-13"]`), or `null`.
  - `entry`: `{ "tournamentId", "dayNumber", "date", "teeTime", "startHole", "flight",
    "playingHandicap", "partners": [{ "name" }] }` or `null` when the player has no active
    registration for the event. `teeTime` is `HH:MM` (`"07:00"`). `startHole` and `flight` come
    from the player's pairings group, falling back to the registration and player. `partners`
    are the other players in the same pairings group (names only). `playingHandicap` is `null`
    because the sample players have no handicap index.
- `401`: `{ "error": "unauthorized" }` for a missing, invalid or expired token.

#### `GET /local/scorecard?tournamentId=<id>&dayNumber=<n>`

Requires `Authorization: Bearer <token>`. Only `tournamentId=sample-club-championship` with
`dayNumber=1` is supported.

- `200`: `{ "tournamentId", "roundId": "sample-round-1", "dayNumber", "playDate":
  "2027-02-13", "status": "draft" | "submitted", "holes": [{ "number", "par", "strokeIndex",
  "strokes": number | null } x 18], "gross": number | null, "toPar": number | null }`.
- The default card has every `strokes` set to `null`, `status: "draft"`, `gross: null` and
  `toPar: null`; reading a default card does not create a database row.
- `par` and `strokeIndex` come from `course_holes` (the placeholder sample course: par 4 and
  stroke index equal to the hole number).
- `gross` is the sum of the entered strokes and is `null` when no hole has strokes. `toPar` is
  `gross` minus the sum of the pars of the entered holes, and is `null` when `gross` is `null`.
- `400` `{ "error": "bad_request", "message" }`: missing or invalid `tournamentId` or `dayNumber`.
- `401` `{ "error": "unauthorized" }`: missing, invalid or expired token.
- `404` `{ "error": "not_found" }`: unknown event or unsupported day.
- `403` `{ "error": "forbidden" }`: the player has no active registration for the event.

#### `POST /local/scorecard`

Requires `Authorization: Bearer <token>`. Body:

```json
{
  "tournamentId": "sample-club-championship",
  "dayNumber": 1,
  "submit": false,
  "holes": [{ "number": 1, "strokes": 5 }, { "number": 2, "strokes": null }]
}
```

- `holes` must contain 1 to 18 entries. Each entry needs a unique integer `number` from 1 to 18.
  `strokes` must be an integer from 1 to 20, or `null`/absent to clear that hole. `submit` is
  optional and must be a boolean when present.
- Provided holes are upserted; unmentioned holes keep their saved strokes; a `null` or absent
  `strokes` clears that hole. `status` becomes `submitted` when `submit` is `true`, otherwise
  `draft` (posting a draft update to a submitted card sets it back to `draft`).
- `200`: the same scorecard shape as `GET /local/scorecard`, read back after saving.
- `400`: `{ "error": "bad_request", "message" }` for malformed JSON or an invalid payload
  (including a non-integer or out-of-range hole number or strokes, duplicate holes, an empty or
  oversized `holes` array, or a non-boolean `submit`).
- `401` / `403` / `404`: same meaning as `GET /local/scorecard`.
- The card is always keyed by the signed-in token's player. Any `playerId` sent by the client is
  ignored, so one player can never read or change another player's card.

## Wi-Fi, LAN IP and Windows Firewall

- The laptop's Wi-Fi address is `192.168.1.142`. If the phone cannot connect, check `ipconfig`
  first because DHCP may hand out a different address; the terminal banner also prints the
  detected LAN URLs.
- On first run Windows Defender Firewall may ask to allow Node.js. Allow it on **Private
  networks** only. If the prompt does not appear and the phone times out, run this once in an
  Administrator PowerShell to allow inbound TCP 54321 on the Private profile:

  ```powershell
  New-NetFirewallRule -DisplayName "TeeLine local host (TCP 54321)" -Direction Inbound -Protocol TCP -LocalPort 54321 -Action Allow -Profile Private
  ```

  Change the port if you use `--port`. To remove the rule when finished:

  ```powershell
  Remove-NetFirewallRule -DisplayName "TeeLine local host (TCP 54321)"
  ```

- Make sure the Wi-Fi network profile is **Private**, not Public. Also check the router does not
  block phone-to-laptop traffic (client/AP isolation). Test with the phone browser opening
  `http://192.168.1.142:54321/health` before changing app settings.
- The host is plain HTTP for local Wi-Fi only. Do not forward the port on the router or expose it
  to the internet.

## Point the Expo app at the host

Build or run the app with these public environment variables on the laptop:

```powershell
cd apps/mobile
$env:EXPO_PUBLIC_SUPABASE_URL = "http://192.168.1.142:54321"
$env:EXPO_PUBLIC_SUPABASE_ANON_KEY = "local-host-key"
Remove-Item Env:EXPO_PUBLIC_DEMO -ErrorAction SilentlyContinue
pnpm start
```

- Any non-empty key works for the public RPCs because the host ignores `apikey` and
  `Authorization` there. Use `local-host-key` so it is obvious it is not a real Supabase key.
- `/local/*` does not use `apikey`; it uses the `Authorization: Bearer <token>` session token
  returned by `POST /local/login` with one of the sample logins above.
- Do not set `EXPO_PUBLIC_DEMO=1`: demo mode forces the app's built-in offline sample preview and
  makes no network calls, so it would never reach this host.
- Expo inlines `EXPO_PUBLIC_*` values at bundle time. Restart the dev server (or rebuild the app)
  after changing them. The existing APK was built without these values, so it needs a rebuild
  with the two variables set, or use the Expo dev server / Expo Go.
- The phone must be on the same Wi-Fi network as the laptop.
- The host is plain HTTP. Expo Go and debug builds can normally reach local HTTP addresses; if a
  standalone Android release build rejects cleartext HTTP, test with Expo Go or a development
  build. Allow cleartext for a dev build later only if needed; do not ship it to production.

With the two variables set, the app uses its live public-data path and calls this host:

- **Home**: Sample Club Championship, 2027-02-13, from `public_programme` and
  `public_showcase_events`. The phase (Upcoming, Live now, Completed) comes from the phone's date.
  Note: the live Home screen's Venue row currently displays a fixed app constant,
  "Iloilo Golf and Country Club", not a value from the RPC. The host data still says "Sample Golf
  Club"; the event name and other screens clearly say Sample. App source was not changed here.
- **Schedule**: Day 1 with three groups, starting holes 1, 1 and 10, tee times 07:00, 07:08 and
  07:16, flights Class A, Class A and Class B, players Sample Player A to F. It reads
  `public_pairings_by_day`, `public_release_state` and falls back to `public_pairings` only if
  the day function is missing.
- **Leaderboard**: Final, three sample pairs ranked by net points 42, 37 and 33, from
  `public_team_leaderboard`, `public_release_state` and `public_programme`.
- **Course**: "Sample Course (placeholder values)" with 18 placeholder holes (par 4, stroke index
  equals hole number) from `public_course_holes`.
- **My Golf** and **Score** still show their honest sign-in-not-available states in this app
  build, because wiring the personal screens is a separate change. The host already offers the
  local sample personal API (`/local/login`, `/local/me`, `/local/scorecard`) with the two
  sample accounts above.

## Sample-data honesty

- Every value in the database is fictional and comes from the bundled sample fixtures: event,
  venue, players A to F, pairings, standings, tie-break, rules and placeholder course holes.
- The course is explicitly labelled "Sample Course (placeholder values)". The 18 holes are
  placeholders (all par 4, stroke index 1 to 18), not IGCC's real hole data or ratings.
- JSON responses include `sample: true` where the parser allows an extra field. The app's @teeline
  parsers ignore that field safely.
- When the app is configured with `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`,
  it uses its **live** path and does **not** show the built-in "Sample data" badge or notice.
  Treat anything from this host as sample preview data, not club data.
- The local personal flow uses the same fictional sample dataset: Sample Player A and Sample
  Player B, the sample event, its sample pairings and the placeholder course holes. Login
  profiles, entries, partners and scorecards are local sample data, not IGCC members, results or
  official cards.
- The sample PINs (`1111`, `2222`) are fixed fictional credentials for this laptop host only.
  PIN hashes, session tokens and scorecards live in the local SQLite file and are never sent to
  Supabase. Treat the whole host as a local preview, not a secure or production service.

## Tests

Node's built-in test runner covers the host with no installed packages:

```powershell
node --test scripts/local-host.test.mjs
```

The tests start the host on an ephemeral port with a temporary SQLite database and check
`/health`, every supported RPC's payload shape and counts, unknown function 404, malformed body
400, CORS preflight, explicit/unknown tournament ids, and seed idempotency and reset. A second
suite covers the local personal flow: seeded accounts and PIN hashing, login success and failure,
bearer token and expiry handling, `/local/me` profile/entry/partners for both sample players and
a player without an entry, default/draft/submitted scorecards with gross and toPar, partial
upserts and hole clearing, invalid payload rejection, unregistered player 403, player isolation,
logout revocation, persistence across a host restart, reset, and CORS/405 handling.

## What is not covered

- Real authentication, PIN or password reset, email verification, rate limiting, account
  creation, RLS, roles or production sessions. The `/local/*` accounts are two fixed local
  sample logins.
- The mobile app's personal screens (sign-in, personal Home, My Golf, Score entry) are not wired
  to `/local/*` in this build; app source is unchanged.
- Official score submission or organizer/desk confirmation. Local scorecards stay in the local
  SQLite file and are never sent to Supabase.
- Registration or other write paths, organizer or admin data, and multiple events or days (only
  the sample event and Day 1 are open to local scorecards).
- Any public RPC not listed above (for example `public_event_archive`, `public_player_scorecard`,
  `public_player_photos`, player portal RPCs or scorecard RPCs).
- Supabase Storage photos, Realtime, Auth endpoints, Edge Functions, Studio or the Supabase
  JavaScript client's table endpoints.
- Real club data, real IGCC members, real hole ratings or real results. The host does not read
  the production database or any export.
- HTTPS/TLS, internet exposure, multiple hosts or high availability. It is a local Wi-Fi sample
  host for the laptop.
