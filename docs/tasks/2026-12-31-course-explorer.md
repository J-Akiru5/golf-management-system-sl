# Course Explorer v1: data, assets and smallest honest scope

Research and diagnosis for golfer-app task T2.2 (`docs/tasks/2026-12-31-golfer-app-sprint.md`),
written on 31 December 2026 on branch `research/course-explorer` (base `origin/develop` at
`a771379e`). Read-only: no application source was changed, no migration was applied, no database
write was attempted and nothing was pushed.

## Summary

- The schema has a course-wide hole table (`holes`: number, par, stroke index) and a per-event
  confirmation flag (`tournaments.course_data_confirmed`). There is **no yardage column and no GPS
  column anywhere**.
- The map tables (`course_maps`, `course_map_holes`, `course_map_reviews`) exist and were applied
  on 20 October 2026, but no UI reads them and no data is recorded as entered. The two reference
  map images are unconfirmed, disagree on every hole number and have no recorded permission.
- `tee_holes` (per-tee par and stroke index) was written on 13 November 2026. The last recorded
  live probe (21 November 2026) found it **missing**; no later record confirms the catch-up script
  was run.
- I could not re-check the live database today: the Supabase host in the primary checkout's
  `.env.local` (`egfwfyznbndunqfqzxjx.supabase.co`) returns NXDOMAIN from both the OS resolver and
  Google DNS over HTTPS. Live row counts and current flags are therefore **unverified**.
- The smallest honest v1 is a gated read of the existing `holes` table for one course: hole list,
  hole detail (par, stroke index, starting hole from published pairings) and a map area that shows
  a published verified map only when one exists. Until `course_data_confirmed` is true and all 18
  holes are complete, the page stays on the labelled illustration or an explicit empty state.
  Yardages show "not available yet" everywhere.
- Both signed-in players and public guests are blocked from reading `holes` directly by RLS
  (players are not club members; anon has no policy). One additive, owner-gated read function is
  the prerequisite for showing verified hole data to either audience.

---

## 1. Verified inventory

### 1.1 What was checked, and the live database status

Checked from files in this worktree on 31 December 2026:

- Migrations in `supabase/migrations/`, especially `20261017000000_init.sql`,
  `20261029000000_course_data_confirmed.sql`, `20261034000000_course_maps.sql` and
  `20261113000300_tee_holes.sql`.
- `docs/PLAN.md`, `docs/spec/IGCC_Tournament_Desk.md`, `docs/course-map/review.md`,
  `docs/course-map/approval-design.md`, `docs/tasks/2026-12-31-golfer-app-sprint.md`,
  `docs/photo-credits.md`, `docs/brand/README.md`, `CHANGELOG.md`.
- Generated database types, public/player routes and components, `public/` assets.

Live database attempt:

- The worktree has no `.env.local`. The primary checkout's `.env.local` names
  `https://egfwfyznbndunqfqzxjx.supabase.co`.
- On 31 December 2026 that host returned NXDOMAIN from the Windows resolver and from
  `https://dns.google/resolve` (Status 3). No GET reached the project. No key was printed and no
  write was attempted.
- `https://teeline.syntaxure.dev` and `https://golf.syntaxure.dev` returned HTTP 200, but public
  pages do not expose the course or hole tables, so they are not a substitute for the database
  check.
- Last recorded live read: 21 November 2026 migration probe in `docs/PLAN.md` lines 52-64. It
  records `20261113000300_tee_holes` as missing and does not record row counts for `courses`,
  `tees` or `holes`.

Consequence: every row-level claim below is either "recorded in the repository" or "inferred from
code/documentation". Nothing about the live project on 31 December 2026 is verified.

### 1.2 Schema

| Table / column | Definition | Status and evidence |
| --- | --- | --- |
| `courses` | `id`, `club_id`, `name`, `holes` in (9,18,27,36) | Migration `20261017000000_init.sql` lines 38-44. RLS: member-only `for all to authenticated` (lines 234-249). |
| `tees` | `id`, `club_id`, `course_id`, `name`, `course_rating` 50-90, `slope` 55-155, `par` 27-80, unique `(course_id, name)` | `20261017000000_init.sql` lines 46-57. No colour column; colour exists only in free-text name (`docs/health/2026-11-21-desk.md` finding C2). |
| `holes` | `club_id`, `course_id`, `number`, `par` 3-6, `stroke_index` > 0, PK `(course_id, number)`, unique `(course_id, stroke_index)` | `20261017000000_init.sql` lines 59-68. **No yardage, no tee_id, no coordinates.** One shared par/SI row per course. |
| `tournaments.course_data_confirmed` | boolean, not null, default false | `20261029000000_course_data_confirmed.sql` lines 26-30. Owner/organizer confirms tees and holes match the club scorecard; the desk withdraws it when a number changes (`src/lib/data/course-data.ts` lines 64-80, `src/lib/data/supabase/adapters.ts` lines 1656-1679). |
| `tee_holes` | `club_id`, `tee_id`, `number`, `par` 3-6, `stroke_index` > 0, PK `(tee_id, number)`, unique `(tee_id, stroke_index)` | Written in `20261113000300_tee_holes.sql` lines 12-37. **No yardage column.** Not present in `src/lib/supabase/generated-types.ts` (0 occurrences; types last regenerated 13 November 2026, commit `16988a6`). Last live probe 21 Nov 2026: missing (`docs/PLAN.md` line 56). Catch-up script `docs/migrations/catch-up-2026-11-21.sql` lines 24-72 includes it; no record in `CHANGELOG.md` or `docs/PLAN.md` that the script was run. No application code reads or writes it. |
| `course_maps` | `id`, `club_id`, `course_id`, `version`, `status` (draft, awaiting_technical, awaiting_validation, approved, published, superseded, rejected), `note`, `base_image`, timestamps, publisher | `20261034000000_course_maps.sql` lines 30-54. One published map per course (partial unique index lines 57-58). Applied 20 October 2026, verified again 21 October 2026 (`docs/PLAN.md` lines 547 and 1613-1615). `docs/course-map/approval-design.md` line 9 still says "not applied"; the PLAN and CHANGELOG entries are newer and say applied. |
| `course_map_holes` | `club_id`, `map_id`, `number`, `tee_x/tee_y`, `green_x/green_y` (numeric 0..1, nullable), `direction`, `source` (illustration, aerial, survey), `notes` | Same migration lines 60-77. Marker positions on a picture, not survey geometry. |
| `course_map_reviews` | technical and validation decisions, reviewer name, optional account, decision, note, timestamp | Same migration lines 79-94. Append-only by convention; no delete/update UI. |
| RLS on map tables | SELECT only to `authenticated` club members via `is_club_member(club_id)`; no anon access | Same migration lines 96-112. `docs/course-map/approval-design.md` lines 75-97 confirms desk read-only, players nothing, anonymous nothing. |
| Read path for players and guests | None | `courses`, `tees`, `holes` policies are club-member only. Players are not club members. Public RPCs (`public_pairings`, `public_programme`, `public_event_archive`, etc.) return no hole or course data. |

### 1.3 Data recorded in the repository

| Item | What the repository records | Verification status |
| --- | --- | --- |
| Tee ratings in use for the 24th Bamboo Tee (Nov 2026) | Blue 69.6 / 130 / par 70; White 67.9 / 127 / par 70; Ladies Red 72.1 / 126 / par 70; Silver repeats White and used by nobody | Recorded as confirmed in the spec 5 Nov 2026 (`IGCC_Tournament_Desk.md` lines 62-70) and checked against 409 snapshots on 15 Nov 2026 (`docs/PLAN.md` lines 370-386). Not needed for v1 except as background; not re-verified live. |
| Hole par and stroke index | Par: `4,4,4,5,3,4,4,4,4,3,4,4,3,5,4,3,4,4` (total 70). Handicap/SI: `5,3,7,9,17,15,11,1,13,14,6,12,16,2,4,18,8,10` | Present in the spec (`IGCC_Tournament_Desk.md` lines 122-129) and embedded in the static tabulation page for Day 1 AM (`public/scorecard/index.html` line 270 `SRC`, reused by `src/lib/scorecards/page-handicap.test.ts` lines 18-25). The spec itself says the values were read from a photo of one printed card on 12 November 2026 and **must be checked against the card before being entered as the event's course data**. No repository record says `course_data_confirmed` was set true or that the card was checked. These values are therefore *used in the event* but **not recorded as verified** in the repo. |
| Whether `holes` has 18 rows today | Implied: scoring, handicap checks and published cards for the 24th Bamboo Tee used par and stroke index (e.g. `docs/PLAN.md` lines 344-386) | Not verified live. Do not assume until the probe/read check runs. |
| `tee_holes` rows | None recorded | Table missing at last probe; no seed; no code. |
| `course_maps` / `course_map_holes` rows | None recorded. `docs/course-map/approval-design.md` line 9: "no UI wired, no data entered". `src/lib/course/map-lifecycle.ts` is pure logic and tests only; no loader exists. | Live rows not verified; no published map known. |
| Demo course data | 18 holes with par and stroke index `null`; placeholder tees (White 71.5 / 128 / 72 etc.) | `src/lib/demo/data.ts` lines 18-56. Explicitly fictional and must never appear in Course Explorer. |
| Illustration data | Hole 1 `par: 4`, `totalYards: 433` at 2560 x 1600 (overview) and 2560 x 1920 (green); 18-hole routing in a 1440 x 900 design space | `src/lib/course/layout.ts` lines 6-13 (`COURSE_IS_PLACEHOLDER = true`), `hole-1-overview.json`, `hole-1-green.json`. Explicitly a rendered illustration, not IGCC's real hole or routing, and "yardages come from the illustration". |

### 1.4 Assets

| Asset | Details | Usable as verified course data? |
| --- | --- | --- |
| `public/course/hole-1/overview.webp` | 356,680 bytes; SHA-256 `D7B4BDDAD0075CD17CD35415D5BB29D77727D65C5A575941DBCD1D09F3743463` | No. Rendered illustration of hole 1 only (`src/components/course/HoleView.tsx` lines 169-176 labels it an illustration, not IGCC's real hole 1). |
| `public/course/hole-1/green.webp` | 319,836 bytes; SHA-256 `681E8B0E7BA71A91227DF0B0334D4CF6C0A60059CBE422FF8B3E87703D4D2DAE` | No. Same illustration. |
| `src/lib/course/layout.ts` `MAP_HOLES` | 18 illustrative `tee`, `green`, `bend`, `pin` points | No. Placeholder routing; must not be presented as IGCC's layout or used to place verified holes. |
| `docs/course-map/reference-a-gold-markers.jpg` | 437,123 bytes; 1261 x 1247; SHA-256 `8C6398E813203286B5714C0FB5626AF4808BD3C09816233E77EE30FA1E97DB44`; gold markers; from Facebook/Messenger, saved 19 Oct 2026; no author, capture date or version | No. Not authoritative; numbering disagrees with Reference B on all 18 holes (`docs/course-map/review.md` lines 38-69). Permission to use in the app is an open question (lines 144-154). Lives in `docs/`, not web-served. |
| `docs/course-map/reference-b-teal-markers.jpg` | 358,633 bytes; 1261 x 1247; SHA-256 `D37E43272ED5FAC53E67FCA6A49B1B88E64B6281F1ABE9F1971B64DE357CBC8C`; teal markers; same origin and caveats | No. Same base picture as A, different numbering on every hole. |
| `public/photos/*` | Five Pexels stock photographs (`fairway-dawn`, `tee-box`, `scorecard`, `players-fairway`, `auth-panel`) | No. Generic stock, not IGCC's course (`docs/photo-credits.md`). |
| `public/brand/*` | TeeLine SVG logos, app icons, `igcc-crest.png` (64,580 bytes; SHA-256 `D547EEA79386C55D66180BA04DE4008A472AC54E827B64CFDDD7EA7EFB1849AA`) | Branding only, not course imagery. Use for shell/wordmark as already done. |
| `public/landing/hole-overview.webp`, `docs/screenshots/print-scorecard-preview.png` | Screenshots/illustrations | No. |
| External map tiles | None in the repo; AGENTS.md forbids external font/script calls, and the spec wants no external map tiles | Not an option. |

### 1.5 What is missing

- A live-verified answer to: does the next event's course have 18 complete `holes` rows, and is
  `course_data_confirmed` true?
- A per-tee par/SI table on the live project (`tee_holes` missing at the last probe).
- Any yardage data: no column, no rows, no verification.
- Any published course map: no row, no approved base image, no confirmed hole positions, no UI
  wiring, no read path.
- Permission and authorship records for the two reference map images, and club confirmation of
  the hole numbering.
- A way for players or anonymous guests to read even the verified course-wide hole data.
- GPS coordinates or survey data (explicitly a later step).
- Localisation keys for the new copy: the dictionaries are `en`, `tl` and `hil`; the spec also
  lists `ceb`, and there is no `ceb` dictionary yet (`src/lib/i18n/dictionaries/`).

---

## 2. Proposed Course Explorer v1 scope

### 2.1 Data gate and page states

Course Explorer v1 reads the course-wide `holes` table only, and only when both conditions hold:

1. The event's `tournaments.course_data_confirmed` is `true`.
2. All holes are complete and valid: 18 rows, every row has a par 3-6 and a stroke index 1-18,
   each stroke index used once. The existing pure checks in
   `src/lib/data/course-data.ts` (`holesComplete`, `strokeIndexProblem`, `parProblem`,
   `courseDataStatus`) already express this and should be reused, not reimplemented.

Three honest states:

| State | Condition | What the page shows |
| --- | --- | --- |
| **Not confirmed** | Flag false, or holes missing/incomplete | The existing labelled illustration page. No par, no stroke index, no yardage. Current copy: "Illustration only. The club is still confirming the hole numbering and positions..." and "Hole numbers only. Par and stroke index are not confirmed yet." |
| **Confirmed, map not published** | Flag true and 18 valid holes; no published map | Verified hole list and hole detail (below), yardage "not available yet", and a plain "Course map not published yet" panel. Do not place the illustrative routing beside verified numbers because its hole positions and numbering are not verified. |
| **Confirmed, map published** | As above plus a `course_maps` row with `status = 'published'` for the course, confirmed placements and an approved bundled base image | Same hole list and detail, plus the published map with markers from `course_map_holes`. This state is not reachable on day one because no published map exists. |

The confirmed state is driven by the database row, never by a hard-coded number, demo data, or the
illustration's par/SI.

### 2.2 Screens

1. **Hole list**
   - 18 holes in order, each showing hole number, par and stroke index.
   - Totals computed from the rows: par out, par in, total par (with the recorded card values that
     would be 36 + 34 = 70, but the page must calculate, not hard-code).
   - Terminology follows the existing scorecard UI: "Hole", "Par", "SI" (or "Stroke index" in the
     detail view), "OUT", "IN", "Total". Use the same table readability rules as
     `PlayerScorecardTable.tsx` and `PaperScorecard.tsx`.
   - A yardage column is not shown as empty cells. A single line below the table says yardages are
     not available yet.

2. **Hole detail**
   - Selecting a hole shows "Hole N", par, stroke index, and starting-hole information.
   - **Starting hole** means where the round starts, from the frozen published pairings only:
     - Signed-in player: their own published start (day, time, hole) when the portal entry has
       one; mark "Your group starts here" on that hole.
     - Guest and player: holes that appear as `startHole` in the published pairings for the
       current event, with the number of published groups starting there if useful. Two-tee
       starts would show two start holes; a shotgun would show many. If no draw is published,
       show "Start holes are not published yet."
   - Never read the live desk board for this; only the frozen `Published` snapshot / public
     pairings (`AGENTS.md`: players only see the frozen snapshot).
   - Yardage row or note: "Yardages are not available yet." No per-tee selector, no estimated
     distance, no "as drawn" number from the illustration.

3. **Map**
   - Day-one honest state: "Course map not published yet."
   - Optional interim: the existing `PlayerMap` illustration may remain on the *not confirmed*
     page while clearly labelled "Illustration only", as it is today. Once verified hole data is
     shown, the illustration must not sit beside it as if it were the same layout.
   - When a published map exists later: render the bundled base image with normalized marker
     positions from `course_map_holes` (inline SVG overlay, reusing the `.player-map` styles). No
     external tiles, no third-party map scripts, no GPS.
   - The map's `source` field (`illustration`, `aerial`, `survey`) should be shown as a small
     caption so the user knows what the picture is standing on.

4. **Guest and signed-in parity**
   - Both audiences get the same read-only Course Explorer content and states. The signed-in
     version adds the player's own start marker and uses the signed-in shell; the guest version
     uses the public shell and public published pairings. No private fields cross (phone, email,
     birthdate, NGAP id, photos).
   - Guests see only what the public board already publishes plus the verified course data.

### 2.3 Explicit non-goals for v1

- No yardage display of any kind until verified numbers exist (the illustration's 433 yards and
  the marker chips in `HoleView.tsx` are not data).
- No GPS distances, no live location permission, no rangefinder.
- No external map tiles, map SDKs or network image loads.
- No invented hole positions from `MAP_HOLES` or either reference image.
- No per-tee par/SI display unless `tee_holes` is applied, populated and verified; v1 uses the
  single course-wide row.
- No new schema beyond the owner-gated read function, and no writes from the explorer.

### 2.4 Acceptance criteria for the build

- When `course_data_confirmed` is false or holes are incomplete: no par, stroke index or yardage
  number is rendered anywhere on the page.
- When confirmed: the 18 rows match the database exactly; totals are derived; every number can be
  traced to a database column.
- Yardages: the "not available yet" copy appears in every hole detail (and table note) in all
  shipped locales.
- Map: only a `status = 'published'` map is rendered as the course map; otherwise the empty state
  (or the labelled illustration on the not-confirmed state).
- Start-hole info comes only from published data; no live desk data is queried.
- Works for signed-in players and anonymous guests, with no service-role key in any client or
  page render.
- Existing tests pass; new tests cover the gate states, totals, missing holes and no-yardage
  rendering. `pnpm check` passes and `pnpm check:ui` passes because users see the change.

---

## 3. Later data additions (names only, owner gate)

Nothing in this section is authorised to build now. Each item needs the owner's explicit approval
by name (`docs/spec/IGCC_Tournament_Desk.md` lines 378-380, `docs/tasks/2026-12-31-golfer-app-sprint.md`
lines 57-60).

### 3.1 Read path for verified course data

- Proposed additive function: `public_course_guide(p_tournament uuid default null)` returning JSON
  with course name, confirmed flag, and either an empty hole list or 18 `{number, par,
  strokeIndex}` rows; optionally published map metadata and markers. It returns par/SI only when
  `course_data_confirmed` is true and the holes are complete.
- `SECURITY DEFINER`, `set search_path = ''`, `revoke all ... from public`, `grant execute ... to
  anon, authenticated`, following the existing public RPC pattern (for example
  `public_programme` in `20261110000100_public_release_enforcement.sql`).
- Alternative name to avoid confusion with the player portal: `public_course_holes(p_tournament
  uuid default null)`.
- Owner gate: it is a new function and changes what anonymous/player roles can read (schema/RLS).
  Until it is approved and applied, Course Explorer cannot show verified data to either audience;
  it can only keep the existing labelled illustration.

### 3.2 Yardage (later, owner gate)

- Apply the already-written `20261113000300_tee_holes.sql` first if per-tee rows are wanted.
- Additive migration name proposal: `tee_holes_add_yardage`:
  - `tee_holes.yards smallint null check (yards between 1 and 700)` (or a separate
    `tee_hole_yardages` table keyed by `(tee_id, number)` if source and confirmation need their
    own fields).
  - Optional verification fields: `tee_holes.yards_source text`, `tee_holes.yards_confirmed_at
    timestamptz`, or a per-event `tournaments.yardage_confirmed boolean`.
- If the club supplies one scorecard yardage row only, a nullable `holes.yards` would be smaller,
  but per-tee yardages (Blue/White/Red/Silver) need the tee-keyed table because yardages differ
  by tee. The owner decides which tee or tees are shown.

### 3.3 GPS (later, owner gate)

- Additive migration name proposal: `hole_gps_points`:
  - `id`, `club_id`, `course_id`, `hole_number`, `tee_id` (nullable), `kind` in ('tee',
    'green_front', 'green_center', 'green_back', 'layup'), `lat numeric`, `lng numeric`,
    `source`, `accuracy_m`, `confirmed_at`.
- Or columns on `course_map_holes` (`tee_lat`, `tee_lng`, `green_lat`, `green_lng`, optional
  `front`/`back`). Either way: normalized picture markers in `course_map_holes` are not ground
  coordinates and must stay separate from GPS.
- Needs a verification record and a privacy/location-permission decision when the device GPS is
  used; not part of v1.

### 3.4 Static course map option and file sources

The smallest map path that avoids external tiles is a bundled static image or SVG served from
`public/course/`:

1. **Preferred later path (published map):** use the existing `course_maps.base_image` reference
   to a bundled file (for example `public/course/map-v1.webp` or `.svg`), with hole marker
   positions in `public.course_map_holes` (0..1 from top-left). No new schema needed. The app
   already has `course_maps` tables and lifecycle rules; only the read path, the image and the
   data are missing.
2. **Static SVG option for v1.1 once approved:** trace or export a clean SVG from the approved
   club reference and commit it as `public/course/santa-barbara-map.svg`, with marker positions
   either in the SVG itself or in a committed JSON/TS table. The inline SVG renderer can reuse
   `PlayerMap.tsx` and the `.player-map` styles.
3. **Source files available today:**
   - `docs/course-map/reference-a-gold-markers.jpg` (base picture + gold numbering)
   - `docs/course-map/reference-b-teal-markers.jpg` (same base picture + teal numbering)
   - Neither may be copied to `public/` or shown until (a) the club's permission and ownership
     are recorded and (b) Sir Philip confirms numbering/positions and Ma'am Mary Ann validates
     the version (`docs/course-map/review.md` sections 3-6). They currently live in `docs/` only.
   - `src/lib/course/layout.ts` `MAP_HOLES` and `public/course/hole-1/*.webp` are illustrative
     only and cannot be used as the verified map.
   - No aerial/survey asset, no SVG course map and no licensed club map exist in the repository.

---

## 4. Reusable UI pieces and route placement

### 4.1 Signed-in players

- Route already exists: `src/app/(player)/my/course/page.tsx` at `/my/course`, inside the
  `(player)` layout (`src/app/(player)/layout.tsx`).
- Already linked from the player home tiles (`src/components/player/DashboardHero.tsx` lines
  50-70, `openCourse`) and from the desktop nav (`src/app/(player)/layout.tsx` lines 58-68). It is
  not in the phone bottom bar today (`src/lib/ui/mobile-nav.ts` lines 97-133: Home, Pairings,
  Board, Me). The T0.4 golfer shell task adds the Course tab; T2.2 depends on T0.4 per the sprint
  board.
- Keep the route. Rename the page title to "Course Explorer" (or keep the dictionary title) once
  the new content lands; update the existing `player.course.*` dictionary entries in `en.ts`,
  `tl.ts`, `hil.ts` and add the new keys.

### 4.2 Public guests

- No public course route exists today. The public shell is `src/app/(public)/layout.tsx` with
  `PublicShell`, `PublicHeader`, `PublicNavigation` (`src/components/public/PublicNavigation.tsx`:
  Events, Player pairings, Results, NGAP FAQ, Feedback) and `PublicBottomBar`
  (`PUBLIC_MOBILE_ITEMS`: Club home, Pairings, Players, Board).
- Smallest placement: new `src/app/(public)/course/page.tsx` at `/course`, using `PublicShell`
  and the same shared explorer component as the player route, reading through the dynamic
  public client (`createSupabasePublicClient()`), server-rendered like the other public pages.
- Add "Course" to `PublicNavigation` and to the public bottom bar in the T0.4 shell (or as a
  small nav link before T0.4 lands). Guest page shows verified course data and public start
  holes; no sign-in required.
- Do not create an event-scoped duplicate (`/events/[id]/course`) unless the shell needs it: the
  course is club-level, and one `/course` with the current event context is smaller.

### 4.3 Existing pieces to reuse

| Piece | Reuse |
| --- | --- |
| `src/lib/data/course-data.ts` | Gate helpers: `holesComplete`, `strokeIndexProblem`, `parProblem`, `courseDataStatus`. Add a small pure mapper for the explorer view model and tests. |
| `src/components/player/PlayerMap.tsx` + `src/lib/course/player-map.ts` + CSS `.player-map`, `.hole-*` in `src/app/globals.css` lines 1905-1962 | Labelled illustration while unconfirmed; inline SVG map shell and hole chips when a published map exists. Keep `mapBounds`, `viewBoxOf`, `holePath`. |
| `src/components/player/PlayerScorecardTable.tsx` | Table terms and accessible par/SI row structure; do not copy its score rows. |
| `src/components/player/PaperScorecard.tsx` | Server-safe paper-card styling and "Par"/"SI" row labels. |
| `src/components/course/CourseCardEditor.tsx` | The desk's compact Hole/Par/SI grid pattern (16 cards, role="group", aria-labels). Factor a read-only presentational variant or mirror its markup; do not import its write handlers. |
| `src/components/course/HoleView.tsx` lines 169-176 and 225-229 | Wording patterns for the illustration notice and "Starting on hole N" panel. Do not reuse its yardage chips (`200 to pin`, `Par 4 · 433 yds`) because those are illustration values. |
| `src/components/print/Scorecard.tsx` | Print hole grid only; not for screen. |
| `src/lib/i18n/dictionaries/en.ts`, `tl.ts`, `hil.ts` lines 169-178 | Existing `player.course.*` keys; extend for par, stroke index, start hole, totals, yardage unavailable, map not published, empty state. |
| `src/components/public/PublicShell.tsx`, `PublicNavigation.tsx`, `MobileTabBar.tsx`, `src/lib/ui/mobile-nav.ts` | Guest shell, nav entry and bottom bar. |
| `docs/brand/README.md`, `src/app/globals.css` tokens | Brand rules already followed by `(player)` and public shells. |

---

## 5. Effort estimate and risks

### 5.1 Effort estimate

Assumes T0.4 shell is available or its nav hooks can accept one new item, and excludes the time
the owner needs to approve and apply the read function or confirm data.

| Work | Estimate |
| --- | --- |
| Read function migration (owner-gated): SQL, generated types, pure parser and tests | 0.5-1 day |
| Shared explorer view: gate states, hole list with totals, hole detail with start holes and yardage empty state, map panel, tests | 1.5-2.5 days |
| Player route update `/my/course` and public route `/course` with navigation entry | 0.5-1 day |
| Translations (`en`, `tl`, `hil`) and accessibility polish (44 px targets, WCAG AA, keyboard) | 0.5 day |
| Browser checks (`pnpm check`, `pnpm check:ui`) | 0.5 day |
| **Total v1 with both audiences** | **3.5-5.5 days** |
| Published-map rendering later (base image plus `course_map_holes`, marker overlay, tests) | 1-2 days after an approved map exists |

If the read function is not approved, only the existing labelled illustration page can ship, and
no verified-data work is visible to users.

### 5.2 Risks

**Data accuracy**
- The par/SI values used for the 24th Bamboo Tee appear in two places in the repo (the spec table
  and the static tabulation page), but the spec itself says they came from a photo of one printed
  card and must be checked against the card before being entered as course data. No record
  confirms the flag was set. Displaying them without reading the database flag would be guessing.
- Live state is unverified today because the `.env.local` Supabase host does not resolve. The
  21 November 2026 probe is the most recent evidence; the catch-up script's execution is not
  recorded. Re-run the probe (or `pnpm migrations:check`) before building or releasing.
- `holes` is one shared row per course. If a tee's par/SI differs, v1 would show the course row
  only; per-tee rows need `tee_holes` applied and populated.
- The illustration's par 4 and 433 yards are not real course data and must never leak into the
  explorer.

**Licensing and ownership**
- The two reference images came from Facebook/Messenger with no author, date or permission. The
  club's permission to use either as a base layer is an open question. Tracing an SVG does not
  remove that risk.
- `public/photos/*` are Pexels stock, not IGCC photographs, and their credits must stay recorded.
- Do not copy reference images under `public/` until permission is written down.

**Privacy and security**
- Players and anonymous guests cannot read `courses`, `tees`, `holes`, `tee_holes` or map tables
  directly. Any new read must be a narrow `SECURITY DEFINER` function returning course data only;
  never use the service-role key in a player or public page, and never return player contact
  details or photos.
- Start-hole data must come from published pairings/portal entries, not the live desk board.
- Map marker positions are normalized 0..1 picture coordinates, not ground locations; keep GPS
  data separate and behind its own consent/verification decision later.

**Scope and integration**
- T0.4 golfer shell is queued and will change the bottom tabs; build the explorer as a shared
  component so the shell change only wires routes and labels.
- Locale coverage: `en`, `tl`, `hil` exist; `ceb` is required by the spec but has no dictionary
  yet. Do not ship a half-translated page.
- Existing tests around `player-map` and i18n key coverage must be updated for the new states
  without weakening assertions.

### 5.3 Checks to run before building

1. Restore a working `.env.local` (or run the probe in the Supabase SQL editor) and record:
   - `courses`, `tees`, `holes` row counts and values for the next event;
   - `tournaments.course_data_confirmed` for that event;
   - whether `tee_holes`, `course_maps`, `course_map_holes` exist and have rows.
2. Ask the owner to confirm the `holes` par/SI against the club scorecard and either set
   `course_data_confirmed` through the desk or state that it is already set.
3. Ask the owner to approve the additive read function (and decide whether the verified course
   data is public to guests once confirmed, as the golfer-app spec intends).
4. Only then start `feat/golfer-course` as a separate build task.
