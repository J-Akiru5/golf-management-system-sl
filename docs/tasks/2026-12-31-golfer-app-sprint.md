# Golfer app sprint — 15 January 2027

Autonomous delivery board for the golfer app (plan engraved in `docs/spec/IGCC_Tournament_Desk.md`,
"Golfer app and UX refresh"). Last updated: 31 December 2026.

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
| T1.1 | `feat/golfer-home` | `.worktrees/golfer-home` | Home: tee-off card, flight partners, quick tiles (signed-in `/my` + public guest event home) | T0.4 | in progress |
| T1.2 | `feat/golfer-schedule` | `.worktrees/golfer-schedule` | Schedule & Flights: My Flight / Tournament Draw, `.ics`, directions, Teeo handoff | T0.4 | in progress |
| T1.3 | `feat/golfer-leaderboard` | `.worktrees/golfer-leaderboard` | Leaderboard golfer view mapped to real standings + release state | T0.4 | queued |
| T1.4 | `feat/golfer-profile` | `.worktrees/golfer-profile` | My Golf profile with honest empty states | T0.4 | queued |
| T2.0 | `research/player-card-intake` | `.worktrees/golfer-card-intake` | Diagnosis: player-submitted card into the desk review queue | T0.1 | done (`30b8edfe`) |
| T2.1 | `feat/golfer-scorecard` | `.worktrees/golfer-scorecard` | Personal scorecard entry (offline queue, partner scores, submit to desk) | T2.0 + owner migration gate | blocked on owner approval of `20261231000000_player_scorecards.sql` |
| T2.2 | `feat/golfer-course` | `.worktrees/golfer-course` | Course Explorer v1: verified hole data only (par, SI, map); no yardages/GPS | T0.4 | research done (`127e6c9a`); blocked on owner read RPC + verified hole data |
| T3.x | `feat/golfer-mobile` | `.worktrees/golfer-mobile` | Expo app reusing core + tokens; TestFlight + Android internal | T0.3, T0.4 | queued |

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

- **Locales.** The app-wide i18n currently defines en, tl, hil only; Cebuano exists in Teeo's chat
  copy. The SSOT target is four locales. Decision pending: add a full Cebuano app dictionary or scope
  the app to three locales and four for Teeo. The shell keys were added to en, tl, hil.
- **Guest Home route.** The guest Home tab currently points at `/` (the product landing page). T1.1
  must keep that landing page intact and put the guest event home on its own public route.
- **Legacy nav exports** (`PlayerBottomBar`, `PublicBottomBar`, `PlayerDesktopNav`) stay in
  `MobileTabBar.tsx` until other tasks are clear; remove them in the cleanup task.
- **Active round** is day-level (no live round state in the schema): Score replaces Course for the
  whole playing day when the entry is published, status ok, today is a playing day and a start exists.

## Owner gates pending

- Approval of the additive migration `20261231000000_player_scorecards.sql` (player-submitted card intake: `player_scorecards` table + `player_submit_scorecard` / `player_own_scorecards` / `decide_player_scorecard` RPCs; design in `docs/tasks/2026-12-31-player-card-intake.md`). T2.1 is blocked on this approval.
- A read RPC for `holes` (players and guests cannot read the table directly under RLS) and owner
  confirmation of the verified par/stroke-index data for Course Explorer (T2.2). Design in
  `docs/tasks/2026-12-31-course-explorer.md`. No yardages, map or GPS until verified data exists.
- App store choice (default Android internal + iOS TestFlight first).
