-- Verified course holes for the golfer Course Explorer (read only).
--
-- APPROVED by the owner on 31 December 2026 by name:
-- supabase/migrations/20261231000100_public_course_holes.sql (design:
-- docs/tasks/2026-12-31-course-explorer.md, section 3.1). Applied to the local database only; the
-- owner applies it to the real project when it resumes.
--
-- ADDITIVE: one read-only security definer function. It creates or changes no table, column,
-- policy, index, trigger or type. Players and anonymous guests cannot read public.holes directly
-- (RLS is club-member only), so this is the one narrow read path for Course Explorer.
--
-- The function returns the course name and the 18 hole rows (number, par, stroke index) ONLY when
-- the selected event's tournaments.course_data_confirmed is true AND the course has exactly 18
-- valid holes: hole numbers 1..18 once each, par 3..6, stroke index 1..18 once each. Otherwise it
-- returns an unconfirmed payload with an empty hole list, confirmed false and no course name,
-- par or stroke index. It never returns yardages, maps, map markers, tee ratings, slopes, player
-- data or contact details.
--
-- Depends on 20261017000000_init.sql, 20261029000000_course_data_confirmed.sql and the public RPC
-- pattern in 20261110000100_public_release_enforcement.sql.

create or replace function public.public_course_holes(p_tournament uuid default null)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with selected as (
    select
      t.id,
      t.club_id,
      t.course_id,
      t.course_data_confirmed,
      c.name as course_name
    from public.tournaments t
    join public.courses c
      on c.id = t.course_id and c.club_id = t.club_id
    where p_tournament is null or t.id = p_tournament
    order by
      case when t.play_date >= current_date then 0 else 1 end,
      case when t.play_date >= current_date then t.play_date end asc nulls last,
      case when t.play_date < current_date then t.play_date end desc nulls last,
      t.created_at desc
    limit 1
  ),
  stats as (
    select
      s.id,
      count(h.number) as hole_count,
      count(distinct h.number) as number_count,
      count(distinct h.stroke_index) as stroke_index_count,
      coalesce(bool_and(h.number between 1 and 18), false) as numbers_ok,
      coalesce(bool_and(h.par between 3 and 6), false) as pars_ok,
      coalesce(bool_and(h.stroke_index between 1 and 18), false) as stroke_indexes_ok
    from selected s
    left join public.holes h
      on h.course_id = s.course_id and h.club_id = s.club_id
    group by s.id
  ),
  validated as (
    select
      s.id,
      s.club_id,
      s.course_id,
      s.course_data_confirmed,
      s.course_name,
      (
        st.hole_count = 18
        and st.number_count = 18
        and st.stroke_index_count = 18
        and st.numbers_ok
        and st.pars_ok
        and st.stroke_indexes_ok
      ) as holes_valid
    from selected s
    join stats st on st.id = s.id
  )
  select jsonb_build_object(
    'tournamentId', v.id,
    'courseName', case
      when v.course_data_confirmed and v.holes_valid then v.course_name
      else null
    end,
    'confirmed', coalesce(v.course_data_confirmed and v.holes_valid, false),
    'holes', case
      when v.course_data_confirmed and v.holes_valid then coalesce(
        (
          select jsonb_agg(
            jsonb_build_object(
              'number', h.number,
              'par', h.par,
              'strokeIndex', h.stroke_index
            )
            order by h.number
          )
          from public.holes h
          where h.course_id = v.course_id and h.club_id = v.club_id
        ),
        '[]'::jsonb
      )
      else '[]'::jsonb
    end
  )
  from validated v
  union all
  select jsonb_build_object(
    'tournamentId', null,
    'courseName', null,
    'confirmed', false,
    'holes', '[]'::jsonb
  )
  where not exists (select 1 from validated);
$$;

revoke all on function public.public_course_holes(uuid) from public;
grant execute on function public.public_course_holes(uuid) to anon, authenticated;

comment on function public.public_course_holes(uuid) is
  'Verified course name and the 18 hole par/stroke-index rows for one event (or the current event), only while the event confirms its course data and the holes are complete. Never returns yardages, maps or player data.';

-- Posture self-check -----------------------------------------------------------------------------

do $$
declare
  v_fn regprocedure := to_regprocedure('public.public_course_holes(uuid)');
  v_secdef boolean;
  v_config text[];
begin
  if v_fn is null then
    raise exception 'public_course_holes was not created';
  end if;
  select p.prosecdef, p.proconfig
  into v_secdef, v_config
  from pg_catalog.pg_proc p
  where p.oid = v_fn::oid;
  if v_secdef is not true then
    raise exception 'public_course_holes must be security definer';
  end if;
  if not exists (
    select 1
    from unnest(coalesce(v_config, array[]::text[])) c
    where c like 'search_path=%'
  ) then
    raise exception 'public_course_holes must set search_path';
  end if;
  if not has_function_privilege('anon', v_fn::oid, 'execute') then
    raise exception 'anon must be able to execute public_course_holes';
  end if;
  if not has_function_privilege('authenticated', v_fn::oid, 'execute') then
    raise exception 'authenticated must be able to execute public_course_holes';
  end if;
end;
$$;
