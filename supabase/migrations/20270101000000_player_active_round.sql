-- Player active round read for the signed-in player's own event and playing day.
--
-- APPROVED by the owner on 1 January 2027 by name for a database function change exposing the
-- signed-in player's own active round id so first-time card entry works (owner: "I approve").
-- supabase/migrations/20270101000000_player_active_round.sql.
-- No table, column, policy or row level security change is made; only this new function.
-- Applied to the local database only once the local stack is available; the owner applies it to
-- the real project when it resumes.
--
-- ADDITIVE: one read-only security definer function. It creates or changes no table, column,
-- policy, index, trigger, type, grant on another object or existing function.
--
-- Why: player_portal_entries() only carries a round id for rounds with a publication snapshot, and
-- competition_rounds is not readable by players. A registered player whose round is open but not
-- yet published has no readable round id, so first-time personal card entry stops at "not open for
-- card entry yet". This function returns only the caller's own round id for one tournament and
-- playing day once their registration is confirmed and the draw is published.
--
-- The caller is resolved only from auth.uid() through public.players.user_id, the same link as
-- current_player_id() and player_portal_entries(). The round is matched by tournament, club, day
-- number and open/scoring/provisional status. No player id, name, contact, photo, handicap, score
-- or other player's row is exposed or accepted as an argument.
--
-- Depends on 20261017000000_init.sql, 20261023000000_player_portal.sql, 20261035000000_scoring_schema.sql
-- and 20261231000000_player_scorecards.sql.

create or replace function public.player_active_round(
  p_tournament uuid,
  p_day_number smallint
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_round_id uuid;
  v_status text;
  v_day_number smallint;
  v_play_date date;
begin
  if p_day_number is null or p_day_number < 1 or p_day_number > 14 then
    raise exception 'The playing day must be between 1 and 14' using errcode = '22023';
  end if;

  -- An unlinked or signed-out caller gets no round, never someone else's.
  if v_uid is null or p_tournament is null then
    return null;
  end if;

  select cr.id, cr.status, cr.day_number, cr.play_date
  into v_round_id, v_status, v_day_number, v_play_date
  from public.players p
  join public.registrations reg
    on reg.player_id = p.id
   and reg.club_id = p.club_id
  join public.tournaments t
    on t.id = reg.tournament_id
   and t.club_id = reg.club_id
  join public.competition_rounds cr
    on cr.tournament_id = t.id
   and cr.club_id = t.club_id
  where p.user_id = v_uid
    and reg.tournament_id = p_tournament
    and reg.status = 'ok'
    and t.id = p_tournament
    and t.published
    and t.published_snapshot is not null
    and cr.day_number = p_day_number
    and cr.status in ('open', 'scoring', 'provisional')
  limit 1;

  if v_round_id is null then
    return null;
  end if;

  return jsonb_build_object(
    'roundId', v_round_id,
    'status', v_status,
    'dayNumber', v_day_number,
    'playDate', v_play_date
  );
end;
$$;

revoke all on function public.player_active_round(uuid, smallint) from public, anon;
grant execute on function public.player_active_round(uuid, smallint) to authenticated;

comment on function public.player_active_round(uuid, smallint) is
  'The signed-in player''s own round id for one published event and playing day, only while their registration is confirmed and the round is open, scoring or provisional. Returns null when unlinked or not found; never returns another player''s round or private data.';

-- Posture self-check -----------------------------------------------------------------------------

do $$
declare
  v_fn regprocedure := to_regprocedure('public.player_active_round(uuid, smallint)');
  v_secdef boolean;
  v_config text[];
begin
  if v_fn is null then
    raise exception 'player_active_round was not created';
  end if;
  select p.prosecdef, p.proconfig
  into v_secdef, v_config
  from pg_catalog.pg_proc p
  where p.oid = v_fn::oid;
  if v_secdef is not true then
    raise exception 'player_active_round must be security definer';
  end if;
  if not exists (
    select 1
    from unnest(coalesce(v_config, array[]::text[])) c
    where c like 'search_path=%'
  ) then
    raise exception 'player_active_round must set search_path';
  end if;
  if not has_function_privilege('authenticated', v_fn::oid, 'execute') then
    raise exception 'authenticated must be able to execute player_active_round';
  end if;
  if has_function_privilege('anon', v_fn::oid, 'execute') then
    raise exception 'anon must not be able to execute player_active_round';
  end if;
end;
$$;
