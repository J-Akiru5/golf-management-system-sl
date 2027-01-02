# Golfer app sprint — 15 January 2027

Autonomous delivery board for the golfer app (plan engraved in `docs/spec/IGCC_Tournament_Desk.md`,
"Golfer app and UX refresh"). Last updated: 31 December 2026 (all six web screens and the Expo
scaffold merged to develop and promoted to staging; scorecard follow-up in progress).

**Deadline:** live and usable before **15 January 2027**.
**Authority:** `docs/spec/IGCC_Tournament_Desk.md`, plus `docs/brand/README.md` and the brand
guidelines v1.0 (palette and type below are binding; the mockup's colours are not).

## Brand constants (do not deviate)

- Forest `#073D2E`, Gold `#B89550` (marks/rules on ivory, never body text), Gold on forest `#D7B568`,
  Gold ink `#755719` (text-size gold on ivory), Ivory `#F7F5EE`, Muted green `#8DB39B`,
  Charcoal `#171C19`. Reuse `src/app/globals.css` tokens.
- Type: Bebas Neue (uppercase display), Cormorant Garamond SemiBold (event names, sentence case),
  Geist (UI/body, tabular numerals), Manrope (UI titles). Wordmark is SVG artwork, never retyped.
- Logo: flag-height clear space; 120/90/24 px minimums; reverse on forest/charcoal; no stretch,
  recolour, outline, shadow or busy background.
- WCAG 2.2 AA, 44 px targets, locales en/tl/hil/ceb.

## Worktree map

| Task | Branch | Worktree | Scope | Depends on | Status |
| --- | --- | --- | --- | --- | --- |
| T0.1 | `docs/golfer-app-ssot` | `.worktrees/teeo-accommodate` | SSOT, sprint board | — | done |
| T0.3 | `feat/golfer-tokens` | `.worktrees/golfer-tokens` | `packages/tokens` from official tokens; contrast tests; no app CSS change | T0.1 | done (`bc83a41d`) |
| T0.4 | `feat/golfer-shell` | `.worktrees/golfer-shell` | Golfer/public bottom-tab shell (Home, Schedule, Course, Leaderboard, My Golf, context Score), guest public version, reusing `(player)` + public shells | T0.1 | done (`b798ea4b`) |
| T1.1 | `feat/golfer-home` | `.worktrees/golfer-home` | Home: tee-off card, flight partners, quick tiles (signed-in `/my` + public guest event home) | T0.4 | done (`f1947cab`, check:ui 315/0) |
| T1.2 | `feat/golfer-schedule` | `.worktrees/golfer-schedule` | Schedule & Flights: My Flight / Tournament Draw, `.ics`, directions, Teeo handoff | T0.4 | done (`8cd3d0b2`, 3,514 tests; check:ui 315/0) |
| T1.3 | `feat/golfer-leaderboard` | `.worktrees/golfer-leaderboard` | Leaderboard golfer view mapped to real standings + release state | T0.4 | done (`cc3d5b52`, 3,615 tests; check:ui 315/0) |
| T1.4 | `feat/golfer-profile` | `.worktrees/golfer-profile` | My Golf profile with honest empty states | T0.4 | done (`c2695487`, 3,596 tests; check:ui 315/0) |
| T1.5 | `feat/golfer-open-events` | `C:\Dev\opencode-wt\mobile-data` | Open tournaments discovery v1: `/events` Open for entry default + All events switch from real `entriesOpen`; no place filter yet | T0.4 | done (`b8a64ac5`, 3,768 tests; check:ui 316/0) |
| T1.6 | `feat/golfer-my-golf-history` | `C:\Dev\opencode-wt\mobile-data` | My Golf history + performance v1 from published portal entries/cards only; honest empty/low-data states | T1.4 | done (`51d648a6`, 3,785 tests; check:ui 316/0) |
| T2.0 | `research/player-card-intake` | `.worktrees/golfer-card-intake` | Diagnosis: player-submitted card into the desk review queue | T0.1 | done (`30b8edfe`) |
| T2.1a | `feat/golfer-scorecards-db` | `.worktrees/golfer-scorecards-db` | Migration `20261231000000_player_scorecards.sql` (table, RLS, 3 RPCs) + local apply | T2.0 + owner approval | done (`202e0cca`, merged `a78a85d7`) |
| T2.1b | `feat/golfer-scorecard` | `.worktrees/golfer-scorecard` | Player personal scorecard at `/my/score`: enter, offline queue, partner scores, submit to desk | T2.1a contract | done (`4e71d36a`, 3,545 tests; check:ui 315/0) |
| T2.1c | `feat/golfer-desk-cards` | `.worktrees/golfer-desk-cards` | Desk "Player submitted · not official" queue on `/scores/review`, Use this card / Reject | T2.1a contract | done (`9ab07cd9`, 3,580 tests; check:ui 315/0) |
| T2.1e | `feat/golfer-player-round` | `C:\Dev\opencode-wt\mobile-data` | Approved `player_active_round` RPC + `/my/score` fallback for first-time card entry | T2.1b + owner approval | done (`ea2b45a`, 3,756 tests; check:ui 315/0; DB apply pending) |
| T2.2 | `feat/golfer-course` | `.worktrees/golfer-course` | Course Explorer v1: verified hole data only (par, SI, map); no yardages/GPS | T0.4 | done (`ad01c18b`, 3,653 tests; check:ui 315/0; local migration apply pending) |
| T3.1 | `feat/golfer-mobile` | `.worktrees/golfer-mobile` | Expo app scaffold (`apps/mobile`), tokens, tabs, EAS profiles, build docs; APK built locally | T0.3, T0.4 | done (`2b9919de`, 3,653 tests; check:ui 315/0; local arm64 APK built 1 Jan) |
| T3.2a | `feat/golfer-mobile-data` | `C:\Dev\opencode-wt\mobile-data` | `@teeline/core` public parsers + mobile guest read-only data (Home/Schedule/Leaderboard/Course via public RPCs when env set; honest states otherwise) | T3.1 | done (`10018fe`, 3,739 tests; check:ui 315/0) |
| T3.2b | — | — | Native auth/sign-in, personal Home, My Golf and scorecard entry/offline | T3.2a | queued (owner Supabase env/credentials) |
| T3.2c | `feat/golfer-mobile-demo` | `C:\Dev\opencode-wt\mobile-data` | Sample/demo fallback for Expo guest tabs when Supabase env absent or EXPO_PUBLIC_DEMO=1; visible Sample data notice | T3.2a | done (`2c123260`, 3,793 tests; check:ui 316/0) |
| T3.4a | `feat/golfer-mobile-onboarding` | `C:\Dev\opencode-wt\mobile-data` | Branded splash gate + first-run onboarding (4 pages, persisted with AsyncStorage, replay from My Golf) | T3.1 | done (`bc646bc`, 3,796 tests; check:ui 316/0) |
| T3.5a | `feat/local-host` | `C:\Dev\opencode-wt\local-host` | Laptop local host `scripts/local-host.mjs` (Node + SQLite) serving the public golfer RPCs on `0.0.0.0:54321` with sample seed | T3.2a | done (`c3a746f`, 17 host tests; root check 3,796 tests) |
| T3.5b | `feat/golfer-mobile-venue` | `C:\Dev\opencode-wt\mobile-data` | Venue carried through local host + `@teeline/core` + mobile Home; no hardcoded Iloilo label | T3.5a | done (`43b1ff7`, 3,799 tests; 18 host tests; check:ui 316/0) |
| T3.5c | `feat/local-host-personal` | `C:\Dev\opencode-wt\local-host` | Local host sample accounts/sessions and `/local/me` + `/local/scorecard` save/submit API on SQLite | T3.5a | done (`bdae8ee`, 35 host tests) |
| T3.2b | `feat/golfer-mobile-personal` | `C:\Dev\opencode-wt\mobile-data` | Native sign-in, personal Home tee-off card, My Golf profile and 18-hole scorecard entry against the laptop host | T3.5c | done (`97bbcaf`, 3,827 tests; check:ui 316/0) |

## Rules for every task

- Branch from `origin/develop`; one task, one worktree, one branch.
- Run `pnpm check` before commit; `pnpm check:ui` for anything a user sees.
- Record evidence in `docs/PLAN.md` (golfer section) and update this table.
- Owner gates: schema/auth/RLS migrations, credentials, rule changes, production database changes.
- Integrate to `develop` when green; promote to `staging`; release to `main` with a tag under the
  standing delegation once verified.

## Orchestrator ticks (always-on listener)

An automation wakes this session every 10 minutes until 15 January 2027. Each tick:

1. `git fetch origin`; read this board.
2. For each completed agent (green checks, no uncommitted work): review diff, merge to `develop`,
   push, promote `staging`, record evidence, mark done.
3. Start the next queued task whose dependencies are met in its dedicated worktree (fresh from
   `origin/develop`), dispatch a builder subagent with the scope above.
4. Stop on owner gates; report blockers on the board.

## Notes and decisions

- **Locales (owner, 31 Dec).** Keep the current app locales: en, tl, hil. Teeo keeps its fourth
  (ceb). No full Cebuano app dictionary now.
- **Store (owner, 31 Dec).** Default accepted: Android internal track and iOS TestFlight first.
- **Guest Home route.** The guest Home tab currently points at `/` (the product landing page). T1.1
  must keep that landing page intact and put the guest event home on its own public route.
- **Legacy nav exports** (`PlayerBottomBar`, `PublicBottomBar`, `PlayerDesktopNav`) stay in
  `MobileTabBar.tsx` until other tasks are clear; remove them in the cleanup task.
- **Active round** is day-level (no live round state in the schema): Score replaces Course for the
  whole playing day when the entry is published, status ok, today is a playing day and a start exists.
- **Local database.** Docker Desktop started 31 Dec and `supabase start` runs the local stack
  (Postgres 17, API, Studio) from the migrations; live Supabase host (`egfwfyznbndunqfqzxjx`) was
  NXDOMAIN on 31 Dec. Local data is the migration+seed baseline until the project resumes and can be
  dumped into it.
- **Batch 1 merged 31 Dec.** Home `f1947cab`, Schedule `8cd3d0b2`, Scorecard `4e71d36a`, Desk queue
  `9ab07cd9`; `develop` is `9ab07cd9` after the docs record. Schedule, scorecard and desk-card
  worktrees cleaned up after verified merge (no uncommitted work, commits reachable on
  `origin/develop`). Merged-worktree cleanup keeps disk free under the S: limit seen this tick.
- **Known scorecard gap (T2.1b).** The portal does not yet expose an active round id in every state;
  first-time card entry can show "This round is not open for card entry yet." Follow-up after T1.3/
  T1.4 unless the builder already covers it.
- **Staging (31 Dec).** PR #373 merged: `staging` is at `d6558910` (batch 1 plus the staging-branch UI check fixes) for preview testing.
- **Parallel builders (31 Dec).** Dispatched T1.3 Leaderboard (`feat/golfer-leaderboard`), T1.4 My
  Golf (`feat/golfer-profile`), T2.2 Course Explorer (`feat/golfer-course`, holes read RPC approved)
  and T3.1 Expo scaffold (`feat/golfer-mobile`). Each runs focused typecheck/lint/tests in its own
  worktree; the orchestrator runs full `pnpm check` and `pnpm check:ui` serially before merging.
  An installable Android APK still needs Expo/EAS or Android SDK credentials; the scaffold is the
  first step, and the owner asked for the scaffold to be merged after review.
- **Batch 2 merged 31 Dec.** My Golf `c2695487`, Leaderboard `cc3d5b52`, Course Explorer `ad01c18b`
  (equivalent tree to branch commit `5508c182`, rebuilt on C: after S: git writes stalled), Expo
  scaffold `2b9919de`. Full gates passed: 319 files / 3,653 tests, build, 315 browser checks, 0
  console errors. Course Explorer ships migration `20261231000100_public_course_holes.sql`; local
  apply and fixture test are pending because the local Docker DB volume is unhealthy.
- **Storage incident (31 Dec).** `S:` (ReFS) stalled on FlushFileBuffers under heavy writes several
  times; repeated reboots cleared it temporarily. Old worktrees were removed after remote backup
  (41 removed, 8 `backup/wt-*-2026-12-31` branches pushed; S: free 3.5 GB -> 22.5 GB). Final gates
  and the Course/mobile merge were run from a clone on `C:` (`C:\Dev\opencode-wt\ops-repo`) because
  `S:` git writes stalled. Treat `S:` as unreliable for builds; prefer `C:` for heavy checks.
- **Local Docker (31 Dec).** Docker Desktop data lives on `S:`; the Supabase DB volume went
  unhealthy after unclean shutdowns. `supabase stop --no-backup` / `docker rm` hung; the stack
  needs a clean Docker restart and volume reset before `supabase start` will apply migration 101
  and the holes RPC can be fixture-tested locally.

## Owner gates pending

- **Approved 31 Dec:** additive migration `20261231000000_player_scorecards.sql` (player-submitted
  card intake: `player_scorecards` table + `player_submit_scorecard` / `player_own_scorecards` /
  `decide_player_scorecard` RPCs; design in `docs/tasks/2026-12-31-player-card-intake.md`). Applied
  locally once the local stack is up; the owner applies it to the real project when it resumes.
- **Approved 31 Dec:** a read-only RPC exposing the 18 golf holes (number, par, stroke index) from
  `holes` to players/guests, because RLS blocks direct reads; Course Explorer v1 only shows verified
  hole data and no yardages or GPS. Build ships it as an additive migration (local apply; owner
  applies to the real project when it resumes).
- App store choice: default accepted (Android internal + iOS TestFlight).
- **Needed for a testable APK (owner):** confirm app name `TeeLine`, slug `teeline`, and package /
  bundle id `dev.syntaxurelabs.teeline`; log in to Expo/EAS (`npx eas-cli login`), run
  `npx eas-cli init` in `apps/mobile` to write the EAS project id; provide Play Console service
  account (Android internal track) and Apple Developer/App Store Connect credentials (TestFlight).
  Then `npx eas-cli build --platform android --profile preview` produces an internal APK (see
  `apps/mobile/README.md`). No credentials are in the repo; no APK exists yet.
- **Scorecard follow-up merged (1 Jan).** T2.1d `fix/golfer-scorecard-round` (`d7554e8`, merged
  `db9c4f3`): hardened round-id resolution and day-1 start handling, honest blocker pinned by
  tests; 319 files / 3,660 tests and 315 browser checks passed. The owner approved the DB read
  change on 1 Jan; see T2.1e below.
- **T2.1e approved round-id RPC (1 Jan).** Owner approved a function-only DB read; no table, column
  or RLS change. Migration `20270101000000_player_active_round.sql` adds
  `player_active_round(p_tournament uuid, p_day_number smallint)` (own published entry only,
  authenticated only, open/scoring/provisional rounds, returns roundId/status/dayNumber/playDate).
  `/my/score` calls it only when existing sources cannot resolve a round id, with strict response
  validation. Merged `ea2b45a`; 328 files / 3,756 tests, build, 315 browser checks, 0 console
  errors. Not applied to any database yet (local Docker unavailable; live DB parked).
- **Local APK built (1 Jan).** `assembleRelease` arm64-v8a success on the C: repo; artifact
  `C:\Dev\TeeLine-0.1.0-arm64.apk` (32.7 MB, package `dev.syntaxurelabs.teeline`, label TeeLine,
  versionName 0.1.0, minSdk 24/target 36, signed with the Android debug keystore — internal
  sideload build, not a store build). Mobile deps pinned to Expo SDK 58 versions
  (`react-native-worklets` 0.13.3, `react-native-reanimated` 4.7.1; commit `1111b37`). Local
  Windows build notes: use a short repo path on C:, pnpm hoisted node_modules, newer ninja 1.13.2
  (Kitware wheel) at `C:\Android\Sdk\cmake\3.22.1\bin\ninja.exe` (backup `ninja-1.10.2.bak`) for
  long CMake object paths, and `-PreactNativeArchitectures=arm64-v8a`. Store builds still need
  owner EAS/Play/Apple credentials; Vercel/staging unaffected.
- **Laptop personal flow (2 Jan).** Local host (`feat/local-host-personal`, `bdae8ee`) adds
  SQLite local accounts/sessions and `/local/login`, `/local/logout`, `/local/me`,
  GET/POST `/local/scorecard` (draft/submit, gross/toPar, per-player isolation, sample accounts
  `a@sample.local`/`1111`, `b@sample.local`/`2222`), 35 `node:test` tests. Expo personal screens
  (`feat/golfer-mobile-personal`, `97bbcaf`): sign-in route, session storage, personal Home
  tee-off card, My Golf profile/sign-out/replay, 18-hole scorecard editor with Save draft and
  Submit card; 336 files / 3,827 tests, build, 316 browser checks, 0 console errors. Local host
  restarted on the laptop and login/me/scorecard verified on `192.168.1.142:54321`.
- **Mobile splash/onboarding (1 Jan).** `feat/golfer-mobile-onboarding` (`bc646bc`): branded
  in-app splash with the official lockup (min ~800ms) and 4-page first-run onboarding saved with
  `@react-native-async-storage/async-storage` 2.2.0 (replay from My Golf → "How TeeLine works").
  Native prebuild required; gates 334 files / 3,796 tests, browser checks 316/0.
- **Laptop local host + SQLite (1 Jan).** `feat/local-host` (`c3a746f`): `scripts/local-host.mjs`
  (Node built-ins + `node:sqlite`, no deps) serves `/rest/v1/rpc/*` for all 9 public RPCs and
  `/health` on `0.0.0.0:54321`, DB `.local-host/teeline.db`, honest sample seed; runbook
  `docs/LOCAL_HOST.md`; 17 `node:test` tests. Started on the laptop and reachable at
  `http://192.168.1.142:54321`.
- **Honest venue on mobile (1 Jan).** `feat/golfer-mobile-venue` (`43b1ff7`): local host returns
  `venue` from settings ("Sample Golf Club"), `@teeline/core` parses optional venue into programme/
  events/home, mobile Home shows it or "Venue to be confirmed" (no hardcoded Iloilo). Gates: 334
  files / 3,799 tests, 18 host tests, browser checks 316/0.
- **Mobile sample fallback (1 Jan).** `feat/golfer-mobile-demo` (`2c123260`): when Supabase env
  is missing/invalid or `EXPO_PUBLIC_DEMO=1`, Expo guest Home/Schedule/Leaderboard/Course render
  bundled fictitious sample fixtures parsed through the same @teeline/core parsers, with a
  persistent "Sample data" notice and no network calls. With valid env, real public RPC data is
  used and sample data is never mixed in; failures keep honest unavailable states. My Golf/Score
  stay sign-in-later states. Gates: 333 files / 3,793 tests, build, 316 browser checks, 0 console
  errors.
- **My Golf history & stats v1 (1 Jan).** `feat/golfer-my-golf-history` (`51d648a6`):
  `/my/profile/history` lists the player's events and published cards only (honest pick-up /
  incomplete / no-result states; links to `/my/card`); `/my/profile/stats` shows only real
  published-card figures (tournaments, published/complete rounds, best gross, average gross,
  scoring vs par when pars exist) with honest low-data notes. Achievements stays "Coming soon".
  Podiums still have no data source. Gates: 332 files / 3,785 tests, build, 316 browser checks,
  0 console errors.
- **Open tournaments v1 (1 Jan).** `feat/golfer-open-events` (`b8a64ac5`): `/events` defaults to
  "Open for entry" using the real `entriesOpen` flag, with an "All events" switch, Enter links only
  for open events, honest empty/failure states, and links from guest Home and My Golf. Place/city
  filtering (Iloilo/Bacolod) is not built: the schema has no city/venue field; needs owner answers
  (city vs province, venue list, one operator vs clubs) and an approved place migration. Gates:
  330 files / 3,768 tests, build, 316 browser checks, 0 console errors.
- **Legacy nav cleanup (1 Jan).** `chore/legacy-nav-cleanup` (`c75f9bc7`) removed the unused
  `PlayerBottomBar`, `PublicBottomBar`, `PlayerDesktopNav` exports and dead onboarding branches
  from `MobileTabBar.tsx`; `PLAYER_MOBILE_ITEMS`/`PUBLIC_MOBILE_ITEMS` and their tests stay because
  they are still referenced. `pnpm check`: 327 files / 3,739 tests, build passed.
- **Mobile read-only data (1 Jan).** T3.2a `feat/golfer-mobile-data` (`10018fe`) adds `@teeline/core`
  pure public-data parsers and wires Expo guest Home/Schedule/Leaderboard/Course to the existing
  public Supabase RPCs when `EXPO_PUBLIC_SUPABASE_URL` + `EXPO_PUBLIC_SUPABASE_ANON_KEY` are set;
  otherwise honest "Not connected" states. My Golf/Score stay sign-in-later states. Full gates:
  327 files / 3,739 tests, build, 315 browser checks, 0 console errors. Web source unchanged.
  Device/API rendering was not exercised because the live Supabase host is down and the local
  Docker stack is unavailable.
- **Follow-ups after staging:** local apply/fixture test for both new migrations; native auth and
  personal screens (T3.2b); remove legacy nav exports; promote T3.2a to staging.
- **Staging batch 2 (31 Dec).** PR #374 merged; `staging` moved to `0e9a5b31` (My Golf,
  Leaderboard, Course Explorer + holes RPC migration, Expo scaffold, docs).
- **Staging delta (1 Jan).** PR #375 merged all checks green; `staging` moved to `257d9eae`
  (scorecard hardening `db9c4f3`, mobile dependency pins `1111b37`, APK build notes `cdac65c`).
  PR #376 then moved `staging` to `b8c3af66` (mobile guest data layer T3.2a `10018fe`, board/PLAN
  `0aa41ac`). PR #377 moved `staging` to `d4091e95` (legacy nav cleanup `c75f9bc`, approved
  `player_active_round` RPC `ea2b45a`, docs `812df79`). PR #378 moved `staging` to `f8b5877a`
  (open tournaments v1 `b8a64ac5`, docs `89115c8`). PR #379 moved `staging` to `2877e369`
  (My Golf history/stats `51d648a6`, docs `469faac4`). PR #380 moved `staging` to `4353330e`
  (mobile sample fallback `2c12326`, docs `029bb75`). PR #381 moved `staging` to `1bab144d`
  (splash/onboarding `bc646bc`, local host `c3a746f`, venue `43b1ff7`, docs `7fd7416`).
