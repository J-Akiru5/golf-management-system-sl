-- Unfreeze the handicap snapshot while the event is still running.
--
-- NOT APPLIED. The owner must approve it by name and apply it, like the other scoring migrations.
--
-- Why it exists. `handicap_snapshots` has a guard that refuses every update or delete once a round
-- leaves draft or open, and the desk's own card path is refused by it: `save_card_handicap_snapshot`
-- upserts the snapshot, so editing the HDCP box on a played card answers "A handicap snapshot is
-- frozen once scoring starts". Only `correct_handicap_snapshot` can write through the guard, and only
-- for an owner or organizer, which leaves the desk unable to take a last-minute correction on a card
-- they are already holding.
--
-- What changes. Only the body of `public.handicap_snapshot_guard()` is replaced. The freeze now
-- applies to a final round only. Every round that is still live (draft, open, scoring, provisional)
-- accepts the correction from the existing functions, and each of those functions still writes its
-- own audit row: `correct_handicap_snapshot` writes `scoring_audit` with the previous and new figures,
-- and `save_card_handicap_snapshot` writes `scoring_audit` with the card figure and the resulting
-- playing handicap. A final round stays locked, and the bypass setting
-- `teeline.allow_frozen_snapshot` still lifts that lock for the correction function.
--
-- What does not change. No table, column, constraint, policy, grant, index or data is touched, and
-- no trigger is created, dropped or disabled. The function stays a security definer with an empty
-- search path.
--
-- Applying it does not correct anything by itself. It only lets the desk save a handicap on a live
-- card; the player's result is recalculated by the card save or by Correct handicap, and the round is
-- republished as usual.

create or replace function public.handicap_snapshot_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- A final round is the only one that stays frozen. Before that, a last-minute correction is allowed
  -- and is recorded by whichever function writes the snapshot.
  if exists (
    select 1 from public.competition_rounds r
    where r.id = old.round_id and r.club_id = old.club_id
      and r.status = 'final'
  ) and coalesce(current_setting('teeline.allow_frozen_snapshot', true), 'off') <> 'on' then
    raise exception 'A handicap snapshot is frozen once the round is final'
      using errcode = '23514';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

revoke all on function public.handicap_snapshot_guard() from public, anon, authenticated;
