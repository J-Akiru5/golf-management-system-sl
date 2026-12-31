# Player-submitted scorecard intake: diagnosis and proposal

Date: 2026-12-31
Task: T2.0 (research only, no code or database changes)
Branch: `research/player-card-intake`
Base: `origin/develop` at `a771379e`
Owner decision: a player's scorecard entry is personal and labelled not official. The desk accepts it
into its review queue as a source; a desk user confirms or rejects it, and the desk-confirmed card
stays authoritative (`docs/spec/IGCC_Tournament_Desk.md:372-375`, `docs/PLAN.md:66-76`).

Everything below was read from this worktree. No database was queried, no migration was applied.

## 1. Current flow (verified)

1. Official cards live in `public.scorecards` (`20261035000000_scoring_schema.sql:163-190`). `source`
   is checked to `webcam`, `upload` or `manual` (`:170`), `status` is checked to submitted, in_review,
   approved, rejected, superseded (`:172-173`) and later revoked (`20261104001000:10-15`). The table
   requires `player_id <> scorer_id` (`20261035000000:185`).
2. A trigger requires both the player and the scorer to be active in the round
   (`20261035000000:450-496`, trigger at `:529-531`). A card always has a second person as marker.
3. Cards are written only through `submit_scorecard` (`20261036000000:207-405`, replaced with
   pick-up support at `20261113000200:115-319`). It requires an owner, organizer or desk role
   (`20261113000200:170-171`), one of the three sources (`:176-177`), is idempotent on
   `(club_id, capture_key)` (`:186-199`), and writes a `scoring_audit` row (`:305-315`).
4. Desk screens read the round through `createSupabaseScoringRepository` (`src/lib/data/supabase/scoring.ts`),
   write through `submit_scorecard` (`:695-716`), approve through `approve_scorecard` (`:757-762`),
   reject through `reject_scorecard` (`:768`), revoke through `revoke_scorecard` (`:797-802`).
   Approve and reject RPCs require a staff role (`20261113000200:701-703`, `20261036000000:887-889`).
5. `approve_scorecard` checks the card is complete, every hole has a score or pick-up and every value
   is confirmed, then sets `status = 'approved'` and calls `apply_canonical`
   (`20261113000200:663-780`).
6. `apply_canonical` reads only `scorecards` rows with `status = 'approved'` and
   `scorer_id <> player_id`; it excludes self-marked cards and counts independent scorers
   (`20261113000200:540-575`). The TypeScript engine enforces the same rule
   (`src/lib/scoring/reconcile.ts:288-295`; `src/lib/scoring/cards.ts:46-53`).
7. Published results are immutable `round_publications` snapshots built from `approved_hole_scores`
   and `round_results` (`20261036000000:1024-1186`); players read only the frozen published card via
   `player_portal_entries()` (`20261108000700:17-141`, cards at `:104-135`).
8. The player portal is read-only by design. A player is linked by `players.user_id`
   (`20261023000000:14-15`), never by a `club_members` row (`:3-6`). Staff tables are gated by
   `is_club_member` (`20261017000000:23-29`) and staff roles by `has_club_role`
   (`20261019000000:15-29`). Players read their data only through security definer RPCs
   (`src/lib/player/portal.ts:6-13`).
9. RLS on scoring evidence is member-read only. `scorecards`, `scorecard_entries`,
   `approved_hole_scores` and `scoring_audit` have select policies for club members and no write
   policy (`20261035000000:875-900`); all writes go through definer functions. `scoring_audit` is
   append-only by grant (`:346-366`). A linked player is not a club member, so today a player cannot
   read or write any scoring table directly.
10. The existing "tabulator submission" queue is not a player path. `/scores/review`
    (`src/app/(desk)/scores/review/page.tsx:1-5`) shows `TabulatorSubmissionsPanel`, which reads
    JSON submissions frozen into the `scorecard-documents` bucket by
    `/api/scorecards/submit` (`src/app/api/scorecards/submit/route.ts:75-85,232-243`) and
    `/api/scorecards/submissions` (`:41-98`). `scorecard_scans` is the staff-only photo inbox
    (`20261113000100:23-158,164-245`) and is still not applied to the live project
    (`docs/PLAN.md:125`).

## 2. Proposed data model and endpoints

### Can `submit_scorecard` be reused with a new `source` value?

No, not safely for this flow.

- `submit_scorecard` requires `has_club_role` (`20261113000200:170-171`). A player is not a club
  member, so granting it to players would mean widening a staff RPC to every signed-in account.
- `scorecards` requires `scorer_id` to be another active player (`20261035000000:185,473-492`). A
  personal card is submitted by the player themselves and has no marker.
- Approving a `scorecards` row feeds `apply_canonical` and can mint canonical rows. A player card
  must never reach that path automatically.
- Widening the `source` check is a constraint change on an existing evidence table
  (`20261035000000:170`) and needs its own owner approval.
- There is no read path for the player to see their own `scorecards` row, and no image/OCR step is
  needed for personal entry.

The smallest safe path is therefore a new additive intake table plus three small RPCs. Existing
tables, policies, constraints and functions stay untouched.

### Proposed migration (sketch, NOT built and NOT applied)

`supabase/migrations/20261231000000_player_scorecards.sql`

Owner gate: this project requires the owner to approve a schema/RLS migration by name before it is
applied to any real project (`AGENTS.md`, "Ask the owner before"; `docs/spec/IGCC_Tournament_Desk.md:386`;
sprint board line 59). Nothing in this file is written yet, and the owner must approve the file
before application. Applying to a disposable test project for SQL checks also needs the owner's
approval per the project rule.

```sql
create table public.player_scorecards (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs (id) on delete cascade,
  round_id uuid not null,
  registration_id uuid not null,
  player_id uuid not null,
  revision smallint not null default 1 check (revision > 0),
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'rejected', 'superseded')),
  capture_key text not null check (btrim(capture_key) <> '' and char_length(capture_key) <= 80),
  holes jsonb not null check (jsonb_typeof(holes) = 'array' and jsonb_array_length(holes) > 0),
  written_total smallint check (written_total is null or written_total > 0),
  submitted_by uuid references auth.users (id) on delete set null default auth.uid(),
  submitted_at timestamptz not null default now(),
  decided_by uuid references auth.users (id) on delete set null,
  decided_at timestamptz,
  decision_reason text,
  accepted_scorecard_id uuid,
  unique (id, club_id),
  unique (player_id, capture_key),
  unique (round_id, player_id, revision),
  foreign key (round_id, club_id)
    references public.competition_rounds (id, club_id) on delete cascade,
  foreign key (registration_id, club_id)
    references public.registrations (id, club_id) on delete cascade,
  foreign key (player_id, club_id)
    references public.players (id, club_id) on delete cascade,
  foreign key (accepted_scorecard_id, club_id)
    references public.scorecards (id, club_id) on delete set null (accepted_scorecard_id),
  constraint player_scorecards_state check (
    (status = 'pending' and decided_by is null and decided_at is null
      and decision_reason is null and accepted_scorecard_id is null)
    or (status = 'accepted' and decided_by is not null and decided_at is not null
      and accepted_scorecard_id is not null and decision_reason is null)
    or (status = 'rejected' and decided_by is not null and decided_at is not null
      and decision_reason is not null and length(btrim(decision_reason)) >= 3
      and accepted_scorecard_id is null)
    or (status = 'superseded' and decided_by is null and decided_at is null
      and accepted_scorecard_id is null)
  )
);
```

`holes` is a JSON array of `{ "hole": n, "strokes": n | null, "pickedUp": true | false }`, matching
the existing entry shape used by `submit_scorecard` (`20261113000200:279-302`) and the client
`CardEntry` type. The entries are validated in the RPC: holes belong to the round's course, no
duplicates, strokes inside `stroke_min`/`stroke_max`, and a pick-up has no stroke count. A row is a
personal submission, not evidence; one table is smaller than a second entries table and is enough
for the desk to read a full card.

Functions (all `security definer`, `set search_path = ''`, revoked from `public, anon`, granted to
`authenticated`):

1. `player_submit_scorecard(p_round uuid, p_capture_key text, p_holes jsonb, p_written_total smallint default null) returns jsonb`
   - Resolves the player only from `auth.uid()` through `players.user_id` (`current_player_id()`
     pattern, `20261023000000:28-42`). It does not accept `player_id`, `registration_id` or `club_id`
     from the client.
   - Resolves the round's club and status, and requires the caller to have an active
     `round_entries` row for that round through their registration. Refuses if the round is not
     `open`, `scoring` or `provisional`.
   - Validates `p_capture_key` and `p_holes`. Idempotent on `(player_id, capture_key)`: a retry
     returns the existing row's `{id, status, revision}` and writes nothing. Reusing a key for a
     different round raises `capture_key_reused` (`23505`), mirroring `submit_scorecard`
     (`20261113000200:186-199`).
   - Marks any earlier `pending` row for the same round and player as `superseded`, computes the
     next `revision`, inserts the new `pending` row, and writes a `scoring_audit` row
     (`entity = 'player_scorecard'`, `action = 'submitted'`).
   - Cap revisions per player per round (for example 10) to stop queue flooding.
2. `player_own_scorecards() returns jsonb` (stable)
   - Returns only the caller's submissions (latest revision per round plus status), scoped by
     `current_player_id()`. Used by `/my/card` to show pending, accepted or rejected state.
3. `decide_player_scorecard(p_submission uuid, p_decision text, p_reason text default null, p_scorecard uuid default null) returns void`
   - Staff only: `has_club_role(club_id, array['owner', 'organizer', 'desk'])`, the same roles as the
     other scoring RPCs.
   - Locks the submission `for update`, requires `status = 'pending'` (an accepted or rejected row
     is final and immutable).
   - `p_decision = 'rejected'` requires a reason of at least 3 characters.
   - `p_decision = 'accepted'` requires `p_scorecard` to be an existing `scorecards` row in the same
     club and round for the same player with `status = 'approved'`. It links the desk card and
     writes the decision. It never copies holes into `scorecards`, `scorecard_entries`,
     `approved_hole_scores`, `round_results` or `round_publications`.
   - Writes one `scoring_audit` row (`entity = 'player_scorecard'`, `action = 'accepted' | 'rejected'`,
     actor `auth.uid()`, reason, `after` with player, revision and linked scorecard id).

No change to `submit_scorecard`, `approve_scorecard`, `reject_scorecard`, `revoke_scorecard`,
`apply_canonical`, `scorecards`, `scorecard_entries`, `approved_hole_scores`, `round_results` or
`round_publications`.

## 3. Desk review UX, states, audit and the desk-card-wins rule

Where: a new `PlayerCardQueuePanel` on `/scores/review`
(`src/app/(desk)/scores/review/page.tsx:1-5`, `ScoresDesk` tab `review`) beside the existing
`TabulatorSubmissionsPanel`. The desk reads pending rows for the active round/day through the RLS
staff policy or the scoring repository; the panel is only shown to staff (the page already gates
with `RoleGate` and `ScoresDesk` roles at `ScoresDesk.tsx:183-187`).

What the reviewer sees per row:

- Player name, day, class/group if loaded, submitted time and revision.
- A clear badge **"Player submitted · not official"**, so the source is never confused with a paper
  or scanned card.
- The 18-hole grid, written total if given, and a diff mark against any existing approved desk card
  for that player (mismatched holes highlighted, never auto-resolved).
- Actions: **Use this card** and **Reject**.

States:

| State | Meaning | Desk UI |
| --- | --- | --- |
| `pending` | In the desk queue, not official. | Shown with Use this card / Reject. |
| `accepted` | A desk user used it to create and approve an official desk card; linked by `accepted_scorecard_id`. | Final, shown as "Accepted · linked desk card". |
| `rejected` | Desk user refused it with a reason of at least 3 characters. | Final, reason shown. |
| `superseded` | Internal: an earlier pending revision replaced by a newer pending revision. | Hidden from the queue; kept in history/audit. |

Use this card flow (smallest, reuses existing rules):

1. The desk presses **Use this card**. The panel loads the player and the 18 hole values into the
   existing `ScorecardWorkspace` (`src/components/scoring/ScorecardWorkspace.tsx`), converting
   pick-ups to `X`. No official row is written yet.
2. The desk checks the values and completes the normal save. On an event-rules round, Submit saves
   and approves in one step (`ScoresDesk.tsx:921-951`); on ordinary rounds the desk saves through
   `submit_scorecard` and approves through `approve_scorecard` (`scoring.ts:695-716,734-764`), with
   the marker rule unchanged (`ScoresDesk.tsx:835-838`).
3. After the official card is approved, the client calls `decide_player_scorecard(..., 'accepted',
   p_scorecard = <new card id>)`. Acceptance therefore always points at an approved desk card.
4. **Reject** asks for a reason and calls `decide_player_scorecard(..., 'rejected', p_reason)`.
   The player sees the reason on `/my/card`.

Audit rows in `scoring_audit` (`20261035000000:350-366`): `submitted` (player), `superseded`
(optional, when a newer revision replaces a pending one), `accepted` and `rejected` (desk), each
with `club_id`, `round_id`, `entity = 'player_scorecard'`, `entity_id`, `actor_id`, reason when
present, and an `after` summary. Players cannot insert audit rows; the RPCs write them.

Rule: a desk card always wins.

- The new table is not read by the canonical engine (`reconcile.ts`), `apply_canonical`,
  `build_round_scorecards`, `build_round_snapshot` or `player_portal_entries`. Even an accepted
  player card has no effect except the link; the official approved `scorecards` row is what counts.
- A player submission cannot overwrite, revoke or supersede a desk card. The only path from a player
  card into official scoring is the desk saving a normal card, which already runs the duplicate and
  correction checks (`checkCardSubmission`, `ScoresDesk.tsx:875-888`; `scoring.ts:683-693`).
- An accepted or rejected submission is immutable; a later player revision is a new pending row and
  never edits the accepted one or the linked desk card.
- `apply_canonical` and the TS engine still exclude any self-marked card
  (`20261113000200:552`; `reconcile.ts:288-295`), so nothing in this path can self-approve.

Player side: `/my/card` (`src/app/(player)/my/card/page.tsx:55-95`) adds the personal entry form and
status. It always labels the personal card **"Personal card · not official"**, shows a pending or
rejected note (including the desk reason), and when accepted links the player to the published
card rather than presenting the personal card as official. Offline notice follows the existing
`PlayerOfflineNotice` pattern (`src/components/player/OfflinePortal.tsx`).

## 4. Offline, sync and idempotency notes for the future mobile scorecard

- Every submission carries a client-generated `capture_key` (UUID) created when the player starts a
  submission or edits after a sync. Retries reuse the same key. The server key is
  `(player_id, capture_key)`: the same key returns the existing row with its current state and
  writes nothing. A different round with the same key is refused (`capture_key_reused`, `23505`),
  matching `submit_scorecard` (`20261113000200:186-199`).
- A changed card after a sync is a new submission with a new key and a higher `revision`. Within one
  transaction the RPC marks an older pending row `superseded`, so the desk always has at most one
  pending row per player and round. Accepted and rejected rows stay immutable.
- Local draft storage should follow the existing IndexedDB pattern in `src/lib/offline/store.ts`
  (`savePlayerSnapshot`, user-scoped keys at `:157-186`, `clearOfflineData` at `:227`): store only
  the signed-in player's draft and queue, keyed by user id, and clear it on sign-out. Never cache
  another player's card. The service worker caches must not serve a stale desk or player view as
  live.
- Flush queue on reconnect or app foreground: send each queued draft once with its `capture_key`;
  on success store the server id, revision and status and remove the queued draft; on auth failure
  keep the draft and ask the player to sign in; on a closed round (`23514`) keep the local draft
  marked not submitted and tell the player the round is closed; on network error retry the same
  key with bounded backoff.
- Server time (`now()`) is authoritative for `submitted_at` and decisions. No client timestamp is
  trusted for ordering.
- The desk decision is idempotent: lock the row, allow only `pending -> accepted/rejected`, and make
  a retried identical decision a no-op or a clear "already decided" refusal. Two desk users acting
  on the same row cannot both succeed.
- No image upload in v1. If a photo is added later, it goes into the private `scorecard-images`
  bucket under the club folder (existing pattern at `20261035000000:904-926`) with the same consent
  and private-path rules, never a public URL.

## 5. Security and privacy

- **RLS:** `alter table public.player_scorecards enable row level security`. Two select policies
  only:
  - `player_scorecards_own_read` for `authenticated` using
    `player_id = public.current_player_id()`;
  - `player_scorecards_staff_read` for `authenticated` using
    `public.has_club_role(club_id, array['owner', 'organizer', 'desk'])`.
  No insert, update or delete policy. `revoke all on table public.player_scorecards from public, anon, authenticated;`
  then `grant select on table public.player_scorecards to authenticated;`. All writes are through
  the security definer RPCs.
- **Own registration only:** `player_submit_scorecard` derives the player from `auth.uid()` and
  requires an active `round_entries` row joined through that player's `registrations` for the named
  round. The club comes from the round. Client-supplied player, registration, club or round-entry
  ids are never accepted. This follows the `player_update_own_contact` pattern
  (`20261108000300:118-145`), which takes no player id.
- **No cross-player reads or writes:** own-row select is scoped by `current_player_id()`, which
  returns null for an unlinked or signed-out account (`20261023000000:28-42`). Staff reads are
  scoped to the three club roles and the club id. The player RPCs never return another player's
  rows.
- **No self-approval:** the player cannot call `decide_player_scorecard` (staff role check),
  `approve_scorecard`, `reject_scorecard`, `revoke_scorecard` or `submit_scorecard` (all require
  `has_club_role`, `20261113000200:170-171,701-703`; `20261036000000:887-889`; `20261104001000:45-47`).
  The player cannot insert `scoring_audit` rows (RLS read only; append-only by grant), and the
  intake table is never read by canonical scoring. A personal card can only become official through
  a desk user saving and approving a normal desk card.
- **No leakage to public pages:** `player_portal_entries()` returns only published snapshots
  (`20261108000700:104-135`); intake rows are not added to it. Public routes never read
  `player_scorecards`. The new functions are revoked from `public, anon` and granted only to
  `authenticated`, in line with the project's function-grant convention
  (`20261031000000_private_functions_by_default.sql`; `20261108000300:177-187`).
- **Data minimisation:** the intake row stores ids, hole values, written total, status and a
  decision reason. No phone, email, birthdate, NGAP id or photo is copied. The player's own read
  returns only their own submissions; the desk read is role-gated.
- **Abuse control:** at most one pending row per player and round (enforced by the submit RPC) and a
  revision cap per player per round limit queue flooding. The `submitted_by` and `decided_by`
  columns record the acting account for every transition.

## 6. Effort estimate and risks

### Tasks (one worktree and branch each, per the sprint board)

| # | Task | Scope | Estimate |
| --- | --- | --- | --- |
| 1 | Additive migration, RLS, RPCs and SQL-text tests | `20261231000000_player_scorecards.sql` (one table, two read policies, three RPCs, audit rows, grants). Pure validation helper in `src/lib/player` with Vitest tests, and a migration test like `src/lib/scoring/__tests__/scorecard-scans-migration.test.ts`. **Stops at the owner gate before applying.** | 1 task, about 1 day |
| 2 | Player entry and status UI | Personal entry on `/my/card` (or the My Scorecard screen), "Personal card · not official", submit via `player_submit_scorecard`, show pending/accepted/rejected and reason via `player_own_scorecards()`. i18n strings in `en/tl/hil/ceb`. | 1 to 2 tasks, 1.5 to 2 days |
| 3 | Desk review queue | `PlayerCardQueuePanel` on `/scores/review`, pending list, hole grid, diff against existing approved card, Use this card prefilling `ScorecardWorkspace`, Reject with reason, and `decide_player_scorecard` call after the official card is approved. | 1 to 2 tasks, 1.5 to 2 days |
| 4 | Offline queue, browser checks and evidence | IndexedDB draft/queue for the player card, sync and retry tests, `scripts/verify-ui.mjs` checks for player submit and desk accept/reject, `docs/PLAN.md` and sprint board evidence. | 1 task, about 1 day |

Total: **4 to 6 tasks, about 5 to 6 working days** for one agent, depending on how much of the
player UI is split from the desk UI. The minimum usable slice is task 1 plus a thin version of
tasks 2 and 3 (about 3 to 4 days). If the owner decides that a desk confirmation may create official
evidence directly from a player card without a marked desk card, add 1 to 2 tasks and a confirmed
rule change (marker/second-person rule; see open decision 4 in
`docs/tasks/2026-11-08-player-live-scorecard.md:95-99`).

### Top 3 risks

1. **Owner decision on what "confirmed" means.** The current rules require a marker who is another
   active player (`20261035000000:185,473-492`) and one desk-checked card is enough on the event
   rule set (`src/lib/scoring/event-rules.ts:51-57`). If the owner expects one tap on a player card
   to make it count without creating a marked desk card, that changes a confirmed scoring rule and
   touches `scorecards`, `apply_canonical` and the engine. The minimal design keeps those rules and
   treats player intake as a queue source only. Confirm this before building task 1.
2. **Migration gate and live database state.** Schema and RLS changes need the owner's approval by
   name before they touch a real project (`AGENTS.md`; `docs/spec/IGCC_Tournament_Desk.md:386`). The
   new migration depends on the scoring schema being present; `scorecard_scans` is still missing on
   the live project (`docs/PLAN.md:125`). Until the new migration is approved and applied, the UI can
   only ship honest empty states and the migration tests can only read the SQL text.
3. **Privacy and queue integrity.** A wrong policy or an offline cache scoped to the wrong account
   could expose one player's card to another; duplicate or spam revisions could confuse the desk or
   waste event-day time. Mitigate with own-row plus staff-role RLS, no direct write grants, user-
   scoped IndexedDB cleared on sign-out, one pending revision per player and round, a revision cap,
   and an idempotent locked desk decision. Test the RLS posture in the migration test and with a
   disposable project after approval.
