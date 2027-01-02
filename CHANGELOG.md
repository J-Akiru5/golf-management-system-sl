# Changelog

All notable changes to TeeLine Golf. Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
Versioning rules are in [`docs/VERSIONING.md`](docs/VERSIONING.md). Versions before 1.0.0 are
pre-release: usable for testing, not yet signed off by the club.

Each entry lists the database migrations that ship with it and whether they are applied to the live
Supabase project, because the code and the database are released separately.

## [Unreleased]

## [0.67.0] - 2027-01-02

### Added
- **Laptop local host personal API.** The SQLite host (`scripts/local-host.mjs`) now has sample accounts/sessions and `/local/login`, `/local/logout`, `/local/me` and `GET`/`POST /local/scorecard`. The two local sample logins (`a@sample.local` / `1111` for Sample Player A, `b@sample.local` / `2222` for Sample Player B) use hashed PINs and 30-day bearer tokens. `/local/me` returns the player's profile, sample event and personal entry (day, tee time, starting hole, flight, partners); `/local/scorecard` loads, saves drafts and submits an 18-hole card with server-calculated gross and to-par, player isolation and validation. `docs/LOCAL_HOST.md` documents the contract and is explicit that this is a local sample host, not production auth. 35 `node:test` checks.
- **Expo personal screens.** The mobile app now has a branded sign-in route (email + PIN, sample-login hint, error/loading states, session stored in AsyncStorage), a personal Home with the tee-off card from `/local/me`, a My Golf profile with home course/entry details, sign-out and onboarding replay, and an 18-hole scorecard editor with Save draft and Submit card, draft/submitted and "not official" labels, gross/to-par and honest signed-out / host-not-configured / error states. The final onboarding page links to sign-in. Guest Home, Schedule, Leaderboard, Course and the sample fallback are unchanged.
- Mobile helper tests for local-host parsing, sign-in validation, scorecard input validation and display formatting.

### Changed
- The local host restart now reports the personal API routes and sample login line; health includes local account/session/scorecard counts without changing existing public counts.

### Database
- No Supabase migration ships with this release. The three migrations listed under 0.66.0 remain written and not applied to the live project; the laptop host uses its own local SQLite database under `.local-host/`.

## [0.66.0] - 2027-01-02

### Added
- **Golfer app web shell and six screens.** Signed-in players get Home (`/my`), Schedule & Flights (`/my/schedule`), Course Explorer (`/my/course`), My Scorecard (`/my/score`), Leaderboard (`/my/leaderboard`) and My Golf (`/my/profile`); guests get public versions at `/event`, `/pairings`, `/course-guide`, `/leaderboard` and `/login`. Five-tab bottom navigation with the context Score tab replaced during an active playing day; the old Settings screen now lives at `/my/profile/settings`.
- **Player personal scorecard and desk review.** Players can enter their own card at `/my/score`, keep offline drafts and submit them to the desk review queue. The desk `/scores/review` panel lists player-submitted cards as "Player submitted · not official" with Use this card and Reject actions; the desk-confirmed card stays authoritative.
- **Course Explorer v1.** `/my/course` and `/course-guide` show only verified hole data (hole number, par, stroke index, derived totals, published start holes). When course data is not confirmed they keep the labelled illustration and show no numbers. No yardages, GPS or guessed map positions.
- **Leaderboard golfer view.** Individual and Team standings built from published data and release state, with held/unavailable states and the signed-in player's pair highlighted; no live desk data.
- **My Golf history and statistics.** `/my/profile` now links to Tournament History (`/my/profile/history`) and Performance Statistics (`/my/profile/stats`) built only from published portal entries and cards, with honest pick-up, incomplete and low-data states. Achievements remain "Coming soon"; podiums have no data source yet.
- **Open tournaments discovery.** `/events` defaults to Open for entry using the archive's real `entriesOpen` flag with an All events switch; Enter links appear only for open events, with honest empty and load-failure states and links from guest Home and My Golf.
- **`@teeline/tokens` brand package.** Official forest, gold, gold-on-forest, gold-ink, ivory, muted-green and charcoal tokens with contrast and CSS-parity tests against `src/app/globals.css`.
- **Expo mobile app (`apps/mobile`, `@teeline/mobile`).** Expo Router scaffold with the same five tabs and context Score route, official wordmark and assets, EAS build profiles, bundled fonts and `@teeline/tokens`. Guest Home, Schedule, Leaderboard and Course read the existing public Supabase RPCs when `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` are set; otherwise a clearly labelled sample-data mode is shown with a persistent notice and no network calls. My Golf and Score remain honest sign-in-later states. Includes a branded splash screen and first-run onboarding (persisted on device, replayable from My Golf), built as a debug-signed arm64 APK for internal testing.
- **Shared `@teeline/core` public parsers.** Pure parsers and tests for the public programme, events, pairings, release state, team leaderboard, course holes and guest Home venue.
- **Laptop local host (`scripts/local-host.mjs`).** Node built-ins and `node:sqlite` serve `/health` and the nine public golfer RPCs on `0.0.0.0:54321` from `.local-host/teeline.db`, seeded with honest fictional sample club data. Runbook in `docs/LOCAL_HOST.md`; 18 `node:test` checks.

### Changed
- Mobile dependencies are pinned to the Expo SDK 58 versions (`react-native-worklets` 0.13.3, `react-native-reanimated` 4.7.1) plus `@react-native-async-storage/async-storage` 2.2.0 for onboarding state.
- Mobile Home displays the venue returned by the host and falls back to "Venue to be confirmed" instead of hardcoding a club name.
- Removed the unused legacy `PlayerBottomBar`, `PublicBottomBar` and `PlayerDesktopNav` exports and dead onboarding branches from `MobileTabBar.tsx`.
- The guest Home tab points at `/event`; the public landing page at `/` is unchanged.

### Fixed
- Round-id resolution for the personal scorecard now prefers the entry round id, the player's published card, a dated published round and an own earlier submission (guarded against cross-event reuse), and falls back to the approved `player_active_round` RPC for first-time entry. A day-1 check no longer borrows a later day's published start.
- Browser check for `/events` now covers both the Open for entry view and the All events archive view.

### Database
- **Written and NOT applied to the live project** (the live Supabase host was unreachable and the owner parked live database changes on 1 Jan 2027):
  - `20261231000000_player_scorecards.sql` — `player_scorecards` table, RLS and `player_submit_scorecard`, `player_own_scorecards`, `decide_player_scorecard` RPCs.
  - `20261231000100_public_course_holes.sql` — approved read-only `public_course_holes(p_tournament)` RPC (par and stroke index only, gated on `course_data_confirmed` and 18 complete holes).
  - `20270101000000_player_active_round.sql` — approved `player_active_round(p_tournament, p_day_number)` RPC for the signed-in player's own open/scoring/provisional round id (no table, column or RLS change).
- No production database migration was applied for this release.

## [0.65.1] - 2026-11-24

### Added
- **Converge is credited as the internet sponsor.** The public footer now carries the Converge wordmark beside the delivery partners, with the internet partner credited in the link label. It is a sponsor, not a delivery partner, so the About page is unchanged. The wordmark reuses the bundled `/partners/converge-logo.svg`, and the footer keeps a 78×26 sponsor mark against the 38×30 partner marks. No migration.
- **Live updates on the desk and the public pages (#349).** Another desk user's save appears on the scores screen within about ten seconds without a reload, and a round the desk publishes reaches an open phone the same way. Both use a visible-tab poll with jitter and backoff: the desk re-reads the round and redraws only when its signature moved, the public pages ask a small endpoint for a signature and re-render only when it changed. A hidden tab, an offline phone and a write in flight ask nothing. No Supabase Realtime, no new service, no migration. How to check it on event day: `docs/health/live-updates-event-day.md`.

### Fixed
- **A scorecard is scored on the tee written on it (#296).** The owner's rule of 14 Nov 2026 makes the card's tee the source of the WHS playing handicap, and the scoring code now works it out that way. When the card names a tee the round has no rating for, the card is refused with that tee named, never scored on another one. The sheet import still saves on the registration tee, so a card whose written tee differs from the registration is now blocked with the registration tee named as the fix instead of being imported on a tee it was not played from. A tee named "Ladies Red" or "Ladies" now gives the tabulation page the real Ladies rating and par, so Ladies net scores may move to the correct figure. No migration ships with this change.

### Docs
- **The migration ledger and the live database state are recorded.** `scripts/migration-ledger.mjs` (`pnpm migrations:check`) compares `supabase/migrations` with the live `supabase_migrations.schema_migrations` table when `SUPABASE_ACCESS_TOKEN` is set, and otherwise checks the key tables, columns and rows. The 21 Nov 2026 check from `382b614` (v0.64.0) shows scripts 1 to 9 applied, the preset seed empty, and four older gaps: the photo token, the scorecard scans, the per-day afternoon start, and 3 registrations without `membership_type`. `docs/PLAN.md` has the table and the owner order. No migration is applied by the script. This corrects the 0.64.0 Database paragraph, which said scripts 7 to 9 were not applied.

## [0.65.0] - 2026-11-21

### Added
- **Import a document into the workspace.** Documents has an Import button for people who can edit documents: HTML, Markdown and plain text up to 2 MB, or a PDF up to 10 MB, become a new shared document with a first saved version. The text is converted in the browser; the file itself is not uploaded. Scripts, styles and images are left out.
- **PDF import.** Headings, paragraphs, lists and lined-up tables are kept; repeated page headers and footers are dropped; images and charts are not imported. A scanned PDF with no text is refused with a plain message. Characters a PDF stores without their text (Chrome writes some numbers and punctuation this way) show as a visible mark with a warning, and are never guessed.
- **Insert from file** inside an open document puts a file's text at the cursor as a normal shared edit.
- `docs/migrations/catch-up-2026-11-21.sql` applies the three migrations the live probe found missing (tee holes, scorecard scans, role backfill) and the smaller changes after them, in one transaction that is safe to run twice.

### Fixed
- The registration role backfill migration had a `case` with no `end`, so it never applied; it is fixed.
- A document seeded from the server's file keeps connecting when its seed claim fails.

### Database
- No new migration. `20261115000900_registration_role_backfill` is corrected; the owner applies it on live through the catch-up script.

## [0.64.1] - 2026-11-21

### Fixed
- **Teeo scrolls with a mouse wheel** on the landing page; its smooth scrolling had taken every wheel event.
- The first tournament preset is saved from the desk (Setup, "Save these settings as a preset"); the SQL editor cannot run `seed_preset_from_tournament` because it has no signed-in organizer.

### Added
- **Migration probe (#354):** `pnpm migrations:probe` writes `docs/migrations/probe.sql`, one read-only query that lists every migration as applied, partly applied or missing on the live database.

## [0.64.0] - 2026-11-21

### Added
- **Tournament presets (#346).** Save a tournament's full rulebook as a preset (tees with ratings, allowance, cap, categories and age bands, flights, group size, start format, days and sessions) and start a new event from one in Setup, then change any rule for that event. A preset applies before entries are filed. The first preset is made from the 24th Bamboo Tee with `seed_preset_from_tournament`, not from typed numbers.
- **Workspace Timeline (#351).** A calendar (month, week, agenda; the PakaonAI calendar's layout) and a Gantt chart of tournaments with their prep window, pipeline cards, GitHub milestones and releases, and tasks with due dates, with filters by type and person. Owners and partners edit, members view.
- **GitHub issues on the workspace Tasks board, both ways (#350).** Issues appear as tasks with number, labels, milestone and assignee; editing or closing in either place updates the other, through a signed webhook with a loop guard. Owners map GitHub logins to members and see the sync log in Settings.

### Fixed
- The entry-limits script's self-check tested Supabase's default table grant instead of row level security and stopped on the live project; it now checks that RLS is on and that no policy lets visitors write. The permissions script is wrapped in `begin`/`commit` like the others.

### Database
- **Applied on the live project on 21 Nov 2026 by the owner:** the 0.61.0 to 0.63.0 scripts (landing, public-v2, AI providers, god mode, permissions, security).
- **Written and NOT applied:** `20261123000400_tournament_presets.sql`, `20261123000500_github_task_sync.sql`, `20261123000600_timeline_permission.sql` (`docs/presets/`, `docs/github-sync/`, `docs/timeline/apply-on-live.sql`).

## [0.63.0] - 2026-11-21

### Added
- **Workspace Admin (owner only), the god-mode view.** Every Supabase account in one table with its workspace role, desk roles, tabulator flag, linked player, status, last sign-in and last active (inactive 30+ days flagged). Search, filters and bulk actions. Invite by email (the person sets their own password from the link), change workspace and desk roles, tabulator on/off, a reversible suspend that remembers the previous roles and signs the person out, restore, send a password reset, sign out everywhere, and an audit log of every action with its reason. New `/auth/confirm` and `/auth/set-password` pages in the workspace handle invite and reset links.
- **Granular page access in the workspace.** Each page (Overview, Documents, Pipeline, Tasks, Profile, Members, AI providers, Admin) is No access, View or Edit per role, with per-person overrides. A page with no access is hidden from the menu and refused on the server and in the database. The defaults match the previous behaviour.
- **BYOK for Teeo.** Workspace owners manage AI providers in Settings, AI providers: model, priority, reasoning effort, enabled, base URL, and a key that is tested with one live call before it is stored, encrypted with AES-256-GCM under `AI_SECRET_KEY`, shown only as its last four characters, with every change audited. Teeo reads the chain on the server and falls back to environment keys.
- **A friendlier Teeo panel** in the PakaonAI assistant's layout: header band with the language pill, warm body, quick-reply chips, pill input and round send button.
- Health diagnosis reports for the v1.0.0 cut (`docs/health/`) and the v1.0.0 milestone (#341 to #357).

### Security
- Limits on anonymous writes to the public entry form, a daily cap on Teeo's provider calls that fails closed when it cannot be checked, and a test that every database table has row level security (#353).

### Database
- **Written and NOT applied:** `20261123000000_ai_provider_settings.sql`, `20261123000100_god_mode.sql`, `20261123000200_workspace_permissions.sql`, `20261123000300_entry_limits.sql`. The owner runs `docs/ai-providers/`, `docs/god-mode/`, `docs/permissions/` and `docs/security/apply-on-live.sql` after the 0.61.0 and 0.62.0 scripts (order in `docs/PLAN.md`). Until then Admin and AI providers say they need the database, the workspace keeps today's role rules, and Teeo answers with its fixed fallback.

## [0.62.0] - 2026-11-20

### Added
- **Teeo, the concern chat, on every public page.** A head-only bubble opens a chat in which Teeo, the TeeLine mascot, takes a player's concern in their own words (English, Tagalog, Hiligaynon or Cebuano) and keeps asking, one question at a time, until it has the concern and its follow-ups, then the player's name, handicap and schedule. The player confirms a summary and the note goes to the desk's Feedback inbox. The panel's code loads only when it is first opened. The provider layer is ported from OptiFeed: Gemini first, then an OpenAI-compatible provider and OpenCode Go, each skipped without its key. **No key is set yet**: until one is, Teeo answers that it cannot reply just now and offers the tick-box form. Keys and models come from environment variables only (`.env.example`).
- **An Events portfolio.** `/events` lists every event; each event has its own page with its dates, venue and entries, the first published groups, the top of the released results, its rules of play, and links to the full pages. Only published, released data is shown. "Events" replaces "Tournament rules" in the navigation; `/rules` forwards to the event that carries rules and otherwise keeps the published Conditions of Play.
- **Tick-box concerns on `/feedback`**, from the organizer's list: Inquiry, Name typo, Schedule, Handicap, Score (asks for the hole), Tee off (asks for the tee colour: Blue, Silver, White or Red) and Others (asks for a line). A player can tick several. Name, handicap and schedule are asked for; a concern queues an email alert for the club's owners and organizers in the email outbox (sent from the email desk, not automatically).
- **SEO and AEO from #333** (per-event schema on `/`, the sitemap with a build-date `lastmod`, crawler rules), carried into the new landing page.

### Changed
- **One look across the public site.** Every public page uses the landing's shared header, footer, width and dark cards; the duplicate logo blocks and the old footer lines are gone. The feedback page uses the full desktop width with the landing's padding.

### Database
- **`20261122000000_concerns_and_event_archive.sql` and `20261122000100_concern_chat_rate.sql`, written and NOT applied to the live project.** They add the `concern` category and `public_feedback.details`, `submit_feedback(..., p_details)`, the `feedback_alert` outbox kind, `public_event_archive()` and the chat rate check. The owner runs `docs/public-v2/apply-on-live.sql` after `docs/landing/apply-on-live.sql`. Until then the form and the chat still file a concern, as a plain note that carries every answer; the events pages fall back to the existing event lists; and the chat rate check is skipped.

## [0.61.0] - 2026-11-20

### Added
- **A product landing page at `/` for other golf clubs.** A centred dark hero ("A better desk for tournament day.") with Request a demo, a real proof line and the control-room screen rising into its lower edge (marked as an illustrated layout). Then the club's events (a finished event is marked Completed), the real desk screens (cropped so no player name shows), figures from the 24th Bamboo Tee (327 entries, 118,279 live requests in the 25-hour peak window, 17,403 in the busiest hour, 20,641 public scorecard views, no downtime), what the desk does as a three-step story, About us, and Request a demo. The standings strip shows only while the featured event is live.
- **The featured event is an organizer setting.** Setup has a new "TeeLine home page" card with "Feature this event on the home page". When an event is featured, the hero shows a "Now hosting" pill and a featured-event band with its quick actions (See all scores and View published pairings; Find my tee time while it is live). One event at a time; the page never picks one by itself. There is no visitor-facing switch.
- **About us.** The three teams behind TeeLine (Syntaxure Labs builds and runs it, MDM Events runs tournament day, ZenLabs sets up operations with clubs) with their logos and links, and the TeeLine team with photos. The footer links the three teams.
- **Scroll motion that stays fast on low-end phones.** GSAP and ScrollTrigger load only after the page is idle, in their own chunks. Capable devices get layered hero parallax, the screen easing from tilted to flat, figures counting up, staggered reveals and a pinned three-step story on desktop; low-memory or 4-core devices and Save-Data get short reveals only; reduced motion gets none. Nothing is hidden while waiting for the script.
- **Request a demo (`/demo`).** A form for clubs; requests arrive in the desk's Feedback inbox as a new "Demo request" category. An email address and consent to be contacted are required.
- **Migration `20261121000000_landing_showcase_and_demo.sql`, written and NOT applied to the live project.** It adds `tournaments.landing_featured` (one per club, by a partial unique index) with the organizer-only `set_landing_feature()`, `public_showcase_events()` (events finished in the last year stay listed, with `finished` and `featured` flags) and the `demo` feedback category. The owner runs `docs/landing/apply-on-live.sql` in the Supabase SQL editor. Until then the page falls back to `public_events()` with no featured event, the Setup switch says it is available after the database update, and the demo form cannot save.

## [0.60.0] - 2026-11-20

### Added
- **TeeLine Workspace (`apps/ops`), an internal ops portal for Syntaxure Labs, MDM Events and ZenLabs, is added as a separate app in this repository.** It has live shared documents (a collaborative editor with presence, autosave, saved versions and restore), a tournament pipeline board from inquiry to closed, team tasks as a list and a board, an overview page, and Settings with member management and roles (owner, partner, member). It is its own Vercel project (`teeline-workspace`, intended domain `teeline.syntaxure.dev`) with its own access list, `workspace_members`, separate from `club_members`, so tournament staff and desk accounts see nothing in it. **The golf app is not changed**: no existing file under `src` was touched (the only addition there is a test that checks the migrations' security rules), and the workspace stays off (`OPS_ENABLED`) until the owner turns it on. The contract is `docs/workspace/SPEC.md`; the run record is `docs/workspace/AGENTS-RUN.md`.
- **Migrations, all four written and NOT applied to the live project.** The owner runs them in the Supabase SQL editor; `docs/workspace/apply-on-live.sql` is the four in order in one transaction. The workspace cannot sign anyone in until they are run.
  - `20261120000100_workspace_members.sql`: the access list, role helpers, owner-only add and list functions, and the last-owner protection.
  - `20261120000200_workspace_docs.sql`: documents, live Yjs state and named snapshots.
  - `20261120000300_workspace_pipeline_and_tasks.sql`: pipeline cards (linked to `tournaments` by `tournament_id`, which takes a very short lock on that table, so apply outside scoring peaks), tasks and comments.
  - `20261120000400_workspace_realtime.sql`: authorization for the private Realtime channels and the database-sent change feed. Needs Realtime Authorization turned on for the project, with public access left off.

  Checked locally on an in-process Postgres with 91 rules (non-members and suspended members read nothing, members cannot delete what only owner or partner may, the last owner cannot be removed, channels refuse non-members). **Not yet checked on a real Supabase project**: live sync, persistence and a two-account access check are still to do.

### Changed
- **The repository is now a pnpm workspace** (`apps/*`, `packages/*`). Root lint covers `apps` and `packages`, root typecheck leaves them to their own packages, the shared brand tokens live in `packages/brand`, and CI has a `workspace app` job. No migration changes the golf app.

## [0.59.0] - 2026-11-20

### Added
- **The clubhouse board opens on All days.** Once more than one day is published, the board shows each player's total net points across every published round, ranked with ties marked, with the rounds that made it under the name. The three views in the footer are buttons, so a person at the screen can take a list by hand; the board still moves on by itself when a list finishes. No migration.

### Security
- **Next.js raised from 16.4.2 to 16.4.6.** 16.4.2 is covered by a published advisory, and `next build` refuses to run on it. Dependency change only (`package.json`, `pnpm-lock.yaml`). No migration.

No database migration ships with 0.59.0.


## [0.58.4] - 2026-11-15

### Fixed
- **A Member/Guest change now reaches the event registration, the pair and the public pages.** `set_player_membership` only changed the player's membership row; the registration, which the lists, pairs and public profile read, kept the old role. It now updates the player's registrations, moves the pair seat (or takes the player out of the pair if the partner holds that side), and the desk lists refresh without a reload. Migration `20261115000800_membership_follows_registration.sql`.
- **Players with no recorded role can be searched and paired.** 14 registrations (for example ASENCIO, JOHN MARK) had no member/guest role, so the pair dialog never listed them. Migration `20261115000900_registration_role_backfill.sql` fills the empty roles (active membership = member, none = guest) and defaults new registrations the same way. `20261115000800` is applied on the live project (15 Nov 2026); `20261115000900` is to be run in the SQL editor.

## [0.58.3] - 2026-11-15

### Fixed
- **A hand-added card can be sent to the admin with its scores.** A hand-added card whose name matches a player on the day's list is linked to that player before sending, so it travels as a scored card. A card for a player not in the system is sent as a name-only entry that carries its 18 scores, and the admin queue shows it so the admin can add the player without re-keying the card. The batch send now sends the cards that have a desk handicap and holds only the ones that do not, naming them, instead of refusing the whole batch. No migration.
- **The admin queue opens by default and shows its count.** The Tabulator submissions section on `/scores/review` no longer starts collapsed, and its heading shows how many day submissions are waiting. No migration.

Also carries #317: a tabulation document may hold more than 500 cards. No migration.

## [0.58.2] - 2026-11-15

### Changed
- **A handicap record now drives the registration, the round snapshots and the public pages.** Saving or editing a record on the player page re-applies the player's latest index to their registrations and recalculates the playing handicap on every open round, so no Re-freeze step is needed. The playing-handicap cap applies. Rounds opened without a rules version record 'unconfirmed'. Final rounds are never touched. Migrations: `20261115000600_handicap_follows_records.sql` and `20261115000700_handicap_follow_unconfirmed_rules.sql`, applied to the live project on 15 Nov 2026 (as 000400 and 000500). No app code change.

## [0.58.1] - 2026-11-15

### Fixed
- **Production now runs the playing-handicap cap.** Vercel blocked the production deployment of 0.58.0 (`218ee04`) because that merge was made by an account that is not on the Vercel team, so the site kept serving 0.57.2. 0.58.1 carries exactly the same code as 0.58.0 and is merged by the owner so that it deploys. There is no code change and no migration; `20261115000400_cap_playing_handicap.sql` is already applied. The `v0.58.0` tag stays where it is.

## [0.58.0] - 2026-11-15

### Changed
- **Nobody plays off more than the event maximum (30).** The owner's decision of 14 Nov 2026: the playing handicap is capped as well as the index, so an index of 30 on the Blue tee, which the tee formula turns into 34 strokes, plays off 30. The cap is applied everywhere a playing handicap is worked out: the draw (`playingHandicap` in `src/lib/routing/handicap.ts` takes a cap, and a card handicap above it is held too), the registration index dialog, the card save under the event rules (`eventPlayingHandicap` reports both the uncapped figure and whether the cap cut it), the snapshot calculation and the snapshot check (a capped snapshot carries `playingCap`, read from `tournaments.max_index` when a snapshot is loaded, so it is not read as a mismatch and does not lose its net score), and the tabulator page. A plus handicap is never raised. The draw's reason line names both numbers ("Playing handicap 33 is above the maximum of 30; 30 is used."). Nine existing tests that encoded the uncapped figure were updated to the new rule, and new tests cover the cap in the draw, the engine, the snapshot check, the tabulator page and the migration text. Migration: `20261115000400_cap_playing_handicap.sql`, applied before this release (see below).

### Added
- **Send all scored in this batch sends a whole batch without ticking every card.** It sends every card in the shown batch that has at least one hole score, including cards not ticked as checked, and leaves out cards with no scores. A card the desk has no handicap for is still held and named. The admin review marks a card that was not ticked as checked, so the paper can be checked. No migration.

### Fixed
- **A hand-added card can be sent to the admin with its scores.** A hand-added card whose name matches a player on the day's list is linked to that player before sending, so it travels as a scored card. A card for a player not in the system is sent as a name-only entry that carries its 18 scores, and the admin queue shows it so the admin can add the player without re-keying the card. The batch send now sends the cards that have a desk handicap and holds only the ones that do not, naming them, instead of refusing the whole batch. No migration.
- **The admin queue opens by default and shows its count.** The Tabulator submissions section on `/scores/review` no longer starts collapsed, and its heading shows how many day submissions are waiting. No migration.

### Migrations shipping with this release

- `20261115000400_cap_playing_handicap.sql`: **applied on the live project (15 Nov 2026).** It holds
  `save_handicap_snapshot` and `correct_handicap_snapshot` to the event maximum. The 38 stored
  snapshots that were above 30 were corrected the same day with a one-off SQL block (not a migration;
  it is not in the repo), with an audit row each and the players' results recalculated.

## [0.57.2] - 2026-11-15

### Added
- **Every tabulator card has a Send to admin button.** It sends only that card through the same `/api/scorecards/submit` path as the batch send, refuses a card that is not ticked as checked with that reason, marks the card sent, and the card says "Sent to admin HH:MM" until it is edited. The admin still imports, approves and publishes it; the button does not publish anything itself. No migration.
- **Remove card is on every card, including the players the system added.** It was only on cards added by hand or marked not in the system. It now confirms, removes the card from the shared copy through the merge's removal marker, and offers Undo until the page is reloaded. A card that was already sent keeps its copy in the admin queue, and Refresh list from system can add a removed player back. No migration.

### Changed
- **The batch send follows the player filter and the batch.** It used to send every checked card on the page. It now sends only the checked cards the page is showing, so a tabulator can filter one player (or pick a batch) and send just that set. The button count is the number of shown checked cards waiting, and the confirmation names the filter. No migration.

## [0.57.1] - 2026-11-15

### Added
- **The public landing and the clubhouse TV carry Converge, the club's connectivity partner, at
  sponsor size.** The landing footer adds the Converge mark under the platform line, and the TV
  footer shows it beside the TeeLine lockup. The TV strip is set in ordinary sentence case at a size
  that reads from a chair, with the board's plain-language description. No migration.

### Fixed
- **A card sent from the tabulator is scored with the desk's handicap, not the number written in
  the HDCP box.** The desk's playing handicap (the registration index on the player's tee at the
  event allowance) is the scoring number; the card's own figure is kept beside it and named when it
  differs. A player with no desk handicap is refused with a plain sentence naming the desk, instead
  of being scored from a card reading. No migration.
- **A class corrected in the desk follows the player's live results.** Migration
  `20261114000500_class_and_handicap_follow_desk.sql` adds a trigger that carries a registration's
  class change into `round_results`, and a service-role `reset_handicap_from_desk` function for the
  one-off backfill. It is **applied on the live project**; `reset_handicap_from_desk` is present and
  the class change now reaches live results. The tabulator scoring change above works from the desk
  number independently.
- **One-off desk sync script:** `scripts/desk-sync-2026-11-14.sql` is included for the record. It is
  not a migration and the app never runs it.

## [0.57.0] - 2026-11-15

### Added
- **The draw board can be rearranged by dragging.** Drag a player onto another player to swap the
  two, in the card view and the table view, or onto a group with room to move them there. A drop is
  decided by `src/lib/draw/drop-intent.ts`, which asks the same `swapPlayers`, `moveSet` and
  `dropCheck` the buttons already run, so locks, checks, manual overrides, undo and Live mode behave
  the same. A full group offers a swap that is finished on a row, and a drop the rules forbid is
  refused with the action's own reason in a red line instead of being dropped silently. The line
  after a drop offers the existing one-step Undo. A finger drags from the same handle as a mouse; the
  Swap and Move buttons, the checkboxes and the command box are unchanged. No migration.

### Migrations shipping with this release

- `20261115000300_correct_handicap_no_rules_version.sql`: **written, not applied.** Apply it after
  `20261114000300_correct_handicap_snapshot.sql`. It lets a played round's handicap be corrected when
  the round has no rules version stored, which is true of Day 2 and Day 3.

## [0.56.0] - 2026-11-15

### Added
- **The public sees nothing until the club releases each category, then the top three.** A new
  `/results` podium holds six independent lanes: Class A to D, Net overall and Gross overall. A held
  lane is blank. A counting lane shows the number only, cinema style, driven by the server clock so
  every phone agrees. A released lane shows the top three with the tie mark the desk confirmed and a
  one-shot flash. The desk page `/awarding` holds or releases one lane at a time and sets the seconds.
  All scores moved to `/results/all`. A held lane returns nothing to a direct database call, not just
  to the page.
- **A demo flag rehearses the ceremony on staging.** `AWARDING_DEMO=1` serves fictional sample boards
  on a loop and is refused in production.

### Migrations shipping with this release

- `20261115000200_results_reveal.sql`: **written, not applied.** Without it the blackout still works
  through the existing release gate, but the per-lane countdown cannot be read by a signed-out page.



## [0.55.0] - 2026-11-15

### Added
- **The tabulation page can add a card for any player in the event, or for a name that is not in the
  system.** "Add card for a player" searches the whole event, not just the day's draw, and says when
  the player already has a card for that day and session, or is drawn in the other shotgun. A name the
  event does not hold becomes a card marked "Not in the system: tell the admin", which the admin has
  to add before the scored card can be sent. No migration.
- **The tabulator page keeps a snapshot of the shared copy before a reset or a replace, and can undo either action in the page.** "Reset to first reading" now asks for the word RESET. Both it and "Replace all from export" write the current shared document to `snapshots/<slug>/` in the private bucket before changing it; if the snapshot cannot be kept, the action stops and the page says to export JSON first. The Undo button restores the page as it was until the page is reloaded, and the snapshot remains for recovery afterwards. No migration.
- **The shared scorecard document records who saved it.** `updatedBy` is taken from the signed-in account, and the live label names the account that saved the copy. No migration.

- **A card saved on `/scores` is scored with the WHS playing handicap and can reach the public board
  by itself** (issue #301). The handicap comes from the player's registration index, capped at the
  event maximum, converted with the registration tee at the event allowance. The HDCP box on the card
  is a note only: when it differs it is shown beside the WHS number ("card says 22, plays off 18
  (index 16.4, White)") and written to the audit sentence, and nothing typed there can change a net
  score. A player with no index on file, or an index of 0, plays off index 0 and is flagged on the
  card and in the review list ("Check index") instead of being scored silently. Every card approved on
  the desk is checked the same way, so a card that arrived by import or from the tabulator gets the
  WHS snapshot before it is approved; a snapshot that already plays off the same number is left alone,
  and a frozen snapshot that differs is refused with the fix named (Correct handicap). The Review tab
  has one publishing control per event and day with three modes: publish every saved card (the
  default, and what the event runs on), publish checked cards only, and manual. A run of saves is one
  publication after about two seconds, and a sheet or tabulator import publishes once after the batch.
  The old publish-on-verify checkbox keeps its meaning (checked only / manual) in a browser that had
  it set. Migrations: `20261114000100_card_handicap_snapshot.sql` is required for the save path and is
  **not applied**; `20261115000100_card_handicap_signed_handicap.sql` lets a card snapshot hold a
  negative playing handicap, is needed only for a player who plays off a negative number, and is
  **not applied**. Until the signed file is applied such a card is refused with a message naming it.

### Changed
- **The HDCP box on `/scores` no longer prefills for a correction.** It holds what the paper card
  says, and the snapshot no longer stores that number, so the desk types it again instead of being
  shown the WHS figure as if the card carried it.
- **The tabulation page looks and works like TeeLine.** It carries the TeeLine mark, the app's colours
  and 44 px controls; the search, day, session, batch picker, add button and counts sit in one bar
  that stays on screen while the cards scroll, and `/` puts the cursor in the search box. Each card
  says "Unsaved, saving shortly", "Saving", "Saved 14:02" or "Not saved: reason", and the same words
  appear in the bar. A card added or jumped to is no longer left hidden by the find box, day or
  session. No migration.
- **A card plays off the WHS playing handicap for the tee written on it.** The page converts the
  player's index with the course's own tee ratings from the field list (rating, slope and that tee's
  par), falling back to the page's copy of the ratings if the deployment does not send them. The HDCP
  box is labelled "Card says", is kept for the record and is never used to score. A player with no
  index, or an index of 0, is named as a system problem for the admin and is not ranked. No migration.
- **Two tabulator saves are now serialised around the merge.** The card-by-card merge already kept both people's cards, but two saves arriving in the same moment could both read the same shared copy and the second write would drop the first one's cards. A short lease (`_locks/<slug>.json`, ten seconds, taken over when its holder stops answering) makes the read, merge and write one step. A save that finds the lease held answers 423; the page keeps the edits and retries. No migration.

### Fixed
- **A reload no longer replaces this browser's unsaved cards with the shared copy.** The page applied the shared document over its local copy on load, so a save that failed, or a page closed before its first save, lost the work that was only in the browser. The page now keeps the local copy, sends it through the server's card-by-card merge, and shows the merged result; it says how many cards it kept. Each tab also has its own browser copy, with a one-time move of the old shared key.
- **Two people saving different scores on the same card now see the disagreement on the card.** The newer save still wins the card, but the merge writes a note naming the hole, both scores and the account whose value lost, so the checker looks at the paper card instead of the difference disappearing.

Verified on the branches: `pnpm check` and `pnpm check:ui` passed for the save-safety change (2780 tests, 243 browser checks, 0 console errors; the lease and the snapshot were tested against a fake bucket, not the live Supabase project, and the reset prompt was not exercised because the bundled page has no first reading). `pnpm typecheck`, `pnpm lint` and the focused scorecard tests passed for the tabulator change, with the build and the browser suite left to CI.

### Docs
- **`src/lib/scorecards/page-tabulator.test.ts` pins the page's shape** (pinned bar, 44 px controls,
  "Card says", both ways to add a card), and `merge.test.ts` holds that the shared document may only
  gain fields, so a page opened before the deploy keeps working.
- **The final-day plan is in `docs/PLAN.md`**: the diagnosis after Day 3, the owner's decisions of 15 Nov,
  the work in flight (#301 to #305) and the guardrails while production is live. 22 resolved issues and
  4 stale pull requests were closed.
- **`docs/PLAN.md` records the tabulator save-safety change:** the lease, the load merge, the snapshot and undo, and what was not exercised against the live bucket. No code change.

### Migrations shipping with this release

- `20261115000100_card_handicap_signed_handicap.sql`: **written, not applied.** Needed only for a
  card that plays off a negative number. Until it runs, such a card is refused with a message naming
  the file; every card that plays off 0 or more saves normally.
- `20261114000100_card_handicap_snapshot.sql`: **applied.** `save_card_handicap_snapshot` is live.

## [0.54.0] - 2026-11-14

### Added
- **Editing a player's index now corrects their played rounds.** The Edit index dialog works the
  playing handicap out from the registration's own tee (the category tee only when the registration
  has none), shows which tee it used, and saves that tee back, so an edit no longer replaces the tee
  taken from the paper cards. After the registration is saved, every round being scored or published
  that the player has a card in is corrected through `correct_handicap_snapshot`, and a round that was
  published is published again, so the public page shows the new number. A round that refuses is named
  in the desk's error message; the registration save stays. Owner and organizer only, as the database
  requires. No migration.

### Changed
- **Every published card of Days 1 to 3 now plays off the WHS playing handicap for the tee written on
  the card** (owner, 14 Nov 2026). The number in the HDCP box no longer decides anything; a player with
  no index on file is held at their published card until the admin checks the index. Published as Day 1
  v11, Day 2 v6 and Day 3 v9; the frozen handicap snapshots were aligned by a SQL file the owner ran.
  The one-off script is `scripts/normalize-published-handicaps.ts`. The system change that makes this
  the rule for new cards is issue #296. No migration in this change.

### Docs
- **`docs/PLAN.md` records 0.52.1 and what followed it:** the live-sync release and its Vercel-blocked
  first deploy, the rule that merges to `main` and `staging` are made as `J-Akiru5`, the owner's
  decision to cap the playing handicap at the event maximum (not built), the stale
  `fix/0.51.1-handicap-scan` branch, and the four tabulation accounts. No code change.

## [0.53.0] - 2026-11-14

### Added
- **A clubhouse TV board at `/tv` rolls the scores.** It shows which day is on screen, who played the
  morning and who played the afternoon, and what each scored: net and gross Stableford points, holes
  counted, pair, flight and tee time. Every figure is the frozen published one, so the screen never
  shows a card the desk has not released. Each column rolls its list up the screen, one pass at a time,
  and the board moves to the next list when every column has finished. The screen refreshes itself
  once a minute. The roster, pairings and team rows now share one card layout. No migration.
- **A staging watcher for the owner's PC (`pnpm watch:staging`).** It listens to `staging`, builds the
  release candidate, runs the checks, opens the release pull request and waits for the owner's `ship`
  label before anything reaches `main`. Tooling only: no change to the app. See `docs/VERSIONING.md`.

## [0.52.4] - 2026-11-14

### Fixed
- **Every player's public profile shows their playing handicap.** The profile took the playing
  handicap from the player's published scorecards, so a player with no published card showed a dash,
  which was most of the field. It now also reads the playing handicap the system holds for the
  player's entry, the same number the draw and the scorecard use, so every player with a confirmed
  entry shows one. When a card is published its handicap still wins, so the profile always agrees
  with the card under it. A player the system has no handicap for yet (no index or tee) still shows a
  dash rather than a guess.
- **Migration written, not applied:** `20261114000400_public_profile_playing_handicap.sql` replaces
  `public_player_scorecard()` with the same function plus two lines, `r.playing_handicap` in the
  player's row and `'playingHandicap'` in the player object. It keeps the release gate (the
  tournament is published and its leaderboard is released) and the public grants, changes no table,
  column or policy, and exposes no other field. Until it is run in the Supabase SQL editor the page
  behaves as before: the card's handicap when a card is published, a dash otherwise.

## [0.52.3] - 2026-11-14

### Fixed
- **Import JSON no longer gives a player a second card.** It used to skip only a card with the same id,
  so a file whose cards had other ids (a scan file, or cards made before the assigned list) added a
  duplicate for every player already on the page, and the scores in the file for a card already there
  were ignored. Import JSON now goes through the same review as a photo scan: you pick the day, the
  session and the batch, and the dialog starts on **Search every card on this page**. Each card in the
  file is matched to a card on the page by player name, in any word order and ignoring accents and
  capitals. A player who already has a card is updated: blank holes take the file's scores, scores
  already on the card are kept, a score that disagrees stays and is written in the card's note, and
  the card is unchecked if it gained scores. A player with no card gets one. The dialog lists who is
  new and who is already there, and how many scores each existing card would gain, before anything
  changes.
- **Imported and scanned cards are linked to the system's player.** A new card, and an existing card that
  had no link, now carries the player and registration ids from the system's field list for its day, and
  takes the group and tee when it had none, so **Send checked cards to admin** knows who it is. A name
  that is not on the system's list for that day is added anyway, with a note that the admin has to
  match it. A card's own day and session, when the file has them, win over the dialog's.

## [0.52.2] - 2026-11-14

### Fixed
- **The 0.52.1 tabulator fix reaches production.** Vercel refused to deploy the 0.52.1 merge because
  its author is not a member of the Vercel team, so production kept running 0.52.0. This release
  changes no code: it is the same code as 0.52.1, merged under a team member's identity so Vercel
  deploys it. No migration.

## [0.52.1] - 2026-11-14

### Fixed
- **Several tabulators can work in one account at once, and they see each other's work.** The shared
  document was loaded once when the page opened and every save replaced it whole, so what user 1
  saved never reached users 2 and 3, and the last person to save erased everyone else's cards. Now
  every card and batch carries a revision, the server merges each save card by card instead of
  replacing the document, and every page checks for other people's changes every three seconds (a
  few bytes when nothing changed). A card someone else changed or added appears on its own and is
  outlined for a few seconds; a card being typed in is never overwritten and the cursor stays where it
  was; the **Checked against the paper card** tick and a removed card reach everyone. Two people
  adding the same player from the system get one card, not two. A status line beside the save note
  shows when the page last synced and what came from others. The database is unchanged: the
  document is still one file in the same private Supabase bucket.
- **Sending to the admin no longer sends the same cards twice.** **Send checked cards to admin** sends
  only the checked cards not yet sent, shows how many are waiting, and a card edited after it was sent
  goes back to unsent on its own. Before, any edit anywhere cleared the sent marker on every card.
- **Every card has a Save card button.** It saves that card to the shared copy at once and answers on the
  card: "Saving…", then "Saved at 3:41:12 PM · everyone can see it", or "Unsaved changes" while the card
  holds edits the shared copy does not. Saving does not tick **Checked against the paper card**; the two
  are separate. Everything is still saved on its own every two seconds.
- **Each batch says how many players are checked out of how many.** The batch button reads
  "Batch 3 · 24 checked of 132" instead of "(24/132)", the batch picker says the same, and the line
  under the buttons names the open batch's checked, total and still-to-check numbers.
- **A device that worked offline, or on the older page, loses nothing when it first syncs.** Its cards
  are merged into the shared copy: a blank hole takes the other side's score, a hole where both typed
  something keeps the shared score and the card note records this device's, a checked tick is kept, and
  cards that exist only on that device are added.
- **Known limit:** two people editing the same card within the same few seconds is settled card by
  card; the later save wins for that card.

## [0.52.0] - 2026-11-14

### Added
- **A player's handicap record can be added or corrected from their page (#204).** Handicap history
  has **Add index** for an owner or organizer, and **Edit** on every record. Saving a date that
  already has a record updates it; a new date adds one. The sheet changes the player's record
  history only, not the index the current event uses, and says so next to a pointer to the existing
  **Edit index** button. The write is audited with the actor, the time, the old and new index, the
  date and the reason, and the database refuses a desk account. Demo mode works from memory.
- **Migration written, not applied:** `20261114000200_save_handicap_record.sql` adds one function,
  `save_handicap_record`, which performs the role check, the range and reason checks, the upsert on
  `(player_id, effective_date)` and the audit row. It changes no table, constraint, trigger or
  policy. Saving a record in connected mode fails with a plain message until it is applied.
- **`/scores` can save a card under the 24th Bamboo Tee rules (#258).** When a round's rules version
  is `bamboo-tee-2026`, the entry form asks for the HDCP written on the card instead of a marker,
  and **Save and approve card** stores the handicap, the card and its approval in one step, each
  with its own audit row. The playing handicap is the HDCP box with the decimal dropped (16.7 plays
  off 16) and a blank box counts as 0. One desk-checked card is enough, so the round has to be
  opened with one required card. An X is a pick-up: 0 points, no stroke count. The marker is not
  asked for or shown: a stable stand-in player is stored because the database needs one, and the
  approval's audit sentence says so. A round on any other rules version is unchanged.
- **The scoring sheet export imports into `/scores`.** Scores, Review has a new panel for the JSON
  the sheet at `/scorecard/` exports (`bamboo-scores-edit`). Every card is matched to a player by
  exact name or listed as unmatched. A blank hole, an unreadable handicap, a written total that does
  not add up, or a second card for the same player blocks that card by name. Cards the sheet marks
  verified are saved and approved; the rest are saved for approval. Importing the same file again
  changes nothing. A file set to the sheet's WHS setting is refused whole.
- **Migration written, not applied:** `20261114000100_card_handicap_snapshot.sql` adds one function,
  `save_card_handicap_snapshot`, which stores the card's handicap in the round's snapshot. It
  changes no table, constraint, trigger or policy. Saving a card under the rules fails with a plain
  message until it is applied.
- **The handicap a played round is scored from can be corrected by an owner or organizer (#204,
  #270 point 2).** The Scores screen's handicap summary has **Correct handicap**; the sheet takes
  the index, the effective date and a reason. The database records who made the change, why, and
  the old and new values, recalculates that player's result, and the next publish carries it to the
  public board. It refuses a final round and a change without a reason. The player's record history
  and the event's frozen index stay separate.
- **Migration written, not applied:** `20261114000300_correct_handicap_snapshot.sql` replaces the
  `handicap_snapshot_guard()` body with a bypass that only the new
  `correct_handicap_snapshot` function turns on for its own transaction, and adds that function. It
  changes no table, column, policy or data. Until it is applied, the correction sheet fails with a
  plain message and the build is unchanged.
- **Manual score entry on `/scores` is keyboard-first (#259).** Find a card by any part of the
  name, or filter by day, session, class and card state; the tiles count entered, verified and
  still missing for the chosen session. The 18-hole grid takes digits or `X`, Tab or Enter moves
  to the next hole, and **Save and next** opens the next card with the keyboard on its first field.
  The cells are 44px on a tablet and the group or starting hole is shown beside the card.
- **A verified card publishes itself (#260).** After a card is approved, the desk publishes the
  round after a two-second pause, one publication for a run of cards, and clears the shared public
  reads through the existing publish path. The choice is remembered in this browser for the event
  and day, and the **Publish provisional** button remains the manual path. Not in this change: a
  server-side per-round setting and one-step undo; both are recorded as follow-ups.
- **The tabulation page starts from the players the desk assigned, not a blank page.** On a fresh day
  and session page (Day 3 AM, Day 3 PM and so on), the page lists every player with a group and tee
  time for that session, in start order, with their group, tee and system playing handicap. Only the
  18 hole scores and the card's HDCP box are typed; the name, class and system handicap are read-only.
  A day, session, group or tee the tabulator corrects is kept and labelled for the admin. An existing
  day with cards is never changed on load; **Refresh list from system** is the explicit way to add a
  missing player.
- **Checked cards go to the admin's scoring queue.** **Send checked cards to admin** freezes only the
  cards ticked against the paper, resolves a blank HDCP box to the system playing handicap, keeps the
  partner as marker, and leaves name-only cards for the admin to match. `/scores/review` lists the
  submissions; the admin reviews one, imports and approves it with their own staff session, and
  publishes. The tabulator cannot approve or publish. The live day documents are read as they are and
  never reset by the deploy.

### Fixed
- **The tabulator stops its save timer when the session ends, and the sign-in page shows the form
  instead of bouncing a stale session between `/login` and `/scorecard/`.** A stale tabulation
  session previously produced a refresh loop every couple of seconds.
- **Editing one partner's index classes the pair, and an index above the event maximum no longer
  bypasses the cap (#268).** The Edit index dialog cuts the class on the average of both partners'
  numbers, in the event's flight basis, with an index above `maxIndex` counted as the maximum, and
  saves that class on the partner's registration too. The desk, the player page and the board then
  show both partners in one class without a redraw. The playing handicap is worked out from the
  capped index while the index entered is kept on file. The routing engine now classes on
  `flightBasis`, so the dialog and the draw always agree. No migration.

## [0.51.0] - 2026-11-14

### Added
- **`/scores` can save a card under the 24th Bamboo Tee rules (#258).** When a round's rules version
  is `bamboo-tee-2026`, the entry form asks for the HDCP written on the card instead of a marker,
  and **Save and approve card** stores the handicap, the card and its approval in one step, each
  with its own audit row. The playing handicap is the HDCP box with the decimal dropped (16.7 plays
  off 16) and a blank box counts as 0. One desk-checked card is enough, so the round has to be
  opened with one required card. An X is a pick-up: 0 points, no stroke count. The marker is not
  asked for or shown: a stable stand-in player is stored because the database needs one, and the
  approval's audit sentence says so. A round on any other rules version is unchanged.
- **The scoring sheet export imports into `/scores`.** Scores, Review has a new panel for the JSON
  the sheet at `/scorecard/` exports (`bamboo-scores-edit`). Every card is matched to a player by
  exact name or listed as unmatched. A blank hole, an unreadable handicap, a written total that does
  not add up, or a second card for the same player blocks that card by name. Cards the sheet marks
  verified are saved and approved; the rest are saved for approval. Importing the same file again
  changes nothing. A file set to the sheet's WHS setting is refused whole.
- **Migration written, not applied:** `20261114000100_card_handicap_snapshot.sql` adds one function,
  `save_card_handicap_snapshot`, which stores the card's handicap in the round's snapshot. It
  changes no table, constraint, trigger or policy. Saving a card under the rules fails with a plain
  message until it is applied.
- **The tabulation page starts from the players the desk assigned, not a blank page.** On a fresh day
  and session page (Day 3 AM, Day 3 PM and so on), the page lists every player with a group and tee
  time for that session, in start order, with their group, tee and system playing handicap. Only the
  18 hole scores and the card's HDCP box are typed; the name, class and system handicap are read-only.
  A day, session, group or tee the tabulator corrects is kept and labelled for the admin. An existing
  day with cards is never changed on load; **Refresh list from system** is the explicit way to add a
  missing player.
- **Checked cards go to the admin's scoring queue.** **Send checked cards to admin** freezes only the
  cards ticked against the paper, resolves a blank HDCP box to the system playing handicap, keeps the
  partner as marker, and leaves name-only cards for the admin to match. `/scores/review` lists the
  submissions; the admin reviews one, imports and approves it with their own staff session, and
  publishes. The tabulator cannot approve or publish. The live day documents are read as they are and
  never reset by the deploy.

### Fixed
- **The tabulator stops its save timer when the session ends, and the sign-in page shows the form
  instead of bouncing a stale session between `/login` and `/scorecard/`.** A stale tabulation
  session previously produced a refresh loop every couple of seconds.

## [0.50.1] - 2026-11-14

### Fixed
- **A card added while a batch is selected joins that batch and the view stays on it.** Add card by
  hand used to switch the page back to All cards so the blank card was visible. It now adds the card
  to the selected batch and keeps that batch selected; only a filter that would hide a blank card
  (Done, Issues, a difference) falls back to All cards. Add players from the system starts on the
  selected batch, and Import JSON adds its cards to it instead of making a second batch.

## [0.50.0] - 2026-11-14

### Added
- **The tabulation page works by playing day and session.** Every card carries the day and the AM or
  PM shotgun it was played in, defaulting to the day and session the page is named for. The system's
  field list is read one day at a time, so a Day 2 card is checked against Day 2's groups and not
  Day 1's. The page lists the event's own playing days instead of assuming four, and a new card gets
  its day and session while it is scanned.
- **Players come into the tabulation page from the system, so no JSON file is needed.** **Add players
  from the system** picks a day, session and optionally a group; each player arrives as a blank card
  with name, group, tee and class filled in, and a player already on the page for that day and
  session is not added twice.
- **A review batch can be started by hand.** **Start a review batch** offers an empty batch, the
  cards shown, the cards in no batch yet, one day and session, or cards picked by name. A batch only
  groups cards; it changes no score.
- **The tabulation page follows the event's handicap rules.** The HDCP written on the card is the
  playing handicap with the decimal dropped, and a plus handicap gives strokes back on the easiest
  holes. A card with no HDCP uses the system's playing handicap for that player: the frozen index,
  capped at the event's maximum index, on the player's tee. The maximum index and allowance are read
  from the event instead of being fixed at 30 and 100%. `src/lib/scorecards/page-handicap.test.ts`
  holds the page's copy of the rules equal to the engine.

### Changed
- **The scan dialog asks which day and session the new cards belong to**, and remembers the last
  choice so a run of photos does not ask again for every card.

### Fixed
- **Migration `20261111000100_public_photo_token.sql` runs on the live project.** The first version
  deleted rows from `storage.objects` in SQL, which Supabase now refuses ("Direct deletion from
  storage tables is not allowed"), so the run failed and rolled back. The revised file never touches
  `storage.objects`: it clears old public paths, and its trigger only clears the path when consent is
  withdrawn or the player is retired. The app already removes the files through the Storage API.
  Not yet applied.

One migration ships with this release: `20261111000100_public_photo_token.sql`, **not yet applied**
to the live project. The tabulation changes add no migration.

## [0.49.0] - 2026-11-14

### Added
- **All scores can be read as a table or as a list of cards.** A **Show as** control above the
  filters switches between the nameplate cards and a ruled table with Player, Class, Net and Gross
  columns in the scorecard's table style. Each table row keeps its days and sessions under the name,
  and the class column steps aside on a phone. Cards stay the default.
- **The morning and afternoon filter is always available.** It no longer waits for a day to be
  chosen: picking Morning shows the morning rounds across every day and each row says which days
  counted.
- **Scanning a card asks which batch it belongs to, and a rescan updates the card instead of
  adding a second one.** After the reader returns, the dialog offers a batch picker (a new batch, an
  existing batch, or every card on the page) and preselects the batch that already holds the most of
  these players. A player already in the chosen batch is matched by name, in any word order and
  ignoring accents and capitals. Blank holes on that card get the new scores; scores already on the
  card are kept; a score that disagrees is left alone and written in the card's note; and a card
  that gained scores is unchecked so it is looked at again. A name that matches more than one card is
  added as a new card with a note, never merged. The list in the dialog shows which cards are new and
  how many scores each existing card would gain before anything changes.
- **Take photo opens a live camera view in the page.** Several cards can be photographed in a row
  and read together. It works on a laptop webcam as well as a phone; the old file input with
  `capture` only opened the file picker on a laptop. When the camera is blocked, missing or
  unsupported, the page says why and offers one click to the device's camera app or photo picker.
- **When the reader returns nothing for a photo, the desk can still add a blank card for it** and
  type the scores in from the paper card, in a batch of its own.
- **The review panel has a name filter, a batch picker and Add card by hand.** Add card by hand no
  longer hides the new card behind an active batch filter. Every batch has a **×** to remove it, and
  **Remove reviewed batches** clears the ones where every card is checked. Removing a batch removes
  the label only; no card is deleted.

### Fixed
- **The scorecard toolbar no longer covers the batch tools on a phone or a short window.** It scrolls
  away like any other block on those screens, and a save that overlaps the timer's save waits for it
  instead of showing an error.

No migration.

## [0.48.0] - 2026-11-14

### Added
- **All scores can be narrowed by class.** A third dropdown beside Day and Time of day lists the
  classes on the current list and keeps only the chosen one.

### Changed
- **The All scores name search is the shared one.** It now uses `@/lib/names`, the matcher the desk,
  the pairings page and the programme already use, instead of a private copy, so a name typed
  without its accent ("tanada") finds "TAÑADA" and the word order does not matter. The class filter
  and the shared search come from the `/scores` entry issue (#259); its keyboard grid and card-state
  filters are desk-only and stay there.
- **The start sheet prints one page per session, with Flight A and Flight B.** Morning waves print
  first and the afternoon on the next page; each start wave is a flight in tee-off order, groups run
  in hole order, and each player shows tee, index and playing handicap (`NH` when there is none).
  Photos no longer print on the start sheet. The morning and afternoon split is at 12:00. From PR
  #233, by Karl.

### Docs
- **The complaint desk is in `docs/RUNBOOK.md`:** who files, the four forms and labels, the privacy
  rule while the repository is public, the five states, the evidence that settles each type, and the
  `needs-verification` rule (#263).
- **A code check of index edits, board edits and their audit trail** is in
  `docs/handoffs/2026-11-14-board-edit-check.md`, with 14 gaps and a manual test list for production
  (#264). The gaps are filed as #268, #269, #270 and on #265.

One migration is written and not applied: `20261114000100_card_handicap_snapshot.sql` (see Added).

## [0.47.0] - 2026-11-14

### Added
- **Every player can find their own score on the public site.** The new **All scores** page at
  `/results` lists every player with a published card, where the team board stops at ten teams. It
  opens on all days, then narrows by day, and by morning or afternoon once a day is chosen, and the
  name search finds a player by any of their words while ignoring capitals, accents and word order.
  Each card lists the player's rounds with the day and session each was played in and that round's
  own net and gross points, above the total. It carries no rank number and no leader styling,
  because it is the whole field, not a ranking. The public tab row gains a fourth tab, the phone
  bottom bar's **Board** now opens All scores, and the shared results shell carries the language
  control it was missing. No migration.
- **The home hero links to All scores**, between the pairings and leaderboard buttons.

### Changed
- **The team leaderboard points to the whole field.** A "See every score" link under the top ten
  says that the board stops at ten teams and opens the full list.

### Docs
- **The plan for the second half of the 24th Bamboo Tee is in `docs/PLAN.md`**, with the owner's
  feedback of 14 Nov 2026 filed as issues #258 to #266 and assigned. The agent section now records
  the one-orchestrator, DeepSeek v4.1 Flash builder protocol. GitHub issue forms for the complaint
  desk (index, schedule, name, score) are added. No code change, no migration.

## [0.46.0] - 2026-11-14

### Added
- **The scorecard page scans a card or takes a photo of it.** **Scan card** takes one or more photos
  and **Take photo** opens the camera. The card reader drafts the scores, then the desk chooses
  **Review now**, **Review later in a batch** or **Discard**. Later scans in the same visit join one
  waiting batch. Every cell the reader was unsure of is named on the card, an unreadable cell is left
  blank, and nothing from a photo is marked checked. The photo is not stored. It needs
  `SCAN_INFERENCE_URL` (and `SCAN_INFERENCE_TOKEN`); without it the page says the reader is not
  connected.
- **Tabulators sign in without typing a URL, and can sign out.** A tabulation account (the
  `scorecard_role` app role or an email in `SCORECARD_TABULATION_EMAILS`) lands on the scorecard after
  sign-in. The page shows the account, has **Sign out**, and gives club staff a link back to the desk
  or the staff app. The desk menu links the staff app.
- **The pairings board can swap and move players.** Swap two players (even between full groups), move
  or swap a pair or a set together, and use a type-to-edit command box ("swap A with B", "move A to
  hole 12"). A player's index can be edited from the board: the class updates, the player stays in
  their group, and a note shows when the class no longer matches.
- **Live mode on the board.** Board edits publish by themselves after about two seconds as one
  version, and **Undo last change** steps back one edit. Publishing sends no notifications.

### Fixed
- **Importing a JSON file no longer fails to save.** The save refused the whole day if any one cell
  was not 1 to 20 or X, and scan files write blanks as `0`, `null` or `-`, so every later save
  failed. Blanks are accepted in every spelling and stored as empty text, a cell that cannot be read
  is blanked and noted on the card, and a real out-of-range score is still refused with the card and
  hole named. Save errors on the page now show the HTTP code.
- **One dropped Supabase connection no longer stops saving until the server restarts.** The store
  forgets a failed bucket check and tries again, and an upload that throws is reported as a store
  error with a message.
- **The scorecard buttons say what they do.** **Import JSON** adds cards and downloads nothing;
  **Export JSON (download)** and **Save, then download a copy** are the two that download;
  **Replace all from export…** is its own button.

### Migrations
None.

## [0.45.0] - 2026-11-13

### Changed
- **The public pages are redesigned for older, non-technical members.** Names are the largest thing
  on the page and the avatar circles are gone: pairings are nameplate cards with a serif hole number,
  a time pill and a small flag motif, and leaderboard rows carry a gold flag with a crown on first
  place. The pairings masthead reads as one block, with the back control at the top left, the theme,
  language and help controls at the top right, the brand at the bottom left and the event, shotgun
  line and date at the bottom right. Tabs are a segmented control, the language picker is a labelled
  menu instead of a native select, and the advisory keeps its own dismiss control for the rest of the
  Manila day. Every public page now carries the public bottom bar (Club home, Pairings, Players,
  Board), the result tags always show their count, and the footer strips are hairlines with 44 px
  links. The sign-in page replaces the red "Sign in to continue" alert with a calm note and a way
  back to the pairings. No migration.

## [0.44.1] - 2026-11-13

### Changed
- **The desk can correct a ready player's index.** The registration desk shows **Edit index** on every
  entry (**Mark ready** stays for entries in review), and the player page has the same button in the
  Handicap card. The dialog starts from the index the event uses now, works out the playing handicap
  again and moves the player to the flight the new index falls in unless the desk picks one. The
  change is saved as an override with a required reason, so the old frozen record no longer locks the
  index. The board is not redrawn on its own. No migration.

## [0.44.0] - 2026-11-13

### Added
- **The scorecard system check includes the pair, group, tee time and playing day.** The field
  lookup now selects the scorecard's competition day instead of mixing groups from every day;
  group numbers restart per day. The check shows the system partner, pair number, group, start
  hole and tee time, and flags AM cards whose system tee is in the PM shotgun. No migration.

## [0.43.1] - 2026-11-13

### Fixed
- **The scorecard reads the Supabase service key under either Vercel variable name.**
  `SUPABASE_SERVICE_ROLE_KEY` and `SUPABASE_SECRET_ROLE_KEY` are both accepted, so the deployed
  app no longer returns 503 when the dashboard uses the second name.
- **Tabulator accounts land on `/scorecard/` after sign-in.** A tabulation-only account no longer
  falls into the player portal's "link your club record" screen.
- **The downloaded scorecard JSON can be imported by the page.** The export now includes the
  `bamboo-scores-edit` wrapper instead of the raw payload.

## [0.43.0] - 2026-11-13

### Added
- **The tabulation team can review Day 1 AM scorecards inside the existing app.** `/scorecard/` loads
  the saved team copy from the private Supabase `scorecard-documents` bucket, keeps already reviewed
  cards out of the next batch, and compares class, group, tee and HDCP against the live field. The
  "Save and download JSON" button saves the team copy and downloads the exact file for the admin to
  publish. Access is the `tabulation` app role, an optional email allowlist, and club
  owner/organizer/desk staff. No migration.

## [0.42.1] - 2026-11-13

### Changed
- **The public player card uses the same paper layout as the leaderboard card.** The table takes the paper palette (green header, light banded rows, hairline edges) instead of the page theme, so the profile card and the card opened from a leaderboard row read as one thing and the card stays legible in the dark theme. The rows, the totals and the pinned hole column are unchanged. No migration.


## [0.42.0] - 2026-11-13

### Changed
- **A pairing card leads with the starting hole, not the tee time.** The hole is now the largest
  text in the card header and the tee time follows as a smaller muted pill, in comfortable and
  compact views and on the printed sheet. The hole filter, the session headings and the published
  times are unchanged. No migration.


## [0.41.0] - 2026-11-13

### Added
- **The organizer can load their own pairing sheet on the Draw page.** An owner or organizer
  chooses an .xlsx workbook and the worksheet, reviews matched, fuzzy, ambiguous and not found
  names, ticks any fuzzy suggestion they accept, and replaces only the playing day on screen. The
  workbook is read in the browser and nothing is uploaded. Names that are not found or are
  ambiguous are listed with their hole and session so they can be fixed on the registration desk.
  No migration.
- **A pick-up (an X on the card) scores 0 and counts as a played hole.** The scoring engine now holds
  a hole with no stroke count: it scores 0 gross and 0 net points, counts toward holes played, stays
  out of the stroke totals, and a card with an X skips the written-total comparison because the
  numbers cannot add up to it. On the desk a person types `X` in a hole, or taps the X button under it,
  and the card shows `64 (+2 pickups)` in the same words as the public card. A conflict between a
  number and an X can be settled as a pick-up. The data layer sends `picked_up` only when it is true,
  so a card with no pick-up sends exactly what it sent before. **Migration written, not applied:**
  `20261113000200_pickup_scores.sql` adds `picked_up` to three scoring tables and replaces seven
  scoring functions so approval, canonical scores, results and the published card carry the flag. It
  changes existing tables and functions, so it waits for the owner's approval by name. **Until it is
  applied, an X works in the demo only.** On the live database a card with an X is saved with that hole
  blank and approval refuses it ("The card still has a blank or illegible hole"), so apply the migration
  before this build is promoted to `staging` or `main`.
- **The scan inbox has its database and its rules, but no screen yet.** The inbox holds photographed
  cards that are not scorecards yet and moves each one through uploaded, read, matched, confirmed and
  card created (or set aside). The app assigns the marker from the other team in the group and the desk
  can change it; the desk confirms the player. The rules are pure functions in
  `src/lib/scoring/inbox` (state changes, what blocks a confirm, marker assignment, duplicate photos in
  a batch). **Migration written, not applied:** `20261113000100_scorecard_scans.sql` adds one new table
  with member-read security and seven functions limited to the owner, organizers and the desk. It is
  additive and waits for the owner's approval by name.
- **The desk shows each player's class name.** The scorecard line reads `Class A` for the player on
  screen, and the standings table prints the class name under each player instead of the stored
  flight id. A player with no class reads `Class Not set` on the card and `No class` in the table.
  It reads the existing `flights` table. No migration.
- **A name read off a scorecard can be matched to registered players.** `matchPlayers` in
  `src/lib/scoring/match` returns up to four candidates, best first, each with the reasons in plain
  words (surname one letter off, given name matches, same group). It never picks one: the desk
  confirms. Not on any screen yet; the scan inbox will use it. No migration.
- **The desk scorecard shows a context line and prints on its own.** A "Print this card" button
  prints one card on white with the TeeLine mark, in the dark theme too. The line shows day, marker
  and playing handicap, and will show class, partner, team handicap, tee and group once the desk
  loads them; it leaves out a value it was not given instead of saying "Not set". No migration.
- **Both partners' scorecards open from the team leaderboard row.** A Scorecards button shows each
  partner's frozen card in the paper-card layout (a new reusable `PaperScorecard`). The row shows the
  team's accumulated Gross Stableford points and each partner's own net and gross points. No
  migration.
- **The landing page shows the leaderboard.** After the "For players" section: as of Day N of the
  event, in Philippine time, with a Provisional or Final badge, the top 5 teams and a link to the
  full leaderboard. It appears only when the leaderboard is released. No migration.
- **Player names read one way and search finds them.** Names are `SURNAME, GIVEN`. Search ignores
  accents, capitals, punctuation and word order across the desk, registration, staff app and public
  programme. The player edit form no longer reads `ADORIO, RONNEL` as first name `ADORIO,`. No
  migration. The live directory was corrected with `scripts/fix-player-names.ts`; published
  pairings were not touched.
- **The scoring desk is one card at a time.** `/scores` is the scoring input only: a searchable
  player picker that loads the player's current card or starts a new one, a marker picker, a
  readiness state, a photo or scan panel, an 18-hole grid with per-cell check states, and a live
  gross/net Stableford, OUT/IN, holes-entered and written-total summary. Cards, approvals, conflicts,
  bulk import and round setup are on `/scores/review`; standings, publication and finalization are
  on `/scores/results`. A correction saves a new revision and keeps the old one. No migration.

### Fixed
- **The scorecard bar is readable on a phone and sits under the app header.** The sticky bar with the
  player, the status and Submit was hidden behind the 84px header (the old single card had the same
  flaw). Below the large breakpoint it is now a slim bar offset by `--shell-header` that keeps the
  Submit button in reach, and the pickers scroll in their own card. Score cells are 44px high on a
  phone, the stroke-index row is labelled `SI` with the full words for a screen reader, and the label
  column stays put while the nine holes scroll sideways. The 640px table width and "Fill with par" are
  unchanged and still open for the owner.
- **A pickup no longer blanks a team's gross.** The team row showed `—` for gross, net and to par
  whenever one partner picked up a hole, and the public card dropped the pickup hole. The team row
  now shows accumulated Gross Stableford points; the card keeps the hole and marks it X.

### Changed
- **The scorecard prints as the paper card.** The desk shows two nine-hole tables with Hole, Par,
  Hcp row, Score and Net pts, OUT/IN totals, and the paper-card footer (Strokes, Holes with a score,
  Playing handicap, Net Stableford, Gross Stableford). The table scrolls inside the card on a phone.
  No migration.
- **The public player profile prints the paper card too.** The frozen card now renders as two
  nine-hole tables with Hole, Par, SI, Gross, Hcp, Net, Gross pts and Net pts, OUT/IN totals, and
  the same pinned row labels and contained sideways scroll on a phone. The card sits directly under
  the player's identity, before the pair score. No migration.

### Fixed
- **A public card never invents a score for a pick-up or a partial round.** A hole flagged
  `pickedUp` in the published snapshot stays an X with its par and stroke index: it counts as a
  hole, scores 0 points and has no stroke total. A card with a pick-up shows `-` for its published
  gross and net, while its points still sum. A partial card no longer prints a partial sum as its
  card total, the hole count is clamped, and a card naming another player is dropped. The profile
  summary reads the published card totals instead of a hole sum. A profile tee time now requires the
  same full name, so a junior or a namesake cannot receive another player's start. **Known limit:**
  the checked-in `build_round_scorecards` writes integer strokes only, so a republish through the
  current builder would replace X with a proxy stroke. Keep the external v5 snapshot until the
  writer carries the flag.
- **A public class follows the validated desk sheet.** The profile shows the card playing handicap
  instead of the frozen index, and the profile and leaderboard class use the live registration
  class. The leaderboard overlays the class on the frozen snapshot rows, so a validated correction
  appears without republishing the cards; scores stay frozen. The Day 1 AM registrations and round
  results were corrected to the validated JSON class for the paired players. The nine solo players
  stay `needs_review` until their pairs are supplied. No migration.
- **The draw uses the validated card class and card handicap.** A registration with the desk
  override now carries its stored class and card handicap into the draw; the frozen index is only
  the fallback. A pair keeps the stored class instead of being re-cut on the index average. The
  Day 1 AM registrations were set to the validated card handicap and class, with the override
  recorded. Migration `20261113000300_tee_holes.sql` adds the per-tee hole table for the next step;
  it is **not applied**.

### Migrations shipping with this release

- `20261111000100_public_photo_token.sql`: **written, not applied.** Run it on its own in the SQL editor.
- `20261113000100_scorecard_scans.sql`: **written, not applied.** The scan inbox has no screen yet.
- `20261113000300_tee_holes.sql`: **written, not applied.** The table is created; no code reads it yet.

## [0.40.0] - 2026-11-13

### Added
- **Both partners' scorecards open from the team leaderboard row.** A Scorecards button shows each
  partner's frozen card in the paper-card layout (a new reusable `PaperScorecard`). The row shows the
  team's accumulated Gross Stableford points and each partner's own net and gross points. No
  migration.
- **The landing page shows the leaderboard.** After the "For players" section: as of Day N of the
  event, in Philippine time, with a Provisional or Final badge, the top 5 teams and a link to the
  full leaderboard. It appears only when the leaderboard is released. No migration.

### Fixed
- **A pickup no longer blanks a team's gross.** The team row showed `—` for gross, net and to par
  whenever one partner picked up a hole, and the public card dropped the pickup hole. The team row
  now shows accumulated Gross Stableford points; the card keeps the hole and marks it X.

### Migrations shipping with this release
None.

## [0.39.1] - 2026-11-13

### Fixed
- **Player names read one way and search finds them.** Names are `SURNAME, GIVEN`. Search ignores
  accents, capitals, punctuation and word order across the desk, registration, staff app and public
  programme. The player edit form no longer reads `ADORIO, RONNEL` as first name `ADORIO,`. No
  migration. The live directory was corrected with `scripts/fix-player-names.ts`; published
  pairings were not touched.

## [0.39.0] - 2026-11-12

### Migrations shipping with this release
`20261110000400_provisional_publication.sql` turns provisional publication on for opened rounds and
lets a scored round publish without a separate "start scoring" step. Not applied in this branch.

### Changed
- `pnpm check` runs typecheck, lint, tests and build in order, and `pnpm check:ui` starts a dev
  server, runs the browser checks and stops it. CI calls the same two commands, so a local pass and a
  CI pass mean the same thing.
- `pnpm release:check` compares `package.json`, `VERSION`, `CHANGELOG.md` and the tag before a
  release is tagged.
- `plan/policy.yaml` now records the deployment allowlist that `vercel.json` enforces: `main` and
  `staging`.

### Fixed
- **Scoring follows the playing day on screen.** The scores desk, the round setup panel and the
  staff group score sheet read and write the selected day's round instead of the earliest round, so a
  day-3 card lands on the day-3 entry.
- **A card is only saved when every hole has a score.** The entry form starts blank, the written
  total appears only when all holes are filled, and a partly filled card is refused instead of being
  saved with par.
- **Saving a card confirms it and clears the form.** The entry key stays stable across retries, so
  a second tap cannot create revision 2.
- **A scored round can be published provisionally.** Provisional publication is on by default and
  `publish_round` accepts a round that is still open, so the public leaderboard is not held until
  finalization.
- **A scorecard cannot be recorded twice through the ordinary misclicks of a tournament day.** A
  synchronous gate on both the desk and the staff sheet drops a double click or a second tap while
  the first request is in flight, and the control says what it is doing. An identical card, a card
  already in from the same marker, and the same photo scanned twice are recognised by one shared pure
  guard (`src/lib/scoring/submission.ts`) and reported in plain words instead of being written or
  shown as an error. A retried submission keeps its capture key only while the card is unchanged. The
  demo repository and the Supabase adapter run the same guard. No migration.
- **A scanned card can be corrected cell by cell before it is submitted.** The desk shows the photo
  beside all 18 cells, each marked read, check, empty, typed or changed, with OUT, IN and TOTAL
  updating as cells change; Submit stays locked until every cell the reader left empty is typed and a
  person confirms the photo. The staff sheet shows the same review with numeric inputs. No migration.
- **The desk's manual card form starts empty.** It used to start at par for all 18 holes, so Submit
  without typing recorded a card nobody had read. "Fill with par" is now explicit, and Enter moves to
  the next hole. No migration.
- **An imported card with a blank hole can be corrected.** Opening a card with an unreadable hole
  shows an empty cell instead of the word `null`; the desk fills it and saves a new revision. No
  migration.

## [0.38.0] - 2026-11-12

### Added
- **Bulk scorecard import from JSON.** The Scores screen has an **Import cards from JSON** panel for
  cards transcribed outside the app. It downloads a fill-in template for the open round, checks every
  card against the round's players and published groups, and submits only the cards that pass. The
  file is checked against the same identity, self-scoring, idempotency and written-total rules as
  manual entry. Imported cards are `submitted`, never auto-approved. The format is documented for the
  transcriber in `docs/SCORING_IMPORT.md` with an example file. No migration.

## [0.37.0] - 2026-11-12

### Fixed
- **The public roster's View scores link is readable in the dark theme.** The card CTA now uses the
  theme-aware primary colour instead of the dark forest token, and the card stacks so the link stays
  at the bottom. The hover border and focus ring use the same theme-aware tokens. No migration.

## [0.36.1] - 2026-11-12

### Fixed
- **The desk role can correct a scorecard.** The Edit button on /scores was limited to owner and organizer, and so was the database function that records the correction reason, so a desk account could not fix a wrong hole. Both now allow owner, organizer and desk. Migration `20261112000200_desk_can_correct_scorecard.sql` (relaxes one role check, no data change); applied to live: see PLAN.md.

## [0.36.0] - 2026-11-12

### Changed
- **Branches brought back together.** Carries the compact phone app bar on Players and Leaderboard and everything on production, with Karl's day and hole dropdowns on the public pairings in place of the day chips. No migration.
- **The public pages show one tee time per session, the same for both flights.** The pairings cards
  and the public player profile's tee-time rows read 6:30 AM on the Day 1 and Day 2 mornings, 6:00 AM
  on the Day 3 and Day 4 mornings, 12:30 PM on the Day 1 to Day 3 afternoons and 11:30 AM on Sunday's
  afternoon. The staggered flight wave times (6:12, 12:42) stay in the stored draw, the snapshot and
  the desk screens; this is presentation only. No migration.

### Added
- **The public pairings day filter is a dropdown, and a starting-hole filter is beside it.** The
  day options keep the label and date and remember the last choice. The hole options list only the
  holes on the selected day, with **All holes** first, and fall back safely when the day changes.
  The flight filter now stays within the selected day, so the day control remains the browsing
  authority; a name search still spans every day. The filter row wraps on narrow screens and the
  empty state offers **Clear filters**. No migration.

## [0.35.2] - 2026-11-12

### Removed
- **The redundant tee-times section under the public pairings.** The pairings already carry the time
  and the hole, so the second list duplicated it. The desk tee-times board is unchanged.

### Fixed
- **Republishing one day no longer erases the others.** The published snapshot keeps each group's
  day, date, label and player ids, so publishing one day cannot drop another from the public board
  or the version history. No migration.

## [0.35.1] - 2026-11-12

### Changed
- **The public pairings page puts the next step on a phone's first screen.** Below 640 px the head
  is a compact app bar (an arrow back button, the theme, language and help controls, then the event
  name and dates), the organizer's advisory is one row that opens on a tap, and Pairings, Players
  and Leaderboard are a three-segment control. The name search and the first group now sit on the
  first screen at 360 px. Wider screens are unchanged. No migration.

## [0.35.0] - 2026-11-12

### Added
- **The theme control is on every public tournament page (issue #217).** `/pairings`, `/roster`,
  `/leaderboard` and `/rules` now show the existing System / Light (Ivory) / Dark (Charcoal)
  selector beside their language and help controls. The theme system, persistence, pre-paint
  script and contrast tokens were already in place; this only exposes the control on those pages
  and checks it in the browser suite. No migration.
- **The API regulation is adopted for the HTTP surface (issue #218).** `API_REGULATION.md` is in
  the repository, `docs/API.md` records the project decisions and deviations, and every wrapped
  route handler now sends `X-Request-Id` and `Server-Timing`, logs `WARN SLOW` over 300 ms and
  `ERROR VIOLATION` over 400 ms, and returns the error envelope for an uncaught failure.
- **`GET /api/v1/pairings/version`** is the versioned, enveloped pairings version endpoint. It and
  the legacy path share the read, the `s-maxage=10, stale-while-revalidate=20` cache and a weak
  ETag.
- **`pnpm api:check`** measures five public pages and the version endpoint, reports measured /
  skipped / total, and runs in warn mode. CI has a non-blocking API job while the backlog is
  burned down.

### Changed
- **The public tee-times board runs down the holes.** Each playing day's cards come out session
  first, then time, then starting hole, so a shotgun start reads 1, 2, 3 instead of first-name
  order. A start with no hole follows the ones that have one. No migration.
- **The public tee-times board shows cards and the starting hole again.** The 0.34.1 change that
  cut the board down to one row per player with a name and a time is reverted on the owner's
  instruction: each confirmed start is a card with its time, hole and the players on it, and the
  search results carry the hole and the "With ..." line. No migration.
- **The public pairings page no longer spends an auth round trip on a signed-out visitor.** It
  checks for the Supabase session cookie before calling `auth.getUser()`.
- **The leaderboard starts its three public reads together**, so the page pays the slower read
  instead of the sum of the leaderboard wait and the release/programme wait.

### Fixed
- **Marking a notification as read moves it out of the unread list (issue #219, duplicate of #197).**
  The alert moves optimistically, the database write follows, and a failure puts it back. Read
  items sit under a collapsed **Read (N)** section instead of staying among the unread items, and a
  `BroadcastChannel` updates other open tabs immediately. The badge still counts unresolved blocking
  and warning items until their cause is fixed; that rule is unchanged and now stated in the panel.
  No migration.

## [0.34.2] - 2026-11-12

### Added
- **An organizer advisory on the public pages.** A tinted panel at the top of /pairings, /roster and
  /leaderboard, dismissible for the session and hidden after its until date. It reads
  tournaments.public_advisory through a gated public function and shows nothing when the column is
  empty. Migrations 20261112000100 is applied to the live project.
## [0.34.1] - 2026-11-11

### Fixed
- **The public tee-times board no longer reveals the pairings or the hole.** Search results and
  board cards had shown the other players in the four-ball and a hole badge, which published the
  pairing on a page where the pairings are held. The board now shows one row per player with their
  confirmed time only, grouped by AM and PM for each playing day, in name order. A player whose
  session cannot be read from a confirmed time sits under Time not assigned with no time. No hole,
  partner, group mates, pair number, category or flight. No migration.
### Changed
- **The public tee-times board is a timetable, not a draw sheet.** Each playing day is split into
  its AM and PM starts, and each player appears once, in name order, with their confirmed time. A
  player with no confirmed time stands under "Time not assigned" and no time is printed. No
  migration.

### Removed
- **The tee-times board and its search no longer show the pairings or a starting hole.** No "With
  ΓÇª", no group-mate names, no pooled multi-name cards and no hole badge on either the day board or
  a search result: a player sees their own row only. No migration.

## [0.34.0] - 2026-11-11

### Added
- **Search on the public tee-times board.** A player can type any part of any name, in any word
  order, and find their day, time, hole and group mates. The search covers every day, not only the
  day on screen.
- **A player's tee time and starting hole on the public profile.** Each playing day shows the
  confirmed start and hole. A day with no time yet shows nothing rather than a placeholder.

### Changed
- **The roster search matches names written in any order.** "charles matiling" and "MATILING,
  CHARLES" both find the player. One shared matcher now serves the roster, the pairings list and the
  tee-times board; it ignores case, punctuation, accents and word order.
- **The tee-times board opens on today** in Asia/Manila, else the next upcoming day, else the first
  day.
- **The public pages wrap instead of overflowing at 360px.** Day chips and the tournament tabs wrap,
  and the footer links carry a 44px tap target.

### Removed
- **"Time to be confirmed" and "Day start time not set" are gone from the public pages.** A time
  that does not exist is not shown, and no time is guessed. No migration.

### Changed
- `pnpm check` runs typecheck, lint, tests and build in order, and `pnpm check:ui` starts a dev server, runs the browser checks and stops it. CI calls the same two commands, so a local pass and a CI pass mean the same thing.
- `pnpm release:check` compares `package.json`, `VERSION`, `CHANGELOG.md` and the tag before a release is tagged.
- `plan/policy.yaml` now records the deployment allowlist that `vercel.json` enforces: `main` and `staging`.
- `20261108004000_public_leaderboard_sides.sql` is retired as a recorded no-op. The pair `side` field it added already ships in `20261110000100_public_release_enforcement.sql`, and keeping the old body at an earlier version would let a future `supabase db push` replace the guarded leaderboard with an ungated one. `supabase/checks/2026-11-11-applied-state.sql` is the read-only check for the live ledger and the two contested 8 November migrations.

### Security
- **Public player photos are named after a random token, not the player id.** The public roster
  publishes player ids, so the old `{club_id}/{player_id}.jpg` object could be fetched from the public
  bucket without `photo_public_consent_at`. `20261111000100_public_photo_token.sql` adds
  `players.photo_public_token`, requires the public path to be `{club_id}/{token}.jpg`, drops the
  object when consent is withdrawn, replaced, retired or deleted, and removes the old guessable
  objects. **Not applied to the live project.** Existing consented public photos must be re-published
  from the desk (toggle public display off and on); the private originals are untouched.

## [0.33.0] - 2026-11-11

### Migrations shipping with this release
All four are applied to the live project:
`20261110000000_publish_views.sql` (the per-event policy), `20261110000100_public_release_enforcement.sql`
(the database gates for every public surface), `20261110000200_public_feedback.sql` (the feedback
table, RLS and submission RPC) and `20261110000300_feedback_followups.sql` (event association,
resolution notes and the digest kind). The follow-up migration was verified over the API on 11 Nov
2026.

### Added
- **Public release controls.** Settings now has a Public page tab with one switch each for pairings,
  tee times, player list, leaderboard, photos and rules. A held surface returns no data to an
  anonymous caller; releasing a frozen section does not republish or change the draw. The public
  pages distinguish held by the organizer from not published yet, and the control room links to the
  release tab while a section is held.
- **Public feedback and a private organizer inbox.** `/feedback` accepts improvement, bug and
  content notes with optional consented contact, a honeypot and a database-backed rate limit. The
  desk `/feedback-inbox` reads notes under RLS; only an owner or organizer can triage them.
- **Feedback follows the event and the organizer's resolution.** The public form can pass an
  optional `?event=` id; the database checks the event belongs to the club and is public. The inbox
  filters and labels by event, shows the event name, and lets an owner or organizer save a private
  resolution note. A desk account sees it read-only.
- **The desk shell shows a private count of new feedback.** The count refreshes on focus, on a
  one-minute interval, and when the inbox reports a status or resolution change. It is never shown
  on a public page.
- **An optional feedback digest can be queued.** `/api/feedback/digest` requires a signed-in owner
  or organizer and returns `configured: false` when `RESEND_API_KEY` and `EMAIL_FROM` are absent.
  When configured it queues one `feedback_digest` row in `email_outbox`; delivery is still the
  existing send route's job.

### Fixed
- **The demo release preview matches the browser checks again.** The demo starts with every public
  surface released; holding a surface remains the deliberate preview action, while the connected
  24th Bamboo Tee keeps its real `pairings: false` policy.

## [0.32.2] - 2026-11-10

### Added
- **Field maintenance scripts for the 24th Bamboo Tee.** `scripts/seed-bamboo-tee-players.ts`
  adds the players who are on the club sheet but were never entered, name only and marked for
  review. `scripts/sync-bamboo-tee-pairs.ts` applies the sheet's pairings.
  `scripts/apply-bamboo-tee-schedule.ts` sets every registration's playing days and morning or
  afternoon from `supabase/seed/bamboo-tee-2026-schedule.psv`, the sheet in 602 rows.
  `scripts/apply-bamboo-tee-zero-index.ts` records index 0 where none was on file. All of them
  support `--dry-run`, read the project keys from the environment, and are idempotent. No
  migration. No change to application behaviour, so this release changes no screen.

## [0.32.1] - 2026-11-09

### Fixed
- **The last PROFILE PLAYERS link is gone from the leaderboard and demo footers.** The public nav
  and its footer links now name only Pairings and Players; a player profile is reached from a
  Players card. No migration.

## [0.32.0] - 2026-11-09

### Migrations shipping with 0.32.0
`20261108004000_public_leaderboard_sides.sql` is additive and **NOT applied**. It adds a nullable
`side` field to `public_team_leaderboard()` and orders the member first. Until it is applied, the
page still shows both partners, but the member/guest order falls back to alphabetical.

### Added
- **The leaderboard uses the desk's pair-card format.** Each team is one card with a PAIR number,
  class and category, the team's points, and the two partners side by side under MEMBER and GUEST.
  The names link to the player's profile, and the card footer keeps THRU, GROSS, NET and TO PAR.
- **Player cards open the profile, and the profile shows the pair score.** A card on `/roster` opens
  that player's profile; the profile keeps the player's published cards and adds the pair's
  cumulative rank, points, holes, to-par and class.
- **Navigation follows the page the reader came from (issue #207).** The Rules page back link
  returns to the pairings view when the link carries `?from=pairings` or the referrer is the
  pairings page; otherwise it returns to the main page. The player profile back link returns to the
  pairings list. The not-out-yet screen uses Check again instead of a Rules button.

### Changed
- **The public nav is three all-caps tabs: PAIRINGS, PLAYERS and LEADERBOARD.** PROFILE PLAYERS is
  removed from the nav; a player's profile is reached from a Players card and keeps Players active.
- **The leaderboard is a pair-card list, not a table.** The pair stays together in one card, with
  MEMBER and GUEST in the same row.
- **The landing hero no longer shows Enter this event.** View published pairings is the primary
  action; the rest of the public entry flow is unchanged.

### Fixed
- The Rules page back link, the demo pairings back link and the Pairings not-out-yet actions now
  match the live page.

## [0.31.0] - 2026-11-08

### Migrations shipping with 0.31.0
`20261108003000_public_profile_leaderboard.sql`, applied to the live project on 8 November 2026
(details under Added).

### Added
- **Public player profile and cumulative two-man team leaderboard (issue #198).** The pairings page
  navigation is now `Pairings`, `Players`, `PROFILE PLAYERS` and `Leaderboard`; the `Tee times` pill
  is gone and the tee-time board stays on the pairings page. `PROFILE PLAYERS` searches a confirmed
  player and shows their frozen published card, partner, class, category and index.
  `/leaderboard` ranks two-man teams across every published round, with a category filter and a
  class filter, a ten-team limit and a `T` mark for ties. Equal teams share a rank and the
  organizers' written tie-break procedure is shown; the page does not invent a countback when the
  policy is missing. The anonymous leaderboard payload stays aggregate-only. Demo mode has sample
  profiles and a sample leaderboard.
- Migration `20261108003000_public_profile_leaderboard.sql` is additive and was **applied to the
  live project on 8 November 2026**. The owner ran it in the Supabase SQL editor as four pieces of
  the same SQL: the three functions, then the file's own self-check, which passed. The two new
  functions were then confirmed present and callable by an anonymous visitor through the public
  API. No round is published yet, so the team leaderboard answers an empty list and the pages have
  not been checked against live scores. It adds the player id to `public_programme()` and adds
  `public_player_scorecard()` and `public_team_leaderboard()`. All three read the frozen
  publication snapshot, never a live scoring table. The migration depends on
  `20261108002000_registration_pairs.sql`, which is already applied.

### Changed
- The pairings page navigation is the four tabs above, which replace the programme navigation
  0.30.0 shipped. That navigation's `Rules` pill is gone from the pairings page; `/rules` stays
  linked from the pairings footer and its not-out-yet notice, the roster, the home page and the FAQ.
- The old `/leaderboard` per-round gross and net tables remain as a fallback for a database without
  the new function. The live project has it now, so the page uses the cumulative team table.
- **Public labels are in capitals (issue #206).** The `Player Profile` tab is `PROFILE PLAYERS`, the
  `Official rules` and `Rules of play` links are `RULES OF PLAY`, and `TeeLine Golf home` is
  `TEELINE GOLF HOME`, in English, Tagalog and Hiligaynon (the two local languages keep their own
  words, in capitals). The per-class leaderboard that issue asks for is the class filter on
  `/leaderboard` from issue #198. No migration.

## [0.30.0] - 2026-11-08

### Migrations shipping with 0.30.0
No new migration. `20261108002100_fix_save_draw_round_id.sql` was applied to the live project on
8 November 2026; the fix it carries is recorded under Fixed below.

### Added
- **A public tournament rules page at `/rules` for the 24th IGCCI Bamboo Tee Invitational.** The
  organizers' nine-page Conditions of Play is arranged into eleven responsive accordion sections:
  tournament format, handicap and divisions, tee times, local rules and scoring, pace of play,
  mulligans, scorecards and disputes, tie-breaking, weather and withdrawals, and prizes. Strict
  penalties and local rules use callout boxes, and the page carries the source page for each section.
  A Rules pill in the public programme navigation, the home navigation and the public footers leads
  to it. The official PDF is served from `public/documents/24th-bamboo-tee-conditions-of-play.pdf`
  with Download and View PDF actions. The page is a reading aid; the PDF is named as the governing
  copy, and the three places where the document contradicts itself are shown as source notes rather
  than silently resolved. No migration.
- **Public pairings update themselves when a new version is published (issue #201).** Open
  `/pairings` pages check the published version while visible and online, back off while failing,
  and refresh without losing the search, flight filter, day tab or scroll position. Only a publish
  or an unpublish changes the answer; a draft edit is not announced. No migration.

### Changed
- **The public home page shows the venue instead of the tee time (issue #199).** The schedule, hero
  line, event cards and at-a-glance strip show Iloilo Golf and Country Club, with a Venue tile in
  place of First tee. No migration.
- **The draw board opens flight-first (issue #205).** Flight A, B, C are shown in start order and
  each flight's holes run in order; the class stays on every card as a sub-value. A Flight priority
  / Class priority toggle keeps the old class-first order one click away. No migration.

### Fixed
- **The registration card keeps both partners when the search matches one (issue #200).** Pair cards
  are built from every entry, and a card stays whole when either partner matches. Display only; no
  data change and no migration.
- **Saving the draw no longer fails on `group_members.round_id`.** Migration `20261108000900`
  replaced `save_draw` with a body copied from before `group_members.round_id` existed, so the
  member insert omitted the column and every save failed with a not-null violation, leaving the desk
  on ΓÇ£Not savedΓÇ¥. Migration `20261108002100` restores the round_id copy while keeping the null-round
  guard. **Applied to the live project by the owner on 8 November 2026** and verified by saving a
  Move. No app deploy was needed.

## [0.29.1] - 2026-11-08

### Fixed
- **The desk keeps the playing day you pick on Draw, Tee times and Print.** Selecting Day 2, 3 or
  4 no longer reloads back to Day 1, and the Tee times tabs now set the shared desk day. No
  migration.
- **The flight draw is hardened and three queue view bugs are fixed (issue #195).** A seeded fuzz
  test exercises 300 random fields and 200 random move sequences; the queue no longer stays on PM
  after moving to a day with no PM, the two-tee move list offers only its own holes, and the queue
  view and card stay out of a two-tee start. No migration.

### Changed
- **Migration `20261108001100` is recorded as applied to the live project.** The owner reported it
  on 8 November 2026; the record was not independently checked from this tree. No code change.

## [0.29.0] - 2026-11-08

### Migrations shipping with 0.29.0
`20261108002000_registration_pairs.sql` is additive and **applied to the live project on 8 November
2026**. The live project has 143 pairs and 283 pair members; pair 124 is complete. The earlier
8 November scheduling migrations were already applied before this release.

`20261108001100_cap_handicap_snapshot_index.sql` replaces `save_handicap_snapshot` so an index above
the tournament maximum is capped at the maximum instead of refused (issue #190). It changes one
function and no table. The owner reported it **applied to the live project on 8 November 2026**
(not independently checked from this tree). Without it, opening a round for a player whose index was
capped fails at the handicap snapshot.

### Added
- **A session runs at most Flight A and Flight B, and the desk can see and change the queue (issue
  #195).** A flight is a wave of groups, not a class: Flight A is the first group on every hole,
  Flight B the next group on every hole, shown as slots 1A, 1B and so on. Classes only set the order
  groups are listed in. The draw never makes a third flight: the limit is the tournament setting
  `maxFlightsPerSession` (default 2, not stored in the database yet), so a session holds 36 groups on
  18 holes. Groups that do not fit are left out whole, their players stay in "Not in a group", and the
  draw says how many. The draw page has a Flight queue view and an AM and PM filter with counts, the
  group cards and Details say Hole 1A, and Details has a Start hole select and a Swap start with
  select. A move, swap or reorder locks the groups it touches, is saved, and is recorded as a manual
  override. The control room has a Day select and a Flight queue card. A session with 18 groups or
  fewer is a single flight. No migration.
- **The demo draws every playing day in one click.** Make the draw and Start over draw each playing
  day with its own AM and PM sessions, the demo opens on the first day, and the All playing days
  option is gone. A connected desk still keeps one saved round per day and draws the day on screen.
  A developer can run the demo on the real field on one machine with `scripts/local-demo-field.ts`,
  which writes a git-ignored `.env.local` line and is never deployed. No migration.
 It lists the confirmed field with
  name, home club, frozen index, category and flight, with a name search and a flight filter. The
  browser receives only those five fields; the page returns no content while the event is
  unpublished. It is in the sitemap and linked from the pairings page. No migration.
- **The player scorecard understands team formats (issue #186).** The card shows gross and net,
  handicap strokes, points and relation to par. A pure engine covers four-ball, aggregate and
  scramble, and refuses to invent a score when a partner card is missing. The connected portal still
  reads only the caller's own published card; the partner row and the client-side edit preview are
  demo-only until the owner approves the format setting, the group read projection and the player
  write rule. No migration.
- **Cloudflare R2 storage is reusable for media and documents (issue #187).** The scorecard scan
  client now backs a general service with presigned uploads and downloads, public or signed URL
  selection, deletion, and MIME and size validation. A staff-only presign route scopes keys to the
  caller's club, and the scan path keeps its contract. The owner still has to create the bucket,
  token and CORS rule and set the environment variables. No migration.
- **The print center can print the player pairings while the draw is still a draft.** When no
  published snapshot exists, the Pairings tab builds the club's sheet from the current board, marks
  every page "DRAFT ┬╖ NOT PUBLISHED ┬╖ FOR DESK USE ONLY", and enables the PDF and Excel download.
  The public pages still read only the published snapshot, so players never see a draft. No
  migration.
- **The player roster filters by pairing status (issue #191).** The players list now has All
  players, Paired and Unpaired chips with counts, a shareable `?pairing_status=` parameter, and
  empty states that say which filter is hiding the list. Pairing comes from the active event's
  `teamNo`; a player who is not entered in the event counts as unpaired and the page says so. No
  migration.
- **Member-guest pairs are first-class and can be changed from the desk.** The registration desk,
  the player workspace and the new pair page can assign, replace, move, swap, remove or create a
  pair. A player can be in only one pair per event, and a pair split across two draw groups is a
  blocking issue, so publish stops until it is fixed. The player's own profile shows their pair and
  partner, marked not published until the draw is. Migration `20261108002000` is **applied to the
  live project on 8 November 2026** and verified: 143 pairs and 283 pair members. `answers.teamNo`
  stays as a read-only fallback for one release.

### Fixed
- **A handicap index above the maximum is capped instead of blocking the player (issue #190).** The
  draw uses the maximum for class, tee and playing handicap, keeps the index on file, says which
  number was used, and averages a member-guest pair on the capped indexes. The override dialog now
  allows it with a warning. The matching database change is the migration listed above.
- **A selected player is readable on the draw table (issue #192).** The name was drawn in the pale
  accent tint on an accent cell; it now uses the ink colour with a ring, in light and dark. No
  migration.
- **The desk can mark a day's tee-time choices as confirmed (issue #193).** Setup has a Tee-time
  choices section with one tick per day, and the Register page shows a Confirmed pill instead of
  "Needs organizer confirmation". No migration.
- **The public pairings page names the day and has a way back (issue #194).** Every group bar ends
  with its date, each day chip shows its date, and a Back to main page link leads the header. No
  migration.
- **Manual overrides no longer share an id.** Two changes in a row reused one id and the list warned
  about duplicate keys. No migration.
- **The control room no longer warns about a hydration mismatch.** The divisions donut wrote
  full-precision trigonometric points, and Node and Chrome could differ in the last digit; both now
  round to three decimals. No migration.
- **The browser check follows the current player demo copy.** After the player home was rewritten,
  the language check still waited for the old sentence and for a "no player area" line that no longer
  exists. It now dismisses the player onboarding tour and first-run welcome in the test contexts
  that are not checking the welcome itself, waits for the desktop sample-data line the page actually
  renders, checks `html[lang=en]` after switching back, expects the cross-screen player step to
  ring the published pairings search instead of the old "no pairings" message, and scopes the phone
  sheet's duplicate draw action. Test-only; no product change.
- **Lint ignores local Claude worktrees.** `biome.json` excludes `.claude/**`, so `pnpm lint` from
  the main checkout does not treat a nested worktree's `biome.json` as a second root configuration.
  Development-only; no product behavior change. No migration.
- **The test suite runs from a Windows path that contains a space.** `vitest.config.ts` resolves
  the `@/` alias with `fileURLToPath` instead of `URL.pathname`, which produced a leading-slash,
  percent-encoded path. Development-only; no product behavior change. All 149 files and 1519 tests
  pass. No migration.

## [0.28.0] - 2026-11-08

Headline: the staff phone app, a round for every playing day, a draw that works one day and one AM or PM session at a time, per-day publish and player portal, pairings that read at a glance, and day-synced Excel and PDF export.

### Migrations shipping with 0.28.0
All additive. Reported applied to the live project by the owner on 8 Nov 2026 (not independently checked from this tree): `20261106000000_staff_check_in`, `20261108000100_open_round`, `20261108000200_notification_single_read`, `20261108000300_player_self_profile`, `20261108000500_rounds_per_playing_day`, `20261108000600_public_pairings_by_day`, `20261108000700_portal_starts_by_day`.

### Also in this release
- **Staff phone app** at `/staff` (Today, Schedule, check-in, scan card, score entry, print) with its own account sheet, first-run tour, and a desk role that lands there after sign-in.
- **One top bar** shared by the organizer desk, the staff app and the player app (Help, light or dark theme, account chip); the staff app follows the theme.
- **Pairings** list the tee time first, with day chips, AM and PM sections, name search and Find me, and a compact view; the public pairings print as a notice-board sheet.
- **Player app** desktop home and profile management (name, contact).
- **Draw page** class tabs and a Cards or Table view; **Print center** Excel and PDF export follows the day selector, with an All playing days option.
- Known gaps: the day-by-day start sheets, hole grid and poster from the print stream are not in this release; the afternoon start is still set by position rather than per day.

### Added
- **A scoring round can be opened from the published draw (issue #149).** New migration
  `20261108000100_open_round.sql` adds one function, `open_round`, owner and organizer only. It
  creates a draft round for every playing day, opens the day named, copies the published draw into
  round entries and handicap snapshots in one transaction, refuses a stale revision or a draw that
  moved after publish, and names any setting it cannot resolve instead of guessing. `/scores` gets a
  Round setup panel. **Migration written and merged to `develop`, NOT applied to the live project**
  (the CLI account here gets 403); apply it before the first card on 12 Nov.
- **AM or PM beside every registered day (issue #165).** The registration list and Days editor, the
  player profile, the public programme and entry form, and the print day picker show AM or PM with
  the time. A day with no stored choice shows the default (06:30, 12:30, and 11:30 on the last day)
  marked as a default. No migration.
- **The calendar month fits the screen (issue #173).** The month view fills the desk height with no
  page scroll at common desktop sizes, a busy day scrolls inside its cell with a "+n more" sheet,
  and the grid uses a darker `--grid-line` colour guarded by the contrast test. No migration.
- **The card is found by matching the printed card, not by guessing a rectangle.** The photo is
  matched against one stored reference card with SIFT and a RANSAC homography, and the result is
  validated against the printed table before any cell is cropped. On the 111 raw photos the old
  detector missed 14 and misaligned all 97 that it found; the new one finds 111 with a median
  corner error of 7.8 px (98 within 20 px, 109 within 40 px). A detection that cannot be aligned to
  the table is refused as `card_not_detected` with the reason, so a wrong quadrilateral can no
  longer produce digits from the wrong ink. The scan response now carries `confidence`, `decision`,
  `alignment`, `featureInliers`, `reasons` and `quality`, and `detectedBy` can be
  `template_features`. The reference is stored as keypoints, not as a photo, and is rebuilt with
  `scripts/scan/build_card_template.py`. Raw-photo digit accuracy is still not production ready:
  the model's 4/5/6 drift remains, so the desk review step stays.
- **Waves follow the field, and each player can be put in one.** The tee-times screen used to offer
  exactly three wave times. It now lists every wave the day actually has: the field size gives the
  floor (one group on every hole fills a wave), the draw adds any extra wave it used to keep a
  flight whole, and a wave already written on a player is kept. The batch buttons set the time and
  the wave together, and each row has its own wave field for the exceptions. The wave is stored on
  the day assignment, so it survives a reload; it stays internal, because the public page still
  shows only a confirmed time and hole. The column ships in migration `20261104001100`, which is
  **not applied** yet.
- **The reader states its accuracy.** Settings carries a card reader note with the measured figures
  and what they do not mean, and the scan section on `/scores` shows the same two figures in one
  line. The numbers live in one place, so retraining the model updates both screens.
- **The card reader runs a local ONNX model.** Roboflow cannot export this project to ONNX: a
  classification project answers `HTTP 400 onnx is an invalid format for project type
  classification. Please use one of: folder, clip.` and version 4 lists `exports: ["folder"]`, so
  the trained weights stay on their host. The labelled cells are still exported, so
  `scripts/scan/train_onnx.py` trains a small network on them and writes the ONNX file and its
  class list. On the held-out cells the reader reads 0.866 of the validation split and 0.837 of
  the test split; 4, 5 and 6 are the confusions that show up, which is what the amber check flag
  is for. Model files stay out of Git.
- **The reader's draft arrives with its doubts marked.** Use with card now carries each cell's
  confidence into the card form: holes read weakly or not at all are amber, the small label says
  check, and a summary counts filled, weak and blank holes. Values the reader never produced are not
  flagged, so a hand-typed card is not covered in warnings. The reader-unavailable message now says
  the service is not connected rather than only that a reader is unconfigured.
- **One tee time for a shotgun day.** A shotgun wave starts everyone at once, so `/tee-times` now
  offers the event's wave times (wave A at the first tee, each later wave one wave gap after, for
  example 06:30 and 12:30) as a batch. One press fills the time for every player on the day who has
  none, or overwrites every time while keeping each player's hole and confirmation. The per-row time,
  hole and confirmation fields stay for the exceptions. A time without a start hole is now accepted
  while it is unconfirmed, matching the database's own check, because the draw assigns the holes;
  confirming still needs both.
- **Revoke an approved scorecard** on `/scores` (issue #160). A card that should not count (wrong
  marker, duplicate entry, a score ruled unofficial) is withdrawn with a reason, and the standings
  are rebuilt from the cards and resolutions that remain. The card, its entries and its audit row are
  kept, and a finalized round stays locked. A correction is still a new revision, not a revocation.
  The function ships in migration `20261104001000`, which is **not applied** yet.
- **Scoring activity on `/audit`**: `scoring_audit` rows (approvals, rejections, corrections,
  revocations, resolutions and publications) are now readable beside the general `audit_log`.

### Changed
- **Player fields on the score screen are searchable** (issue #163). An event can carry more than a
  hundred players, where a plain dropdown is unusable. The player and marker fields on a card, and
  the player field when scanning, are now type-to-search lists that match names, NGAP ids and home
  courses, keep the keyboard working (arrows, Enter, Escape) and say how many matches are hidden
  once the list is capped.
- **Settings is one section per tab** (issue #161) instead of a nine-section scroll. The tab lives in
  the URL hash, so `/setup#course` and the existing links from the print screen, the registration
  desk and alerts still open the right section, the back button walks the tabs, and a tab shows a dot
  when that section has unsaved changes.

### Fixed
- **Alerts can be marked as read one at a time (issue #171).** Every stored notification and every
  info item now carries a Mark as read control, and the panel header carries Mark all as read. Live
  blocking and warning issues from the draw keep no read control and say why: they clear when the
  cause is fixed, and the badge must keep counting them whatever anyone has read. Read state is per
  person, so two desk members do not read each other's alerts. The panel now also closes when the
  route changes, including a click on the rail or the mobile menu, and it releases the page scroll
  lock when it closes. New migration `20261108000200_notification_single_read.sql` adds one
  function, `mark_notification_read(notification)`, for a single per-user read row. **Migration
  written, NOT applied to the live project**; it is additive (a new function only).

- **Player names on the Scores screen open the player record (issue #170).** The Cards table (the
  player and the marker), the correction notice, the selected player's handicap summary, both
  Stableford boards and the conflict list link each name to `/players/[id]`. The player and marker
  pickers keep their own click target and carry a separate "Open profile" link, so choosing a
  player never navigates away. The link is only painted for an account that may open a staff
  profile page. No migration.
- **The reader no longer warps a card into portrait.** The orientation step tried all four right
  angles; on an 1800x1000 card a 90 degree turn makes the image portrait, its row scores are noise,
  and it could win, after which every cell box (x up to 1733) fell outside the card and the scan
  failed with a server error instead of returning a readable card. Only 0 and 180 degrees are
  considered now, and a card that is not in the template frame is refused as `card_not_detected`
  instead of cropped anyway.

### Added
- **The scorecard screen has its own camera window.** Take photo now opens an in-app preview instead
  of handing off to the operating system's file picker. Every camera the device reports can be
  chosen from a source list, so a laptop webcam or a USB camera works and a dashcam can be added
  later. A guide shaped like the printed card shows what will be kept, the capture is cropped to
  that guide, and a phone held upright is asked to turn sideways. Upload a photo sits in the same
  window as a button, and a blocked camera never stops the desk from attaching a photo.
- **The control room map zooms under the pointer.** Scroll the wheel over the illustrated course, or
  pinch it on a touch screen, and the map scales between 1├ù and 2.5├ù around the point you are
  looking at. The drag still pans, its travel grows with the zoom so no bare edge can show, and
  Reset view returns to the whole course. The map is an illustration drawn on a canvas, so zooming
  past 2.5├ù would only blur it.

### Fixed
- **The calendar marks today.** The month grid rings the current day in gold, fills its date circle
  and labels it Today, so the desk can see where the month actually is without counting cells. The
  list view also marks an event that is on today. The day is calculated in Manila time, since the
  events are stored as dates rather than instants.
- **A phone can sign out again.** The account chip that holds the sign-out button is hidden below
  768px, and the menu it is replaced by had no account or sign-out at all. The menu now ends with
  the signed-in name, their role and Sign out, or a sign-in link when the session failed.
- **The registration desk no longer runs off the right edge.** A card's single column took the
  width of its widest row, so the two-column page pushed the registrations list past the viewport.
  Cards and the list now use a column that can shrink, and a row wraps its actions instead of
  widening the card.
- **The saved theme and rail width survive a page change.** The pre-paint scripts still keep the
  first load from flashing, and the shell now re-applies the choice to `<html>` after hydration and
  on every route. The theme control and the rail toggle read the applied attribute instead of a
  private copy, so two controls on one page can no longer disagree about the current state.

### Scheduling follow-up (8 November 2026)

#### Added
- **A playing day can carry its own afternoon start.** The new field on `/tee-times` saves
  `tournament_days.pm_start_time`; an empty field means the event's `tournaments.pm_first_tee_time`,
  and only a day with neither uses the old 12:30 (or 11:30 on the last playing day). A one-day
  Saturday event no longer borrows the Sunday time. New migration `20261108000800_day_pm_start.sql`
  adds one nullable column and is **additive and NOT applied**.
- **`save_draw` refuses an unnamed whole-event save** once an event has more than one round, so a
  stale caller cannot delete every day's board. New migration
  `20261108000900_save_draw_requires_day.sql` replaces only the existing function body (same
  signature and ACL); **additive and NOT applied**.
- **The unplaced-player alert counts each playing day.** A player drawn on day 1 no longer satisfies
  the check for day 3. New migration `20261108001000_notifications_per_day.sql` replaces only the
  existing function body (same signature and ACL); **additive and NOT applied**.

#### Changed
- **The draw and the Tee times screen read stored session times.** The day's morning start, its own
  afternoon start and the event's afternoon start are read in that order, and a time that came from
  a fallback is marked as a default on screen. A sparse day list (days 1, 2, 4) is keyed by day
  number, not by position.
- **"Take the draw's times" only reads the board on screen.** A board loaded for another playing
  day gives nothing and says so, a player is never given the first group from another day, and only
  the one-letter batch is written to `registration_days.wave` instead of a label such as `D1-AM-A`.
  The Session column takes the desk's recorded session first, then the draw label, then the time.
- **The Tee times screen warns when the field needs a third start.** It names every start time and
  its batch letter for the day, with no fixed two-start cap.
- **The selected playing day survives a reload and an event switch.** It is kept in this browser,
  and switching to an event that plays the same day keeps it; otherwise that event's first playing
  day opens. No schema change.

#### Fixed
- **The draw can no longer hang on an impossible field.** A zero (or non-integer) hole count, a
  group size of zero or less, and a fully occupied start with no free slot now raise a clear error
  instead of looping. `addMinutes` refuses `24:00`, `06:60`, `6:3` and a non-whole minute count
  instead of silently repairing them. Filling a start as it goes no longer reports a class as
  "across starts" when it merely begins in the next empty one.

## [0.27.4] - 2026-11-04

Desk completeness and public correctness, after the four audits.

### Added
- **Bulk entry confirmation** on `/register`: "Confirm N shown" with a count-aware confirmation,
  backed by `confirm_registrations` (migration `20261104000600`, applied). It skips entries with a
  blocking reason, so a batch cannot produce a broken draw.
- **Link an account from the desk**: the player page sets the portal account with
  `link_player_account` (migration `20261104000300`, applied), so "ask the desk to link your entry"
  is now something staff can do.
- **Player delete guard** (migration `20261104000500`, applied): a non-owner delete that would take
  registrations or scoring rows with it is refused with the counts.

### Changed
- **The public programme shows confirmed players only** (migration `20261104000400`, applied). Both
  the player list and the day list exclude `needs_review`.
- **Tee-time "Confirmed" saves the moment it is ticked**, with a revert and an inline error.
- **Payment status is editable** on the registration row, and the control room counts
  `not_recorded` as unpaid.
- **Add player, add caddie and new event keep their data** when a write fails, and offer a retry.
- **"Retry" is now "Reload from database"**, so it no longer looks like it repeats a save.
- **The control room import tile reports the real count.**

## [0.27.3] - 2026-11-04

Production-grade pass before the club staff adopt the desk.

### Added
- **`create_registration`**: one transaction that writes the entry, its playing days and the
  registration-player link, so the desk cannot report a saved entry that the database refused.
  Migration `20261104000000`, applied 4 Nov 2026.
- **Live health check**: `scripts/health-check.mjs` plus a scheduled GitHub workflow, and the
  runbook's backup, rollback and event-week sections.
- **Branded error and not-found pages**, so a wrong link no longer lands on a bare framework error.

### Changed
- **The desk saves what it says it saved.** Re-freeze, remove-entry, publish, unpublish and the
  registration review now wait for the database; failures stay on screen with an error instead of a
  false "Saved" or "Published". `/register` gains a Refresh control and reloads once when the pending
  count rises.
- **Account linking no longer uses a name.** A player links with NGAP number + birthdate, or the
  email the club holds. The old name-based claim is dropped, and the import-player helper is no
  longer executable by a signed-in client. Migration `20261104000100`, applied 4 Nov 2026.
- **`/my` finds the player's group by player id**, falling back to the name only for snapshots that
  predate ids. Migration `20261104000200`, applied 4 Nov 2026.
- **Publication times render in Manila time**, and one inconsistent snapshot row no longer blanks
  the whole pairings page.
- **The legal pages are publishable**: draft banner, internal notes and placeholders removed; the
  account-linking paragraph matches the new rule.

## [0.27.2] - 2026-11-04

The logo lockup and the landing page after entries close.

### Added
- **The landing page keeps showing an event after its entries close.** `public_events()` lists the
  events the club has announced, including ones whose entries have closed, and says whether the entry
  form still applies. The carousel shows "Entries closed" and a pairings link instead of an entry
  button, and the hero drops "Open for entry now". An event stays listed until a week after its last
  playing day. Migration `20261103000000_public_events_entries_closed.sql` is **not applied to the
  live project yet**; until it is, the page falls back to `public_open_events()` and behaves as before.
  No data change.

### Changed
- **The app logo carries the symbol beside the wordmark.** `TeeLineLogo` draws the traced
  course-and-flag symbol to the left of **TeeLine GOLF** in the headers and auth screens, sized to the
  cap height. The public home header gets a wider slot on desktop so the wordmark keeps its size.

## [0.27.1] - 2026-11-02

The club's traced logo becomes the app logo.

### Added
- **The club's logo, traced into vectors.** `public/brand/teeline-*` now holds the stacked lockup
  (primary, reverse, mono), the horizontal version, the symbol, two app icons and the TL monogram,
  traced from `public/photos/TeeLine Golf Brand Identity Board.png` so the letterforms and curves are
  the board's rather than a font approximation. Transparent PNG renders, a sheet and a zip are in
  `docs/brand`. No font is needed to open any file. No migration.

### Changed
- **The club's logo is now the app logo.** The header and auth screens render the traced wordmark
  through `TeeLineLogo`, the app icons are rendered from the traced symbol, the social image is
  rebuilt from the traced reverse wordmark, and the service worker caches the new files. The old
  side-by-side lockup files are removed. No migration.

## [0.27.0] - 2026-11-02

Player mobile/PWA pass, public programme, player scorecard and scorecard corrections.

### Added
- **Player install prompt and mobile shell**: the player pages now offer a dismissible Add to Home
  Screen prompt (the platform prompt on Chromium, Share steps on iOS), the manifest opens at `/my`
  with player shortcuts, and the player bar appears on the public home, pairings, leaderboard, entry
  and FAQ. The leaderboard gets a phone card list instead of a six-column table. No migration.
- **The public programme on `/pairings`**: the page now shows the confirmed tee times for each
  playing day (Day 1, Day 2, ΓÇª), a public player list (name, home club, frozen index, category and
  flight) and the organizers' rules of play, before the published pairings. A tee time is withheld
  until the desk ticks it confirmed, so a partly entered schedule cannot read as a confirmed start.
  The rules are written in **Settings ΓåÆ Rules of play** and stored on `tournaments.rules_of_play`.
  The anonymous read is `public_programme()`, which returns null unless the event is published; the
  pairings themselves still come from the frozen published snapshot. Migration
  `20261041000000_public_programme_rules.sql` is **applied to the live project on 26 Oct 2026**.
  The page keeps its pairings-only view until an event is published, because `public_programme()`
  returns null unless the event is published.
- **The player's full scorecard on `/my`**: once a daily round is published, the signed-in player
  sees their own frozen card: hole, par, stroke index, gross score, handicap strokes, net score,
  gross and net Stableford points, with front-nine, back-nine and total subtotals. The card comes
  from the private publication snapshot, so it never reads the live board; the public leaderboard
  keeps its summary-only payload. Migration `20261042000000_player_scorecard_snapshot.sql` is
  **applied to the live project on 25 Oct 2026**. The live `build_round_snapshot` returned the
  existing 18-hole result with a `cards` array. No round has been published since the migration, so
  the screen shows its short note until the organizer publishes one; old publications also stay
  summary-only.

- **Scorecard corrections (issue #113).** A submitted or approved card has an **Edit** action for
  an owner or organizer. Saving writes a new revision, keeps the old revision in the record, and
  puts the new revision back in the approval queue. The correction reason is required and is
  written to `scoring_audit` by the new `record_scorecard_correction` function. The latest revision
  is the only one that can be edited. Migration
  `20261043000000_scorecard_correction.sql` is **applied to the live project on 26 Oct 2026**.

- **Mark ready override for an incomplete profile (issue #114).** A `needs_review` entry gets a
  **Mark ready** action for the owner or organizer. The dialog requires the handicap index and the
  birthdate, then records the category, tee, flight and playing handicap by hand, with a reason.
  The entry is routed into the draw with those facts, while the missing profile details stay visible
  as pending notes and the row shows an **Overridden** badge. No migration.

- **One course card, editable from Settings and Course & holes.** The same 18-hole editor now shows
  the par and stroke index for every hole, the card's total par, and a warning when a tee's stored
  par disagrees with the card. It is one component in both places, so the two screens cannot drift.
  The card belongs to the course: a saved change applies to every event on it, and changing a number
  withdraws the scorecard confirmation. A partial or invalid card is not saved over the stored one.
  No migration.

- **The handicap is visible on `Scores`**: the **Enter a card** panel shows the round's handicap
  snapshot - NGAP index, course handicap and playing handicap, with the index source and effective
  date, the tee rating/slope/par, the allowance and the arithmetic. The **Cards** table shows the
  index and playing handicap on each card, and **Net Stableford** has a PH column. The registration's
  frozen index sits beside the snapshot, with a warning when the two differ or the snapshot was
  calculated on another tee. It is display-only: corrections belong on the player record, so the
  frozen index and its audit trail are not changed from a scorecard. No migration.

### Changed
- **Player mobile quality pass**: fixed the landing navigation running together, added
  `viewport-fit=cover` and a translucent iOS status bar, added `<main>` landmarks and per-page
  titles, raised buttons and inputs to 44px (16px inputs on mobile), fixed the active tab contrast,
  versioned the service worker by build so stale pages expire, and removed autofocus from the auth
  fields. No migration.
- **Player names are shown in capitals (issue #115).** Desk lists, the draw, scores, registration,
  print, public pairings, the public leaderboard, the programme and the player portal all use the
  capitalised display name. The database keeps the spelling that was entered: a new `fullName` field
  carries the raw value back on insert or update, and the edit forms still show the original casing.
  No migration.

### Fixed
- **The control room fits a desktop viewport (issue #111).** At 1280px and wider the course map is
  exactly one viewport tall, the page does not scroll, and only the right-hand rail scrolls inside
  the map. The footer no longer adds a scrollbar. Tablet and phone keep the existing scrolling
  layout. The left rail now starts at the same height as every other desk page.
- **No hole card opens by itself on the control room (issue #111).** The first hole that needed work
  used to open over the map as soon as a draw existed. A hole now opens only after a click.
- **Draw group cards wrap instead of clipping (issue #105).** The Lock and Move controls and the
  card header wrap to a new line when the card is narrow, and the groups use one column on a phone.
  No card content is cut off at 1346px or at 390px. No migration.
## [0.26.1] - 2026-10-25

### Changed
- **Player sign-up** now links the club record by the account's display name automatically, so a
  player lands on their entry instead of a second identity form. The claim card is a fallback for an
  ambiguous or missing name and is pre-filled with the account name. Supabase email confirmation
  still controls whether a new account gets a session immediately. No migration.


## [0.26.0] - 2026-10-25

Event branding, calendar and queued email, plus the optional scorecard reader service.

### Added
- **Event host and logo** on a tournament: an optional host or sponsor name, and an optional logo
  stored in a new **private** `event-logos` bucket (2 MiB, PNG/JPEG/WebP). Club members can read a
  logo; owner and organizer can upload, replace or remove one. The desk signs a staff URL for screens
  and printing. It is not a public asset.
- **`/calendar`** in the desk shell, with month and list views. The month is a Sunday-first six-week
  grid built in UTC. Events can be created or edited from the calendar, including by clicking a day.
- **Conflict rules.** The same course, playing date and tee time on two events is refused in the
  editor, and the migration adds a database trigger for the same rule. Two events on the same course
  and day at different times are allowed and shown as a warning. A day with no start time is not
  treated as a slot. Changing an event's course is checked against its existing days too.
- **Calendar export.** `/calendar` downloads every event as one `.ics` file. Non-contiguous playing
  days become separate calendar events; an event being edited also offers an "Add to Google Calendar"
  link for its first date range.
- **Branded scorecards.** Printed scorecards carry the event logo and host name in the header. The
  print center passes the signed logo URL and prints the start format and first tee time in the
  scorecard subtitle.
- **Queued email reminders.** A new `email_outbox` holds one draft per recipient for confirmations,
  reminders or custom mail. The calendar queues drafts for registered players who have an email
  address, and shows queued, sent and failed counts. Re-queueing the same kind for the same
  registration does not duplicate a draft. Failed drafts can be moved back to queued.
- **Optional Resend delivery.** `POST /api/email/send` claims queued drafts atomically, sends up to 50
  for one event, and marks each one sent or failed after the provider answers. It needs
  **`RESEND_API_KEY` and `EMAIL_FROM`**; without them the route reports that delivery is not configured
  and the drafts stay queued. Both are listed in `.env.example`.
- **Local scorecard reader service** (`scripts/scan/`): a FastAPI `POST /scan` service that rectifies
  the card, crops the score cells and classifies them. It falls back to the printed table when the card
  edge is hidden, keeps uncertain cells null, and never approves a card. A bootstrap Roboflow model is
  connected through the hosted adapter; a local ONNX path is scaffolded. Render deployment files and
  the hosting guide are in `docs/SCORECARD_SCAN_HOSTING.md`. The service is optional: the app keeps the
  photo + manual path until `SCAN_INFERENCE_URL` is set. No migration.

### Changed
- `/tournaments` shows the event logo and host when they are set.
- The print center gives scorecards their own subtitle (dates, start format, first tee time) instead
  of reusing the start sheet's subtitle.
- A tournament now carries optional `hostName`, `logoPath` and a signed `logoUrl`. The calendar
  preserves non-contiguous playing days unless the date range is explicitly edited.
- Event branding edits use the guarded setup write, and logo completion merges only the logo fields.

### Database
- `20261040000000_event_calendar_branding.sql`: **applied to the live project on 24 Oct 2026.** Adds `tournaments.host_name`
  and `tournaments.logo_path`, the private `event-logos` bucket and its policies, the
  `tournament_days_booking_guard` and course-move triggers, a `tournaments` audit trigger and the
  `email_outbox` table with RLS. It relies on `is_club_member`, `has_club_role`, `audit_row_change`
  and `stamp_updated_at` from earlier migrations.
- No other migration ships with this work. The previous migration, `20261039000000`, is recorded as
  applied on 22 Oct 2026.

## [0.25.0] - 2026-10-24

### Added
- **Scorecard photo scan**: the Scores screen can attach a photo of a paper card, store it privately in
  Cloudflare R2, and use an optional card-reader service to propose scores with per-hole confidence.
  The desk reviews every value before submitting; no card is auto-approved. With no reader configured,
  the photo stays attached and scores are entered by hand. See `docs/SCORECARD_SCAN.md`. No migration.

## [0.24.0] - 2026-10-22

Caddie profiles, consented public player photos, admin player editing and an audit reader.

**Migration:** `20261039000000_caddies_public_photos.sql`. **Applied to the live project on 22 Oct 2026**
and recorded in `supabase_migrations.schema_migrations` as `20261039000000 / caddies_public_photos`. The
migration is additive: two player columns, the public photo bucket, the caddie tables, the guarded
membership/caddie functions and the public projections.

### Added
- **Caddie profiles**: `/caddies` lists, adds, edits and retires club caddies. A caddie is a person,
  not a login account.
- **Caddie assignment per player-day** on `/tee-times`. Assignments are anchored to
  `registration_days`, not groups, so a draw re-run cannot destroy them. One active caddie per player
  day and one active player per caddie per tournament day are enforced in the database.
- **Separate public-display photo consent**: `photo_public_consent_at` and a public
  `player-photos-public` bucket. Internal consent still governs check-in, profiles and posters. Only a
  separately consented copy reaches public pages; withdrawal removes the public copy. Existing
  internal consent is not promoted automatically.
- **Photos on the start sheet and public pairings**, and a new public `/leaderboard` page for published
  gross and net results. The public projections return only the frozen name, the published player id
  and a public-bucket path that the database has already gated on consent. Published snapshots created
  before this release have no player id, so they stay names-only until the organizer publishes again.
- **Admin player editing**: owner/organizer can correct identity, contact, NGAP/WHS ids and club
  membership from the player profile. Player delete is owner/organizer only and asks for confirmation.
- **Audit reader** at `/audit` for owner/organizer. Caddie profiles and assignments now have audit
  triggers alongside players, memberships and the existing registration/import records.
- **Photo persistence fix**: the live adapter now uploads the photo and writes `photo_path` and the
  consent timestamps. Before this, a photo chosen on the desk was session-only and vanished on reload.

### Changed
- `players.update` no longer touches photo columns; photo changes go through the guarded
  `setPhoto`, `removePhoto` and `setPhotoPublicConsent` methods.
- `build_round_snapshot` includes `playerId` in gross and net rows so the leaderboard can fetch a
  current public photo without exposing contact or handicap data.
- Project rules, the spec, the plan and the privacy policy now describe the two-consent model.

### Database
- `20261039000000_caddies_public_photos.sql` (applied and recorded 22 Oct 2026).

## [0.23.1] - 2026-10-22

### Fixed
- **Registration workbook day columns**: workbooks that mark each playing day in its own column
  (`DAY 1` ΓÇª `DAY N`, or an export such as `day_1` ΓÇª `day_4`) are now read correctly. A TRUE, 1 or YES
  cell selects that day; blank cells are not treated as FALSE. The event's playing-day rule is applied
  exactly as it is for a single `GAME DATES` cell, and a row that does not meet it is rejected and
  recorded with its reason instead of being guessed. No migration.
- **Verified against the real 24th Bamboo Tee workbook**: the preview read 144 rows, the commit wrote
  100 registrations and read back 200 day selections, and 44 rows with blank day assignments were
  recorded as rejected for the desk to complete.

## [0.23.0] - 2026-10-21

The scorecard workflow now writes through the guarded database functions.

### Added
- **Connected scoring repository** (`src/lib/data/supabase/scoring.ts`): reads the persisted round,
  cards, resolutions and snapshots, derives the view with the same pure engine, and writes through
  the guarded RPCs. `/scores` now uses `desk.scoring`, which is live when Supabase is configured and
  in-memory in the demo.
- **Proposed scoring defaults** (`src/lib/scoring/defaults.ts`): two independent cards, single-card
  provisional display, a proposed back-9 tie-break that stays **unconfirmed**, organizer finalization
  authority, verified-holes provisional publication, a reciprocal scorer cycle, 100% allowance, WHS
  rounding, independent days, 0.85 OCR confidence and a 1ΓÇô20 stroke range. They are starting values
  stored per round, not hard-coded rules; finalization still blocks until the tie-break is confirmed.
- **Generated database types** in `src/lib/supabase/generated-types.ts`, used by the scoring adapter.
  The appΓÇÖs existing hand-written types remain in place until the wider type migration is scheduled.

## [0.22.0] - 2026-10-21

Production integrity: imports that persist, the registration workbook, structured playing days, tee
times, and a clearer sign-in. The scoring engine shipped in 0.21.0.

### Added
- **Registration workbook import** (`/import`): CSV and XLSX, worksheet selection, deterministic
  column mapping, an optional schema-validated AI proposal that sees only headers and value shapes,
  a per-row preview, human approval, a single-transaction commit and an independent read-back. Member
  and guest rows become separate players; a guest does not inherit the member's birthdate, contact,
  payment or shirt.
- **Canonical player, membership and event-day model**: club-scoped `player_memberships`,
  `tournament_days`, `registration_days`, explicit registration facts, import batches and per-row
  outcomes, and an append-only audit log. Birthdate and gender are nullable so an incomplete guest
  profile is saved as Needs review instead of invented.
- **Structured public day selection**: the entry form shows each playing day's date and start time,
  sends a `days` array, and the server revalidates it against the event's required and maximum rule.
  The 24th Bamboo Tee is set to exactly two days.
- **Tee times screen** (`/tee-times`): one tab per playing day, the players who selected it, and a
  time, start hole and confirmation saved through `assign_registration_day_tee`. Day selection stays
  a separate write.
- **Sign-in diagnosis**: provider errors now distinguish an unconfirmed email from a wrong password,
  with a resend-confirmation flow and same-browser reset guidance.
- **NGAP WHS FAQ reference** (`docs/ngap/wsh-faq.md`), reproduced from the 2024 NGAP FAQ with its two
  source gaps recorded.

### Fixed
- **The handicap import reported success before any write and could not create players.** It now
  awaits a guarded transaction, refuses rows without a matching player, records each row's outcome,
  and reloads the desk from the database before showing the result. The two production batches that
  claimed 17 and 42 records are left as evidence, not treated as state.
- **Registration day and tee-time writes were not structured or checked.** They now go through
  `set_registration_days` and `assign_registration_day_tee`, with duplicate, tournament, hole-range and
  day-start validation.

### Changed
- **`/pairings` has a desktop layout.** `.public` caps every public page at 56rem, which is right for a
  phone but left the pairings page as a narrow column in the middle of a wide screen. The page now
  takes 80rem from 1024px up, with a taller header band and a larger event name, and the empty state
  is a centred dashed panel rather than a bar of text. Nothing below 1024px changes, and the class is
  scoped to the pairings container so `/my` keeps its phone-first width.

### Database
- **Applied 21 Oct 2026** to the live project: `20261037000000_player_registration_model.sql` and
  `20261038000000_public_day_selection.sql`, recorded in `supabase_migrations`.
- `20261035000000_scoring_schema.sql` and `20261036000000_scoring_workflow.sql` were applied on
  21 Oct 2026 with the scoring work (0.21.0).
- The registration migration was renumbered from `20261035000000` to `20261037000000` because the
  scoring pair already owns those two versions. Existing players, registrations, payments and
  schedules were preserved: one player and zero registrations before and after.

### Notes
- **0.20.0 and 0.21.0 were develop-only version numbers.** They were never tagged or promoted to
  `main`. `v0.22.0` is the next release after the production tag `v0.19.0`.
- The public form on production `main` is still the old form until this release is promoted. It can
  satisfy the active two-day rule only by choosing two day preferences; the new explicit picker is in
  this release.
- The draw remains a single-day board. The Tee times screen assigns per-day times; it does not generate
  a multi-day draw.
- The connected `/tee-times` click-through was not run with a staff account. The RPC, loader, build,
  unit tests and demo browser check are green.

## [0.21.0] - 2026-10-21

The scoring engine, its database, and a sample scorecard workflow.

### Added
- **Deterministic scoring engine** (`src/lib/scoring`): gross and net Stableford, the WHS Course and
  Playing Handicap pipeline, stroke allocation, card validation for webcam, upload and manual entry,
  multi-card reconciliation with desk resolutions, provisional boards and the finalization gate.
  Ninety-one unit tests. The sample workflow reads it; nothing writes to the database yet.
- **Sample scorecard workflow**: `/scores` with manual entry, card approval and rejection, conflict
  resolution, gross and net boards, provisional publication and the finalization gate. It runs on an
  in-memory repository (`src/lib/data/scoring.ts`) and is explicitly labelled as a sample.
- **Scoring schema and workflow**: 15 tables for daily rounds, per-day entries, scorer rotation,
  handicap snapshots, cards, images, extraction attempts, entries, append-only resolutions and
  canonical scores, results, immutable publications and a scoring audit; plus guarded functions for
  submission, approval, rejection, resolution, publication and finalization.
- **`public_round_results()`**, the anonymous read of the latest published results snapshot.

### Database
- **Applied 21 Oct 2026** to the live project: `20261035000000_scoring_schema.sql` and
  `20261036000000_scoring_workflow.sql`. `groups` gained `round_id`; it had zero rows, so the
  backfill changed nothing. `20261034000000_course_maps.sql` was already applied on 20 Oct.
- The live schema is ahead of `develop` until this branch merges.

### Notes
- **The main workflow path was verified on 21 Oct 2026.** A temporary `DO` block in the SQL editor
  created a disposable event and called the real RPCs: 18 verified holes, 2 approved cards, 1 desk
  resolution, 2 publications, 3 final results, 25 audit rows, and a final public snapshot with 3
  gross rows. It raised at the end, so every test row rolled back.
- Not yet covered: concurrent approvals, the image-hash idempotency path, an anonymous read of the
  published function, a 95% allowance against the engine, and the negative finalization gates.
- The `/scores` screen is a sample. It does not write to the database, and the Supabase scoring
  adapter is the next step. No OCR, connected publication or official results exist. The tie-break
  procedure is not implemented; finalization only checks that a confirmed policy exists.

## [0.20.0] - 2026-10-20

A real footer, and the legal pages the site was missing.

### Added
- **Photographic capability cards.** Each of the three cards now leads with a real photograph,
  treated down to a duotone in the club's green and scrimmed where the text sits, so it reads as
  atmosphere rather than stock imagery. The image scales on hover; nothing else moves. Sourced from
  Pexels under its free licence, no faces identifiable, no watermarks, and the sources are recorded in
  `docs/photo-credits.md`. The landscape shot of the fairway at dawn is committed alongside them for
  later use.
- **`/privacy` and `/terms`**, written from the data model rather than invented: what is collected,
  what the public pairings page is allowed to show, that photographs need recorded consent, and the
  rights under RA 10173. Both are marked **draft** at the top, because the club has not reviewed them,
  and the two answers only the club can give ΓÇö the retention period and the privacy contact ΓÇö are left
  as visible placeholders rather than guessed.
- **A four-column footer** with the club, product and legal links, a copyright bar carrying the
  version, and a photography credit. The old footer was a logo, one line and a sign-in link, which is
  why the page looked like it stopped rather than ended.

### Notes
- The legal copy lives as markdown and is generated into `src/content/legal` by
  `scripts/gen-legal.mjs`, so the club's adviser can correct it without touching JSX.

## [0.19.0] - 2026-10-20

Real scroll motion, and the content below the hero treated as a designed page rather than a leaflet.

### Added
- **Lenis and GSAP ScrollTrigger**, loaded after the page is interactive. Lenis gives the page its
  weight; ScrollTrigger runs the reveals. Both are imported inside an effect, so neither is in the
  first paint and the hero never waits on a bundle. The page also works without them: reveals animate
  *from* an offset, so with no script, and with `prefers-reduced-motion: reduce`, every section is
  simply already there.
- `data-motion` hooks: `reveal` for a section that arrives once, `group` and `item` for a staggered
  set, and `parallax` for decorative layers.

### Changed
- **The sections below the hero now have a rhythm.** A consistent vertical beat, a card treatment for
  the three capabilities with a lift on hover, the workflow as a timeline with numbered discs and
  rules, and the pairings callout as a dark band rather than a footnote.

## [0.18.2] - 2026-10-20

Two layout bugs that the first real screenshot exposed. Neither was visible to the type checker, the
unit suite, the build or the browser harness, because all of them check behaviour rather than
composition.

### Fixed
- **The stat strip ran off the left edge.** It is a sibling of `.hero-content`, so it inherited none of
  that block's width, margin or padding: it went full width and the Entries tile was cut off, while the
  headline above it was indented. It now takes the same box, so the two columns line up.
- **The carousel heading was ivory on ivory.** `.strip-head h2` was `#f7f5ee`, which was right when the
  strip sat over the dark hero. Once the strip moved onto the page, the heading became invisible. It now
  uses `--ink`, which flips with the theme.

## [0.18.1] - 2026-10-20

A performance fix for the largest paint on the public landing page.

### Fixed
- **The hero headline was invisible during its own entrance, which delays LCP rather than decorating
  it.** Chrome does not count an element painted at `opacity: 0` as an LCP candidate. The hero already
  carried an older `hero-arrive` animation starting from zero, and the 0.18.0 motion pass added a
  second one on the `h1`, so removing the hero photograph did not help: the largest paint was still
  waiting on an animation. The headline and the copy are now at full opacity in the first frame and
  do not animate at all. The eyebrow, actions and stat strip keep their stagger as movement only, via
  `rise-in-transform`, which never touches opacity.

## [0.18.0] - 2026-10-20

The landing page moves from a flat sports layout to a live one: gradients, motion and inline SVG in
place of the illustrated background.

### Changed
- **The hero is painted, not photographed.** The illustrated course image is gone. The field is
  layered radial and linear gradients with two slow drifting glows, inline SVG contours, yardage arcs
  and a flag, and a masked hairline grid. Nothing is downloaded, and all of it is vector.
- **Motion, in CSS only.** The glows drift over 22 and 26 seconds, the contour layer settles in, and
  the eyebrow, headline, copy, actions and stat strip rise in on a 70ms stagger. Every animation
  touches only `transform` or `opacity`, so the compositor runs it without layout or paint work. The
  page stays server rendered and the motion costs no hydration.
- **The stat strip lost its rules.** Four cells separated by a 1px seam read as a table, so they are
  now soft gradient tiles with an inner highlight. The schedule band gets a gradient field instead of
  a flat slab.
- **The event strip is a real carousel.** It always shows the open event and an explicit "no upcoming
  events yet" card, and advances on its own every 6.5 seconds. Pausing on hover or focus, the arrow
  keys and `prefers-reduced-motion` all still work.
- **The strip no longer overlaps the hero.** It was pulled up 44px over the hero's foot, which put
  its heading across the new stat strip.

### Added
- `carouselSlides` in `src/lib/public/slides.ts`, with tests for zero, one, two and three open
  events, including that no empty card is invented when there are real ones.

## [0.17.0] - 2026-10-20

The AVP demo-video workstream, merged from `avp/demo-0.9`, which was the last local branch holding
unmerged work.

### Added
- **The AVP demo-video toolchain**: a fixture generator that produces a draw and a published snapshot,
  the step script that drives the recording, the capture and phone-scene tools, and the small public
  form hook the demo needs. It records the product being used end to end rather than describing it.
- Development dependencies for the video toolchain. They are build-time only; nothing is added to the
  application bundle.

### Notes
- `.gitignore` carries both the Vercel link state and the demo-video output folders. That was the only
  conflict in the merge, and both sides were kept, so neither was lost.

## [0.16.0] - 2026-10-20

The benchmark pass on the public landing page, and the research behind it.

### Added
- **`docs/public-landing-benchmark.md`**: sixteen sports sites compared on display type, hero
  treatment, event display and athlete highlights, from the NBA and Formula 1 to the PGA Tour, LIV
  and an amateur association. Its conclusion is that display type is sans almost everywhere in sport,
  that a sports hero is an event frame rather than destination photography, and that events are shown
  as data rather than as mood copy. The only serif displays in the sample belong to the
  institution-first golf bodies.
- **A four-cell stat strip in the hero**: entries, cut-off, days and first tee, set in tabular
  numerals at 30px. This is the benchmark's first move, "put a number where the slogan would go". Every
  value is the event's own, and the strip is absent when no event is open.

### Changed
- The hero is 680px rather than 720 to 900: a frame for the event, not a landscape to scroll past.
- Public buttons square off to 4px against flat colour bands, and the small labels carry the weight.
  The signed-in app keeps its own radii and its serif.
- **Removed three pieces of brochure furniture**: the glass note card, the artwork caption and the
  "scroll to explore" cue. All three are travel-page conventions, and none of them told a visitor
  anything about the event.

## [0.15.0] - 2026-10-20

The public landing page becomes a sports page, two migrations that were written but unapplied are now
live, and two desk display bugs are fixed.

### Changed
- **The public landing page now reads as sport rather than as travel.** The display face moves off
  Cormorant Garamond, a serif, onto Bebas Neue with the bundled sans for labels: uppercase, tight,
  large, and numerals set tabular so they read like a scoreboard. The gold italic flourish in the hero
  is gone, because a flourish is what made it look like a brochure. Everything is scoped to
  `.teeline-site`, so the desk, the player area and print keep the calm serif they were designed with.

### Added
- **A schedule strip on the landing page.** The featured event's days as a fixtures band, one cell per
  day with the weekday, date and month. Every value comes from the event row; nothing is inferred, and
  the weekday is formatted on the server in Manila time so the markup cannot shift across midnight or
  between browsers.

### Fixed
- **The registration desk can read the event instructions again** (gap 20). The "Event instructions"
  panel printed its heading and nothing under it, while the same text is shown to players on the entry
  form, so the desk was asked to check instructions it could not see. It now renders, keeps the
  organizer's line breaks, and says where to add them when none are set. The entry form keeps those
  breaks too: since 0.14.0 the Settings field is a real multi-line box, and a four-step list was being
  collapsed into one sentence. A field holding only spaces counts as empty rather than rendering a
  blank box.

- **A signed-in account with no club now gets the truth instead of a dead end** (gap 18). `getDeskMember`
  threw a plain error with a message, the store folded it into the generic failure state, and the empty
  state said "The tournament desk did not load" next to a Retry button that could never help. The
  membership problem is now a typed reason kept apart from a failed read, and the screen says the
  account is not in a club, what that means, and who can fix it. A test pins that none of the three
  access problems offers a retry.

### Database
- `20261033000000_public_open_events.sql` and `20261034000000_course_maps.sql` were applied to the live
  project on 20 Oct 2026, and `supabase migration list --linked` shows local and remote in step at
  eighteen migrations. `public_open_events()` answers with the anon key of a visitor and returns the
  24th Bamboo Tee, so the landing page strip now has real data behind it. `course_maps` reads for the
  service role and is refused to anon, which is the intended shape.

## [0.14.0] - 2026-10-20

Three issues the owner reported from using the deployed build, worked at the same time and released
together. No migration.

### Added
- **"Show me" now takes you to the control it names** (#59). Each help step knows the route its control
  lives on. When the control is on another screen the panel closes, navigates, and rings the control
  once the destination has rendered and its box has stopped moving. A request is claimed once, so two
  shells mounted during a layout change cannot draw two rings, and an unclaimed one expires after 15
  seconds. Hidden duplicate anchors are skipped, which matters for the desktop table against the
  mobile cards. If the control is genuinely absent the panel reopens and says so rather than doing
  nothing. All seven desk guides and both player guides were audited; two causes of silent clicks were
  found and fixed: steps had no route at all, and some anchors existed in only one state.
- **A textarea shows all of its text, and resizes from either edge** (#58). A shared
  `ResizableTextarea` measures its content, so nothing sits behind a scrollbar, and both the top and
  bottom edge are full-width drag rails rather than the small browser corner grip. A drag can never
  make the field shorter than its text. Both rails are focusable separators with arrow keys, Page
  keys, Home to fit and End to open fully, because a resize that only works with a mouse is a bug for
  everyone else. It re-measures when the column narrows and when a bundled font arrives late, which is
  how a last line usually gets clipped.
- **Two bottom bars and an installable, offline-capable PWA** (#60). The desk bar holds Today, Draw,
  Register (raised centre), Players and More; the player bar holds My golf, Pairings and Club home. The
  sidebar stays the primary navigation where there is room, and the drawer stays on phones because the
  desk has eleven screens and the bar holds four. The app installs to a home screen with bundled
  icons, and a service worker keeps the shell and the pages actually opened.
- **The offline copy is labelled and bounded** (#60). Every restored screen says it is a saved copy
  and names the time it was saved, and nothing the app would otherwise call live, published or final
  is presented that way from a cache. Signing out clears the snapshots, so a shared desk phone keeps
  no roster after the person holding it walks away. Photos are never cached. Offline writes are
  refused with a sentence that says nothing was queued, rather than replayed later.
- `docs/mobile-benchmark.md`, a comparison of twelve golf and club apps, which decided the bar
  contents. It found that Golf Genius, the biggest platform in this market, has no bottom bar at all
  on its event app, and that none of the twelve documents offline tournament data.

### Changed
- **The player portal has one entry view.** The live page and the saved copy now render the same
  component, so the offline screen cannot show a field the live one hides. The offline page passes an
  English translator, because a static page served with no server cannot read the language cookie.
- A saved desk copy is restored only when the browser reports itself offline. A refusal from the
  server, such as an account with no club membership, is a real answer and is shown as one rather
  than covered with an older copy.

### Known
- The bottom bars were checked with headless Chrome at 390├ù844 and 1280├ù900 but are not yet covered by
  `pnpm verify:ui`, which stands at 78 checks. Their item lists have unit tests.
- The offline player view reads in English only, as the note above describes.

## [0.13.1] - 2026-10-19

The desk loads for a signed-in owner. Documentation and a client fix, no migration.

### Fixed
- **The desk did not load on the first render after signing in** (gap 16). `DeskProvider` sits in the
  root layout, so it wraps the sign-in page: its one read ran before the session cookie existed, found
  nothing, and gave up. Signing in is a server action, so the redirect that followed was a client-side
  navigation, the root layout did not remount, and the effect never ran again. The desk told a
  signed-in owner to sign in, and a browser reload appeared to fix it because that remounts
  everything. The load now re-runs when the route changes, and only when the previous attempt found no
  session. Verified against the live project: error, then loading, then ready in four seconds.

### Added
- The retry and the `onAuthStateChange` subscription are kept: they cover a session arriving after the
  first render, from another tab, which the route-change fix does not.

### Database
- No migration ships with 0.13.1. `20261033000000_public_open_events.sql` remains **written, not
  applied** (gap 17).

## [0.13.0] - 2026-10-19

The public page leads with the events a visitor can enter. One migration, **not applied**.

### Added
- **The public landing page leads with the events a visitor can enter** (decision 23). A strip under
  the hero, one slide at a time, showing the club crest, the event name, its dates and day count, the
  start format and first tee time, the entry cut-off with a countdown, and how many are entered, with
  a link into the entry form. The hero headline and its date line switch to the featured event; the
  marketing copy below is untouched. One slide is rendered at a time rather than a translated track,
  because a track leaves the other slides' links focusable unless each is managed by hand. It advances
  every seven seconds, pauses on hover and on focus, stops entirely under `prefers-reduced-motion`,
  and the arrows work from the keyboard.
- `docs/carousel-preview` at `/carousel-preview`, development only, with five events so every state
  is reachable: both date forms, a cut-off inside three days, a cut-off that closes today, no entries
  yet, and a name long enough to wrap.

### Database
- `20261033000000_public_open_events.sql`: **written, NOT applied.** Adds `public_open_events()`, the
  first public function that **enumerates** anything, returning open events only (state `open`,
  cut-off not passed) and a deliberately short field list: no contacts, no club instructions, no fee
  text, no player data. An explicit anon grant, required since 20261031000000 made new functions
  private by default. Self-verifying: it inserts an open, a draft and a closed event, proves only the
  first is listed, checks the payload carries no unexpected field, and rolls the probes back. Until
  it is applied the landing page shows no strip rather than falling back to the sample events.

## [0.12.1] - 2026-10-19

What a signed-in pass against the live project found, written down. Documentation only, no migration.

### Known issues
- **The desk does not load on the first client render after signing in.** Found on the live project
  on 19 Oct 2026 and reproducible: the redirect lands on `/admin` correctly, but the desk says "The
  tournament desk did not load" and the account chip reads "Not signed in ┬╖ Session unavailable".
  Reloading fixes it every time and every later navigation works. Measured rather than guessed: the
  auth cookie is set and readable at the moment of failure, and **no `/auth/v1/user` request is made
  at all**, so `getUser()` reported a missing session locally rather than being refused. That points
  at the browser client from `@supabase/ssr` seeing no session when the desk store builds it. Not
  fixed: the root cause is not established, and a speculative change to the auth path is worse than a
  reload. It is step 2 of the acceptance test, so `docs/UAT_RUN_SHEET.md` says to expect it once and
  `docs/RUNBOOK.md` carries the workaround. Tracked as gap 16 in `docs/PLAN.md`.

### Documentation
- `docs/PLAN.md` gap 16 records it with the evidence; `docs/RUNBOOK.md` adds it to the failure-mode
  table; `docs/UAT_RUN_SHEET.md` step 2 says to expect it once so the organizer does not write up a
  known issue as a finding.

## [0.12.0] - 2026-10-19

The checks run by themselves now, and the operational documents exist.

### Added
- **CI on every pull request** (`.github/workflows/ci.yml`): typecheck, lint, test and build, plus the
  browser pass in `scripts/verify-ui.mjs` against a real dev server. That gap is what let two bugs
  reach `main`: an alerts panel with ivory text on an ivory background, and a paging rule that sent
  the desk back to page 2. Both passed typecheck, lint, 486 tests and build. CI needs no secrets: with
  no Supabase URL in the environment the app runs on the demo seed, which is what the harness expects.
- `docs/UAT_RUN_SHEET.md`: the walkthrough the organizer works through, printable, with the version
  field to fill in first, what they should see at each of the eight steps, a severity scale and a
  findings table. It corrects the plan's step 3, which said to "save twice" to see the stale-save
  guard refuse: two saves in one tab cannot be stale, so the second succeeds. The test needs two
  browser tabs, and the sheet says so. It also says to skip step 8 rather than mark it failed when
  there is no player account yet.
- `docs/RUNBOOK.md`: deploying, rolling back, and running the event day from a printed sheet if the
  site is down, plus the known failure modes and what they look like. It states the one thing that
  code rollback cannot undo, which is the database, and why every migration so far being additive is
  what makes a code rollback safe on its own.

### Changed
- `.vercel` is ignored, so a Vercel CLI link in a worktree cannot be committed by accident.

### Security
- The `player-photos` bucket now caps uploads at 5 MiB and three image types. It was private and
  member-only already; what it lacked was any limit on what could be put in it. The app shrinks a
  photo to a 900px JPEG on the client, but nothing enforced that at the layer that has to hold.

### Database
- `20261032000000_photo_bucket_limits.sql`: **applied live**, self-verifying.

## [0.11.0] - 2026-10-19

A new function is private unless the migration that creates it grants it.

### Security
- **A new function is private unless the migration that creates it says otherwise.** Two defaults
  stood in the way and they needed different tools. Supabase's *stored* default grants `EXECUTE` on
  new functions in `public` to `anon`, and `alter default privileges ΓÇª revoke` removes that one.
  Postgres's `EXECUTE` to `PUBLIC` is **hard-coded** and no default-privileges setting can touch it ΓÇö
  measured, not assumed: after the anon revoke, a probe function's ACL still read
  `{=X/postgres, ΓÇª}`, and every role inherits through PUBLIC, so anon was still in. An event trigger
  on `CREATE FUNCTION` now revokes the new function from PUBLIC and anon the moment it exists. A
  function that is meant to be public still says so with its own `grant ΓÇª to anon`, which runs after
  the trigger and survives it ΓÇö so the exception is written down where a reader looks, instead of
  being the default for everything.

### Database
- `20261031000000_private_functions_by_default.sql`: **applied live**. Self-verifying: it creates a
  function inside its own transaction, reads the ACL the trigger produced, and raises unless the
  posture is right, so a silent no-op cannot be recorded as applied. It did exactly that on the first
  attempt ΓÇö the PUBLIC half had not worked ΓÇö which is why the event trigger exists.
- `20261030000000_revoke_anon_execute.sql`: **applied live**. Reaches anon grants that
  `revoke ΓÇª from public` misses.

## [0.10.0] - 2026-10-18

One hardening fix, with the migration it needs.

### Security
- **The staff-only functions are no longer reachable by an anonymous caller.** The `revoke ΓÇª from
  public` line in the earlier migrations does not do what it reads as: `public` is Postgres's PUBLIC
  pseudo-role, while Supabase grants `EXECUTE` to the `anon` role **by name**, so revoking from PUBLIC
  leaves that grant in place. `save_draw`, `unpublish_pairings`, `save_event_setup` and
  `sync_notifications` could all be called with the anon key and no session. Nothing was exploitable ΓÇö
  each function resolves the event and then requires an owner or organizer through `has_club_role`,
  and `auth.uid()` is null for anon, so every one refused ΓÇö but an unauthenticated request should not
  be able to make the database do that work at all, and one mistake in one role test would be a live
  hole. `20261030000000_revoke_anon_execute.sql` revokes the anon grant and restates the authenticated
  one. The genuinely public functions (`public_pairings`, `public_registration_form`,
  `submit_registration`) keep their anon access, because the pairings page and the entry form work
  signed out.

### Database
- `20261030000000_revoke_anon_execute.sql`: **applied live**. Reaches anon grants that
  `revoke ΓÇª from public` misses. Safe to re-run. Note that Supabase's default privileges grant
  `EXECUTE` on new functions in `public` to anon, so a future `create or replace function` re-opens
  this unless the revoke is repeated there or the default privileges are changed.

## [0.9.0] - 2026-10-18

The desk runs on the database and nothing else, and the course numbers can be vouched for.

### Changed
- **A connected desk never shows demo data.** It starts empty and fills from the database, so the
  sample players and the "Bamboo Tee" event no longer appear while loading or after a failed load.
  The demo build is unchanged.
- **The draw is routed against the saved tees and holes**, not the demo constants. Before this, a
  rating entered in Settings changed the screen but not the next draw.
- **A hole card is written only as a whole, valid card**: all 18 holes with a par and a stroke index,
  and no stroke index used twice. The payload used to fill a blank with par 4 and the hole's own
  number as its stroke index, recording numbers nobody had entered and making an unfinished card look
  finished. An incomplete card now sends nothing and the stored card is left alone.
- **Settings saves the event itself.** The name, dates, cut-off, start format, group sizes and
  registration form travel in the same guarded `save_event_setup` transaction as the course, so a
  refused save cannot leave half of it behind.
- **Creating an event works on a club that has none**: it creates the course, the event and its
  setup from the starter categories and tees, then reloads. Later events copy the current event's
  categories and flights as new rows. Ids the database did not issue are left off, so it assigns its
  own rather than failing its `::uuid` cast on the starter's demo ids.
- The control room's "open questions" list is worked out from the saved setup instead of a fixed
  note. Demo wording shows only in the demo, and the sample import file is offered only in the demo,
  because applying it would write invented golfers to a real database.
- The header account chip shows the signed-in member and role, or "Not signed in" with a Sign in link.

### Added
- **Course data confirmation.** An owner or organizer ticks "These tees and holes match the club
  scorecard" in Settings, on the course section. Printed sheets carry the placeholder mark until
  then, and any later change to a rating, par or stroke index withdraws it. The print status is
  derived (`missing`, `placeholder`, `official`) instead of hard-coded to `placeholder`.
- A version label (version, commit when known, build date) on the desk, the sign-in page and the
  landing page, so a tester can copy it onto the acceptance form.

### Database
- `20261029000000_course_data_confirmed.sql`: **applied live**. Adds one column,
  `tournaments.course_data_confirmed boolean not null default false`, so an owner or organizer can
  record that the saved tees and holes were checked against the club scorecard. Additive and
  re-runnable. Renumbered from `20261027000000`, which is taken by the applied setup-fields
  migration: two files at one version means the second is recorded as already applied and its
  statements never run.

### Documentation
- `docs/PLAN.md` states that `docs/VERSIONING.md` and the annotated `vX.Y.Z` tags are the single
  source of truth for what production runs; `docs/VERSIONING.md` gains "What production is running".
- `docs/avp/AVP_PRODUCTION_BRIEF.md`: brief for the narrated onboarding demo for the IGCC board, recorded from the `v0.8.0` app with a local voice, Playwright capture and ffmpeg assembly.

## [0.8.0] - 2026-10-18

Help inside the app, a tidier shell, and a fix for a save that was refused when nothing was wrong.

### Added
- **Help centre (#31):** a "?" in every shell with a step list for the screen you are on, a "Show me"
  ring drawn over the control a step names, a first-run welcome, and a printable cheat sheet as the
  Print center's fourth tab. Desk guides are English literals anchored to the real controls; player
  guides are dictionary keys, so they are translated. Seen-state is per user in `help_seen`, with
  localStorage always written, so the welcome shows once per person and once per browser.
- The rail names each icon on hover and focus, and the tooltip says what the alert dot means rather
  than only the label (#32).
- The rail expands into labelled rows and remembers the choice per browser (#32). One variable,
  `--rail-width` / `--rail-pad`, replaces the hard-coded 60px and 112px, so the shell, the status
  strip and the control room's absolutely positioned panels all move with it instead of sitting
  under it. A pre-paint script applies the saved choice, so an expanded rail never flashes compact.
- The public entry form's own copy is translated (#33), so the language choice covers the form and
  not only the page around it.

### Changed
- The theme control is one dropdown ΓÇö System, Light (Ivory), Dark (Charcoal) ΓÇö in place of the
  segmented group and the cycling button (#32). The storage contract is unchanged: `starter-theme`,
  with `auto` meaning the key is absent, so saved choices and the pre-paint script keep working.

### Fixed
- **A save was wrongly refused as stale.** `save_event_setup` and `save_draw` both read and bump
  `tournaments.draw_revision`, and both refuse a write naming a stale one, so they have to agree on a
  single number. The client kept a counter for each instead of one between them, so saving the event
  setup invalidated the draw's number: the next draw save was refused with `draw_revision_conflict`
  even though nobody else had touched anything, and saving the draw broke the next setup save the
  same way. There is now one store, one number per tournament, shared by both writers (#34).
- Two shell bugs found in the browser pass while building the rail: the theme dropdown never opened
  because the tooltip nested inside its trigger swallowed the click, and inside the mobile menu it
  opened off the right edge of the screen (#32).

### Database
- `20261028000000_help_seen.sql`: **applied live** on 18 Oct 2026, hand-applied in the SQL editor and
  verified over the API. Written to be re-runnable.
- No other migration ships with 0.8.0. `20261024000000`, `20261025000000`, `20261026000000` and
  `20261027000000` remain applied live.

## [0.7.1] - 2026-10-18

A fix for a failed call the live browser pass found in 0.7.0.

### Fixed
- The alerts bell waits for a connected desk to finish loading before its first stored check. It used
  to send the demo event id (`bamboo-tee-2026`) to `sync_notifications` on every page load, which
  failed with `22P02`; the bell recovered on the next check, but logged a failed request each time.

### Database
- No migration ships with this version.

## [0.7.0] - 2026-10-18

Settings that save, and two desk fixes.

### Added
- The Settings screen is draft-then-save: a page-level **Save all changes** and a **Save** on every
  section, with the section save as the fallback when the bulk write fails. Unsaved sections are
  marked, changes can be discarded, and a failed write leaves the section marked rather than
  pretending it landed.
- `save_event_setup` now carries the tournament-level fields (name, days, state, cut-off, handicap
  rules, start rules, registration wording) in the same manager-only, revision-guarded transaction as
  the course, tees, holes, categories and flights. Settings is owner/organizer only in the UI, the
  same rule the database already enforced.

### Fixed
- The Settings screen no longer claims nothing is written when Supabase is connected.
- The public entry link is built from `NEXT_PUBLIC_SITE_URL` (the deployed domain) and only falls
  back to the browser origin in development, so a link copied on localhost is not sent to players.
- Add a day adds the next calendar day and every day has its own date field; it no longer clones the
  last date.

### Database
- `20261027000000_setup_tournament_fields.sql`: **applied live on 18 Oct 2026.** It drops and
  re-creates `save_event_setup` with the new optional parameters and re-applies the grants. Verified
  over the API: an owner call writes the tournament-level values and returns `{ok, revision}`, the
  row changes in nothing but `draw_revision`, and a desk account is refused with 42501.

## [0.6.1] - 2026-10-18

Fixes for two bugs found by checking the 0.6.0 screens in a real browser. Both had passed
typecheck, lint, build and the whole unit suite.

### Fixed
- Clearing a search, filter or tab now returns to page 1. 0.6.0 stored the page number and only
  *masked* it when the filter changed, so coming back to a filter you had already used dropped you
  on the page you last left that filter on, not the top of the list.
- The alerts panel is readable in the light theme. It paints a page surface but sits inside the dark
  header chrome, which re-points the ink tokens at the ivory-on-dark pair, so in the light theme the
  heading was ivory on ivory and the body copy was barely legible.

### Added
- `pnpm verify:ui`: 36 browser checks against a running dev server, covering the paging rules
  including the print-media hiding, the import review tabs and their progress, the bell's all-clear
  and real-alert states, the focus trap, Escape, the mobile sheet below `lg`, and both themes. It is
  what found both bugs above. It is not part of `pnpm test`, because it needs the server up.

### Database
- No migration ships with 0.6.1. `20261024000000`, `20261025000000` and `20261026000000` remain
  **applied live**.

## [0.6.0] - 2026-10-18

Long lists and the alerts bell. This release also carries the event-setup and notification work from
PR #17, which merged before the version was cut.

> The earlier `[Unreleased]` entry for PR #17 was stale: #17 had already merged when this version was
> written. Its notes moved here with the UI that depends on them.

### Added
- Alerts bell in the shell (#23). It merges the live `validateDraw` issues with the stored
  notifications, de-duplicates the overlap, and keeps the drawer in step with the Draw screen's
  Issues panel. The badge counts unresolved blocking and warning items whatever their read state;
  read state only quiets info notices. Checks are triggered by a data signature, debounced, with no
  polling, and a failed check shows an error instead of an all-clear.
- Paged long lists (#23): the player directory, the registration desk and the import review tabs
  page 50 rows at a time in the browser. A changed search, filter or tab returns to page 1 in the
  same render, ties break on the record id, and a one-page list shows no pager. Print, the draw
  groups and the desk's player search stay unpaged.
- Import review tabs (#23): Needs decision, Decided and Deferred, with a decided count read from the
  same resolution the Apply button uses.
- Event setup, the tee and hole editors, real course-data loading and the paging primitive (#17).

### Fixed
- The pager is kept out of print output, and the start sheet is asserted to carry a whole
  126-player field rather than one page of rows.

### Database
- `20261024000000_event_setup.sql`, `20261025000000_event_setup_errcode_fix.sql`,
  `20261026000000_notifications.sql`: **applied live**. No new migration ships with 0.6.0.

## [0.5.1] - 2026-10-18

Event-setup groundwork and fixes on top of 0.5.0, plus the versioning files. First release whose number in `package.json` matches its tag.

### Added
- `save_event_setup`: one atomic, revision-guarded, manager-only database call for event setup (`21f9961`).
- `CHANGELOG.md` and `docs/VERSIONING.md`.

### Fixed
- Event-setup revision guard hung instead of refusing a stale save (`dba2fa3`).
- Control room layout, rail scrolling and status strip (`7975276`).

### Documentation
- Plan reconciled with the applied migrations (#18) and the pagination and notification decisions recorded (#19, #20).

### Database
- `20261024000000_event_setup.sql`, `20261025000000_event_setup_errcode_fix.sql`: applied live.

## [0.5.0] - 2026-10-18

Versioned publishing and the player area.

### Added
- Versioned publish: players read a frozen snapshot, draw saves are revision-guarded, public pairings page is cached (#15).
- Plan for persisted scheduling and the versioned pairings page (#14).
- Player area at `/my` with a claim step and a read-only view of the player's own entry and start; one sign-in page for players and staff (#16).

### Database
- `20261022000000_versioned_publish.sql`, `20261023000000_player_portal.sql`, `20261023000001_player_portal_grants.sql`: applied live.

## [0.4.0] - 2026-10-18

The registration desk, print sheets and the staff shell.

### Added
- Registration desk and shell components (#9), print-ready tournament sheets and scorecards (#10).
- Session bar, data-status banner and role gate wired into the desk (#12).
- Confirm step on the registration desk (`RegisterConfirm`) (#13).

### Documentation
- Plan amended for pagination, notifications and the post-wiring state (#11).

## [0.3.0] - 2026-10-18

Real database, staff sign-in and the TeeLine brand.

### Added
- Supabase data layer and organizer auth (#5).
- TeeLine Golf rebrand (#7).
- Staff-only auth with `owner` / `organizer` / `desk` roles and registration audit columns stamped by trigger (#8).
- Public tournament entry form and the entry link on Setup. Entries from the link land as Needs review.

### Database
- `20261018000000_supabase_data_layer.sql`, `20261019000000_staff_auth_audit.sql`, `20261020000000_shell_domain.sql`, `20261021000000_public_registration.sql`: applied live.

## [0.2.0] - 2026-10-17

The organizer screens and the design system.

### Added
- Organizer UI on demo data (#1), forest / ivory / gold redesign with the draw control room, profiles and posters (#2).
- Clubhouse design system applied to the tournament office UI (#4).
- Project plan, build spec and agent instructions (#3).

## [0.1.0] - 2026-10-17

Scaffold.

### Added
- Next.js app, routing engine (category, tee, flight, group, start slot), draw checks and the first Supabase schema.
- NGAP CSV import logic with column mapping.

### Database
- `20261017000000_init.sql`: applied live.

[Unreleased]: https://github.com/J-Akiru5/golf-management-system-sl/compare/v0.13.1...develop
[0.13.1]: https://github.com/J-Akiru5/golf-management-system-sl/compare/v0.13.0...v0.13.1
[0.13.0]: https://github.com/J-Akiru5/golf-management-system-sl/compare/v0.12.1...v0.13.0
[0.12.1]: https://github.com/J-Akiru5/golf-management-system-sl/compare/v0.12.0...v0.12.1
[0.12.0]: https://github.com/J-Akiru5/golf-management-system-sl/compare/v0.11.0...v0.12.0
[0.11.0]: https://github.com/J-Akiru5/golf-management-system-sl/compare/v0.10.0...v0.11.0
[0.10.0]: https://github.com/J-Akiru5/golf-management-system-sl/compare/v0.9.0...v0.10.0
[0.9.0]: https://github.com/J-Akiru5/golf-management-system-sl/compare/v0.8.0...v0.9.0
[0.8.0]: https://github.com/J-Akiru5/golf-management-system-sl/compare/v0.7.1...v0.8.0
[0.7.1]: https://github.com/J-Akiru5/golf-management-system-sl/compare/v0.7.0...v0.7.1
[0.7.0]: https://github.com/J-Akiru5/golf-management-system-sl/compare/v0.6.1...v0.7.0
[0.6.1]: https://github.com/J-Akiru5/golf-management-system-sl/compare/v0.6.0...v0.6.1
[0.6.0]: https://github.com/J-Akiru5/golf-management-system-sl/compare/v0.5.1...v0.6.0
[0.5.1]: https://github.com/J-Akiru5/golf-management-system-sl/compare/v0.5.0...v0.5.1
[0.5.0]: https://github.com/J-Akiru5/golf-management-system-sl/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/J-Akiru5/golf-management-system-sl/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/J-Akiru5/golf-management-system-sl/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/J-Akiru5/golf-management-system-sl/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/J-Akiru5/golf-management-system-sl/releases/tag/v0.1.0
