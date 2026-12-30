-- Visiting a friend's arcade, the weeks that were, and no trace of betting.

/** A friend's own arcade, as their phone last wrote it. Nothing about coins. */
create function public.kz_room(p_friend uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v uuid := krazy.me();
begin
  if not krazy.are_friends(v, p_friend) then raise exception 'not_friends'; end if;
  return (select s.value from krazy.saves s where s.user_id = p_friend and s.kind = 'local' and s.key = 'krazy.room.card' and length(s.value::text) < 60000);
end $$;

-- A week's heat is kept when the next one begins, so its place among friends can still be told.
create table krazy.weeks (
  user_id uuid not null references krazy.profiles (id) on delete cascade,
  week_key text not null check (week_key ~ '^\d{4}-\d{2}-\d{2}$'),
  heat integer not null check (heat > 0),
  primary key (user_id, week_key)
);
alter table krazy.weeks enable row level security;
revoke all on krazy.weeks from public, anon, authenticated;

create function krazy.keep_week() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.week_heat > 0 and old.week_key ~ '^\d{4}-\d{2}-\d{2}$' then
    insert into krazy.weeks as w (user_id, week_key, heat) values (old.id, old.week_key, old.week_heat)
      on conflict (user_id, week_key) do update set heat = greatest(w.heat, excluded.heat);
  end if;
  return new;
end $$;
create trigger keep_week before update on krazy.profiles for each row when (old.week_key is distinct from new.week_key) execute function krazy.keep_week();
revoke all on function krazy.keep_week() from public, anon, authenticated;

/** The last weeks of mine and of my friends, the one each is in now included. */
create function public.kz_weeks() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v uuid := krazy.me();
begin
  return (
    with who as (select p.* from krazy.profiles p where p.id = v or krazy.are_friends(v, p.id)),
    all_ as (
      select w.user_id as id, w.week_key as week, w.heat from krazy.weeks w join who on who.id = w.user_id
      union all select who.id, who.week_key, who.week_heat from who where who.week_heat > 0 and who.week_key ~ '^\d{4}-\d{2}-\d{2}$'
    ), best as (select id, week, max(heat) as heat from all_ where week > to_char(now() - interval '100 days', 'YYYY-MM-DD') group by id, week)
    select coalesce(jsonb_agg(jsonb_build_object('id', id, 'week', week, 'heat', heat) order by week, id), '[]'::jsonb) from best);
end $$;

revoke all on function public.kz_room(uuid), public.kz_weeks() from public, anon;
grant execute on function public.kz_room(uuid), public.kz_weeks() to authenticated;

-- There are no bets between players in any way of playing. The app stopped asking for these in 7.0.
drop function public.kz_bet(uuid, int);
drop function public.kz_bet_take(uuid);
drop function public.kz_bets();
