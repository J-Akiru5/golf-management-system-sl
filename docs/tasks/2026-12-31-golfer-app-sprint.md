# Golfer app sprint — 15 January 2027

Autonomous delivery board for the golfer app (plan engraved in `docs/spec/IGCC_Tournament_Desk.md`,
"Golfer app and UX refresh"). Last updated: 31 December 2026 (batch 1 merged: Home, Schedule,
Scorecard, Desk queue).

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
| T1.3 | `feat/golfer-leaderboard` | `.worktrees/golfer-leaderboard` | Leaderboard golfer view mapped to real standings + release state | T0.4 | dispatched 31 Dec |
| T1.4 | `feat/golfer-profile` | `.worktrees/golfer-profile` | My Golf profile with honest empty states | T0.4 | dispatched 31 Dec |
| T2.0 | `research/player-card-intake` | `.worktrees/golfer-card-intake` | Diagnosis: player-submitted card into the desk review queue | T0.1 | done (`30b8edfe`) |
| T2.1a | `feat/golfer-scorecards-db` | `.worktrees/golfer-scorecards-db` | Migration `20261231000000_player_scorecards.sql` (table, RLS, 3 RPCs) + local apply | T2.0 + owner approval | done (`202e0cca`, merged `a78a85d7`) |
| T2.1b | `feat/golfer-scorecard` | `.worktrees/golfer-scorecard` | Player personal scorecard at `/my/score`: enter, offline queue, partner scores, submit to desk | T2.1a contract | done (`4e71d36a`, 3,545 tests; check:ui 315/0) |
| T2.1c | `feat/golfer-desk-cards` | `.worktrees/golfer-desk-cards` | Desk "Player submitted · not official" queue on `/scores/review`, Use this card / Reject | T2.1a contract | done (`9ab07cd9`, 3,580 tests; check:ui 315/0) |
| T2.2 | `feat/golfer-course` | `.worktrees/golfer-course` | Course Explorer v1: verified hole data only (par, SI, map); no yardages/GPS | T0.4 | dispatched 31 Dec (read RPC approved; verified-data-only gate) |
| T3.1 | `feat/golfer-mobile` | `.worktrees/golfer-mobile` | Expo app scaffold (`apps/mobile`), tokens, tabs, EAS profiles, build docs; no APK yet | T0.3, T0.4 | dispatched 31 Dec |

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
- **Staging (31 Dec).** PR #373 (`promote/staging-golfer-batch1`, base `staging`, from `develop`
  `db041c58`) promotes the green batch for preview testing while remaining screens build.
- **Parallel builders (31 Dec).** Dispatched T1.3 Leaderboard (`feat/golfer-leaderboard`), T1.4 My
  Golf (`feat/golfer-profile`), T2.2 Course Explorer (`feat/golfer-course`, holes read RPC approved)
  and T3.1 Expo scaffold (`feat/golfer-mobile`). Each runs focused typecheck/lint/tests in its own
  worktree; the orchestrator runs full `pnpm check` and `pnpm check:ui` serially before merging.
  An installable Android APK still needs Expo/EAS or Android SDK credentials; the scaffold is the
  first step, and the owner asked for the scaffold to be merged after review.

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
