# Local host service (laptop SQLite database)

The TeeLine golfer app needs a database. Docker and the local Supabase stack are unreliable on
this laptop because their data lives on the failing `S:` drive. This local host is a small
read-only HTTP service that runs with Node and SQLite on the laptop and answers the same public
Supabase REST RPC calls the Expo app already makes.

It is a **sample host**. The SQLite file holds only the fictional sample data from
`packages/core/src/sample/guest.ts`. It is not the club database, has no sign-in and accepts any
`apikey` header. No real IGCC members, course ratings or results are in it.

## What it serves

- `GET /health`: health, database path and row counts.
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

There are no write endpoints, no auth, no private tables and no connection to Supabase or
Postgres.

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
  "rpcs": ["public_programme", "..."]
}
```

### Options and environment

| Setting | Default | Meaning |
| --- | --- | --- |
| `--port <n>` / `LOCAL_HOST_PORT` | `54321` | HTTP port |
| `--bind <addr>` / `LOCAL_HOST_BIND` | `0.0.0.0` | Interface to bind; `0.0.0.0` listens on localhost and Wi-Fi |
| `--db <path>` / `LOCAL_HOST_DB` | `<repo>/.local-host/teeline.db` | SQLite database file |
| `--reset` | off | Drop the local host tables, recreate the schema and reseed sample data |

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
  `team_leaderboard_rows`, `tie_break_policies` and `course_holes`.
- Seeding is idempotent: starting the host again keeps the same rows and never duplicates them.
- `--reset` (or deleting the `.local-host` folder) restores the original sample data. Reset is
  destructive for this local sample file only.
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

- Any non-empty key works because this host ignores `apikey` and `Authorization`. Use
  `local-host-key` so it is obvious it is not a real Supabase key.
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
- **My Golf** and **Score** stay in their honest sign-in-not-available states. This host has no
  auth or personal data.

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

## Tests

Node's built-in test runner covers the host with no installed packages:

```powershell
node --test scripts/local-host.test.mjs
```

The tests start the host on an ephemeral port with a temporary SQLite database and check
`/health`, every supported RPC's payload shape and counts, unknown function 404, malformed body
400, CORS preflight, explicit/unknown tournament ids, and seed idempotency and reset.

## What is not covered

- Sign-in, sessions, auth, RLS, private player data, My Golf, scorecard entry, offline sync or
  any other personal screen.
- Any write path: registration, score submission, desk actions, organizer or admin data.
- Any public RPC not listed above (for example `public_event_archive`, `public_player_scorecard`,
  `public_player_photos`, player portal RPCs or scorecard RPCs).
- Supabase Storage photos, Realtime, Auth endpoints, Edge Functions, Studio or the Supabase
  JavaScript client's table endpoints.
- Real club data, real IGCC members, real hole ratings or real results. The host does not read
  the production database or any export.
- HTTPS/TLS, internet exposure, multiple hosts or high availability. It is a local Wi-Fi sample
  host for the laptop.
