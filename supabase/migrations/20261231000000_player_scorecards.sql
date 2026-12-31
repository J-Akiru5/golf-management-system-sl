-- Player-submitted scorecard intake.
--
-- APPROVED by the owner on 31 December 2026 by name:
-- supabase/migrations/20261231000000_player_scorecards.sql (design:
-- docs/tasks/2026-12-31-player-card-intake.md). Applied to the local database only; the owner
-- applies it to the real project when it resumes.
--
-- ADDITIVE: one new table, two select-only RLS policies and three security definer RPCs. It does
-- not change or replace any scoring table, policy or function. A personal player card is a queue
-- source for the desk, not official evidence: nothing here writes scorecards, scorecard_entries,
-- approved_hole_scores, round_results or round_publications, and the canonical engine never reads
-- this table. A desk-confirmed card always wins.
--
-- Depends on 20261017000000_init.sql, 20261019000000_staff_auth_audit.sql,
-- 20261023000000_player_portal.sql, 20261035000000_scoring_schema.sql and
-- 20261113000200_pickup_scores.sql.

-- 1. Table ---------------------------------------------------------------------------------------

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

create index player_scorecards_round_status on public.player_scorecards (round_id, status);
create index player_scorecards_player on public.player_scorecards (player_id, submitted_at desc);

comment on table public.player_scorecards is
  'Player-submitted personal scorecards. A desk queue source, never official scoring evidence.';

-- 2. Row level security: read only, own rows or club staff --------------------------------------
-- There is no insert, update or delete policy. Every write goes through the definer RPCs below.

alter table public.player_scorecards enable row level security;

revoke all on table public.player_scorecards from public, anon, authenticated;
grant select on table public.player_scorecards to authenticated;

create policy player_scorecards_own_read on public.player_scorecards
  for select to authenticated using (player_id = public.current_player_id());

create policy player_scorecards_staff_read on public.player_scorecards
  for select to authenticated using (public.has_club_role(club_id, array['owner', 'organizer', 'desk']));

-- 3. Player submit -------------------------------------------------------------------------------

create or replace function public.player_submit_scorecard(
  p_round uuid,
  p_capture_key text,
  p_holes jsonb,
  p_written_total smallint default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_club uuid;
  v_status text;
  v_stroke_min smallint;
  v_stroke_max smallint;
  v_course uuid;
  v_player uuid;
  v_player_club uuid;
  v_registration uuid;
  v_existing uuid;
  v_existing_round uuid;
  v_existing_status text;
  v_existing_revision smallint;
  v_max_revision smallint;
  v_revision smallint;
  v_id uuid;
  v_entry jsonb;
  v_hole smallint;
  v_strokes smallint;
  v_picked_up boolean;
  v_seen smallint[] := array[]::smallint[];
begin
  if v_uid is null then
    raise exception 'Sign in before submitting a scorecard' using errcode = '42501';
  end if;

  -- The player is the account's linked record, never an id supplied by the client.
  select p.id, p.club_id
  into v_player, v_player_club
  from public.players p
  where p.user_id = v_uid
  limit 1;

  if v_player is null then
    raise exception 'No club record is linked to this account' using errcode = 'P0002';
  end if;

  -- Round, course and limits. The round row lock serialises revisions for this round.
  select r.club_id, r.status, r.stroke_min, r.stroke_max, t.course_id
  into v_club, v_status, v_stroke_min, v_stroke_max, v_course
  from public.competition_rounds r
  join public.tournaments t on t.id = r.tournament_id and t.club_id = r.club_id
  where r.id = p_round
  for update of r;

  if v_club is null then
    raise exception 'Round not found' using errcode = 'P0002';
  end if;
  if v_player_club <> v_club then
    raise exception 'You are not entered in this round' using errcode = '42501';
  end if;
  if v_status not in ('open', 'scoring', 'provisional') then
    raise exception 'The round is not accepting scorecards' using errcode = '23514';
  end if;

  -- An active entry through the player's own registration.
  select re.registration_id
  into v_registration
  from public.round_entries re
  join public.registrations reg on reg.id = re.registration_id and reg.club_id = re.club_id
  where re.round_id = p_round
    and re.club_id = v_club
    and re.status = 'active'
    and reg.player_id = v_player
    and reg.club_id = v_club
  limit 1;

  if v_registration is null then
    raise exception 'Only an active player in this round can submit a scorecard'
      using errcode = '42501';
  end if;

  if p_capture_key is null or btrim(p_capture_key) = ''
     or char_length(p_capture_key) > 80 then
    raise exception 'A capture key of 1 to 80 characters is required' using errcode = '22023';
  end if;

  -- Idempotency: a retry with the same key returns the existing row and writes nothing.
  select ps.id, ps.round_id, ps.status, ps.revision
  into v_existing, v_existing_round, v_existing_status, v_existing_revision
  from public.player_scorecards ps
  where ps.player_id = v_player and ps.capture_key = p_capture_key;

  if v_existing is not null then
    if v_existing_round <> p_round then
      raise exception 'capture_key_reused: the capture key belongs to another round'
        using errcode = '23505';
    end if;
    return jsonb_build_object(
      'id', v_existing,
      'status', v_existing_status,
      'revision', v_existing_revision
    );
  end if;

  if p_holes is null or jsonb_typeof(p_holes) <> 'array' or jsonb_array_length(p_holes) = 0 then
    raise exception 'The card needs at least one hole entry' using errcode = '22023';
  end if;
  if p_written_total is not null and p_written_total <= 0 then
    raise exception 'The written total must be a positive number' using errcode = '22023';
  end if;

  -- Card shape and hole rules.
  for v_entry in select value from jsonb_array_elements(p_holes)
  loop
    if jsonb_typeof(v_entry) <> 'object' then
      raise exception 'Every hole entry must be an object' using errcode = '22023';
    end if;
    if not (v_entry ? 'hole') or not (v_entry ? 'strokes') or not (v_entry ? 'pickedUp') then
      raise exception 'Every hole entry needs hole, strokes and pickedUp'
        using errcode = '22023';
    end if;
    if (v_entry - 'hole' - 'strokes' - 'pickedUp') <> '{}'::jsonb then
      raise exception 'A hole entry has an unknown field' using errcode = '22023';
    end if;

    if jsonb_typeof(v_entry -> 'hole') <> 'number'
       or (v_entry ->> 'hole') !~ '^[0-9]{1,3}$' then
      raise exception 'A hole entry needs a whole hole number' using errcode = '22023';
    end if;
    if jsonb_typeof(v_entry -> 'pickedUp') <> 'boolean' then
      raise exception 'pickedUp must be true or false' using errcode = '22023';
    end if;

    v_hole := (v_entry ->> 'hole')::smallint;
    v_picked_up := (v_entry ->> 'pickedUp')::boolean;

    if jsonb_typeof(v_entry -> 'strokes') = 'null' then
      v_strokes := null;
    elsif jsonb_typeof(v_entry -> 'strokes') = 'number'
          and (v_entry ->> 'strokes') ~ '^[0-9]{1,3}$' then
      v_strokes := (v_entry ->> 'strokes')::smallint;
    else
      raise exception 'strokes must be a whole number or null' using errcode = '22023';
    end if;

    if v_hole = any(v_seen) then
      raise exception 'Hole % appears more than once', v_hole using errcode = '22023';
    end if;
    v_seen := array_append(v_seen, v_hole);

    if not exists (
      select 1
      from public.holes h
      where h.course_id = v_course and h.club_id = v_club and h.number = v_hole
    ) then
      raise exception 'Hole % is not part of this course', v_hole using errcode = '23503';
    end if;

    if v_picked_up then
      if v_strokes is not null then
        raise exception 'A picked-up hole has no stroke count' using errcode = '23514';
      end if;
    else
      if v_strokes is null then
        raise exception 'Hole % needs a stroke count or a pick-up', v_hole
          using errcode = '23514';
      end if;
      if v_strokes < v_stroke_min or v_strokes > v_stroke_max then
        raise exception 'Hole % score is outside the round limits (% to %)',
          v_hole, v_stroke_min, v_stroke_max using errcode = '23514';
      end if;
    end if;
  end loop;

  -- Cap revisions per player per round so a client cannot flood the queue.
  select coalesce(max(ps.revision), 0)
  into v_max_revision
  from public.player_scorecards ps
  where ps.round_id = p_round and ps.player_id = v_player;

  if v_max_revision >= 10 then
    raise exception 'revision_cap_reached: at most 10 submissions per round'
      using errcode = '23514';
  end if;
  v_revision := v_max_revision + 1;

  -- At most one pending row per player and round; earlier pending rows stay as history.
  update public.player_scorecards
  set status = 'superseded'
  where round_id = p_round and player_id = v_player and status = 'pending';

  insert into public.player_scorecards
    (club_id, round_id, registration_id, player_id, revision, status, capture_key, holes,
     written_total, submitted_by)
  values
    (v_club, p_round, v_registration, v_player, v_revision, 'pending', p_capture_key, p_holes,
     p_written_total, v_uid)
  returning id into v_id;

  insert into public.scoring_audit
    (club_id, round_id, entity, entity_id, action, actor_id, reason, after)
  values
    (v_club, p_round, 'player_scorecard', v_id, 'submitted', v_uid, null,
     jsonb_build_object(
       'playerId', v_player,
       'revision', v_revision,
       'captureKey', p_capture_key,
       'holeCount', jsonb_array_length(p_holes),
       'writtenTotal', p_written_total
     ));

  return jsonb_build_object('id', v_id, 'status', 'pending', 'revision', v_revision);
end;
$$;

revoke all on function public.player_submit_scorecard(uuid, text, jsonb, smallint)
  from public, anon;
grant execute on function public.player_submit_scorecard(uuid, text, jsonb, smallint)
  to authenticated;

-- 4. Player own submissions ----------------------------------------------------------------------
-- Latest revision per round for the caller only. More than one round can appear; older revisions
-- of the same round are history and are not returned here.

create or replace function public.player_own_scorecards()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with latest as (
    select distinct on (ps.round_id)
      ps.club_id,
      ps.round_id,
      ps.id,
      ps.revision,
      ps.status,
      ps.capture_key,
      ps.holes,
      ps.written_total,
      ps.submitted_at,
      ps.decided_at,
      ps.decision_reason,
      ps.accepted_scorecard_id
    from public.player_scorecards ps
    where ps.player_id = (select public.current_player_id())
    order by ps.round_id, ps.revision desc
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', l.id,
        'clubId', l.club_id,
        'roundId', l.round_id,
        'dayNumber', r.day_number,
        'playDate', r.play_date,
        'revision', l.revision,
        'status', l.status,
        'captureKey', l.capture_key,
        'holes', l.holes,
        'writtenTotal', l.written_total,
        'submittedAt', l.submitted_at,
        'decidedAt', l.decided_at,
        'decisionReason', l.decision_reason,
        'acceptedScorecardId', l.accepted_scorecard_id
      )
      order by l.submitted_at desc, l.round_id
    ),
    '[]'::jsonb
  )
  from latest l
  join public.competition_rounds r on r.id = l.round_id and r.club_id = l.club_id;
$$;

revoke all on function public.player_own_scorecards() from public, anon;
grant execute on function public.player_own_scorecards() to authenticated;

-- 5. Desk decision -------------------------------------------------------------------------------
-- Staff only, row-locked, pending -> accepted/rejected only. Acceptance links an already approved
-- desk card for the same club, round and player and never copies the player's holes anywhere.

create or replace function public.decide_player_scorecard(
  p_submission uuid,
  p_decision text,
  p_reason text default null,
  p_scorecard uuid default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_club uuid;
  v_round uuid;
  v_player uuid;
  v_revision smallint;
  v_status text;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if v_uid is null then
    raise exception 'Sign in before deciding a player scorecard' using errcode = '42501';
  end if;

  select ps.club_id, ps.round_id, ps.player_id, ps.revision, ps.status
  into v_club, v_round, v_player, v_revision, v_status
  from public.player_scorecards ps
  where ps.id = p_submission
  for update;

  if v_club is null then
    raise exception 'Submission not found' using errcode = 'P0002';
  end if;
  if not public.has_club_role(v_club, array['owner', 'organizer', 'desk']) then
    raise exception 'Only club staff can decide a player scorecard' using errcode = '42501';
  end if;
  if v_status <> 'pending' then
    raise exception 'Only a pending submission can be decided' using errcode = '23514';
  end if;
  if p_decision is null or p_decision not in ('accepted', 'rejected') then
    raise exception 'The decision must be accepted or rejected' using errcode = '22023';
  end if;

  if p_decision = 'rejected' then
    if v_reason is null or char_length(v_reason) < 3 then
      raise exception 'A rejection needs a reason of at least 3 characters'
        using errcode = '22023';
    end if;
    if p_scorecard is not null then
      raise exception 'A rejection cannot link a scorecard' using errcode = '22023';
    end if;

    update public.player_scorecards
    set status = 'rejected',
        decided_by = v_uid,
        decided_at = now(),
        decision_reason = v_reason,
        accepted_scorecard_id = null
    where id = p_submission;

    insert into public.scoring_audit
      (club_id, round_id, entity, entity_id, action, actor_id, reason, after)
    values
      (v_club, v_round, 'player_scorecard', p_submission, 'rejected', v_uid, v_reason,
       jsonb_build_object(
         'playerId', v_player,
         'revision', v_revision,
         'scorecardId', null
       ));
    return;
  end if;

  -- Accepted: the desk card must already exist and be approved for the same player and round.
  if v_reason is not null then
    raise exception 'An acceptance takes no reason' using errcode = '22023';
  end if;
  if p_scorecard is null then
    raise exception 'An acceptance needs the approved desk scorecard' using errcode = '22023';
  end if;
  if not exists (
    select 1
    from public.scorecards s
    where s.id = p_scorecard
      and s.club_id = v_club
      and s.round_id = v_round
      and s.player_id = v_player
      and s.status = 'approved'
  ) then
    raise exception 'The linked scorecard must be an approved card for the same player and round'
      using errcode = '23514';
  end if;

  update public.player_scorecards
  set status = 'accepted',
      decided_by = v_uid,
      decided_at = now(),
      decision_reason = null,
      accepted_scorecard_id = p_scorecard
  where id = p_submission;

  insert into public.scoring_audit
    (club_id, round_id, entity, entity_id, action, actor_id, reason, after)
  values
    (v_club, v_round, 'player_scorecard', p_submission, 'accepted', v_uid, null,
     jsonb_build_object(
       'playerId', v_player,
       'revision', v_revision,
       'scorecardId', p_scorecard
     ));
end;
$$;

revoke all on function public.decide_player_scorecard(uuid, text, text, uuid) from public, anon;
grant execute on function public.decide_player_scorecard(uuid, text, text, uuid) to authenticated;

-- 6. Posture self-check --------------------------------------------------------------------------

do $$
declare
  v_table oid := to_regclass('public.player_scorecards');
  v_fn regprocedure;
  v_secdef boolean;
begin
  if v_table is null then
    raise exception 'player_scorecards was not created';
  end if;
  if not (select c.relrowsecurity from pg_catalog.pg_class c where c.oid = v_table) then
    raise exception 'player_scorecards must have row level security enabled';
  end if;
  if (select count(*) from pg_catalog.pg_policy p where p.polrelid = v_table) <> 2 then
    raise exception 'player_scorecards must have exactly two select policies';
  end if;
  if exists (
    select 1
    from pg_catalog.pg_policy p
    where p.polrelid = v_table and p.polcmd <> 'r'
  ) then
    raise exception 'player_scorecards must not have a write policy';
  end if;
  if has_table_privilege('anon', v_table, 'select')
     or has_table_privilege('anon', v_table, 'insert')
     or has_table_privilege('anon', v_table, 'update')
     or has_table_privilege('anon', v_table, 'delete') then
    raise exception 'anon must not have any privilege on player_scorecards';
  end if;
  if not has_table_privilege('authenticated', v_table, 'select')
     or has_table_privilege('authenticated', v_table, 'insert')
     or has_table_privilege('authenticated', v_table, 'update')
     or has_table_privilege('authenticated', v_table, 'delete') then
    raise exception 'authenticated must have select only on player_scorecards';
  end if;

  foreach v_fn in array array[
    to_regprocedure('public.player_submit_scorecard(uuid, text, jsonb, smallint)'),
    to_regprocedure('public.player_own_scorecards()'),
    to_regprocedure('public.decide_player_scorecard(uuid, text, text, uuid)')
  ] loop
    if v_fn is null then
      raise exception 'A player scorecard function was not created';
    end if;
    select p.prosecdef into v_secdef from pg_catalog.pg_proc p where p.oid = v_fn::oid;
    if v_secdef is not true then
      raise exception 'Player scorecard functions must be security definer';
    end if;
    if not has_function_privilege('authenticated', v_fn::oid, 'execute') then
      raise exception 'authenticated must be able to execute %', v_fn;
    end if;
    if has_function_privilege('anon', v_fn::oid, 'execute') then
      raise exception 'anon must not be able to execute %', v_fn;
    end if;
  end loop;
end;
$$;
