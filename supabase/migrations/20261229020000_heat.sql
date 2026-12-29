-- Heat (חריפות): what a player has shown they can do. The phone writes one event per finished
-- puzzle and per match; the server adds them up itself, and believes no event past what its
-- game could pay.

alter table krazy.saves drop constraint saves_kind_check;
alter table krazy.saves add constraint saves_kind_check check (kind in ('game', 'result', 'purchase', 'bonus', 'heat', 'doc', 'local'));
alter table krazy.profiles
  add column heat integer not null default 0 check (heat >= 0),
  add column week_heat integer not null default 0 check (week_heat >= 0);

/**
 * The heat of a player from `since` on. A puzzle's event needs its solved result, and pays up to
 * its level's best with the bonus for a new stage, plus ten for days in a row; a match needs a
 * finished match of theirs. A day of puzzles pays 300 in full and a tenth after that, so past 700
 * something is wrong.
 */
create function krazy.heat_of(u uuid, since bigint default 0) returns integer language sql stable set search_path = '' as $$
  with e as (
    select s.key, s.value, (s.value ->> 'at')::numeric as at, greatest(0, coalesce((s.value ->> 'points')::numeric, 0)) as points
    from krazy.saves s where s.user_id = u and s.kind = 'heat' and jsonb_typeof(s.value) = 'object'
      and jsonb_typeof(s.value -> 'points') = 'number' and jsonb_typeof(s.value -> 'at') = 'number'
  ), games as (
    select e.at, least(e.points, (array[25, 37, 55, 78, 108])[greatest(1, least(5, (r.value ->> 'difficulty')::int))]) as points
    from e join krazy.saves r on r.user_id = u and r.kind = 'result' and r.key = e.key and (r.value -> 'result' ->> 'solved') = 'true'
    where e.key not like 'duel:%' and e.at >= since
  ), days as (
    select least(700, sum(points)) as points from games group by floor(at / 86400000)
  ), matches as (
    select least(e.points, case when d.winner = u then 80 when d.winner is null then 15 else 5 end) as points
    from e join krazy.duels d on 'duel:' || d.id::text = e.key and d.status = 'done' and u in (d.host, d.guest)
    where e.at >= since
  )
  select (coalesce((select sum(points) from days), 0) + coalesce((select sum(points) from matches), 0))::int
$$;

create or replace function krazy.person(p krazy.profiles) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'name', p.username, 'stars', p.stars, 'solved', p.solved, 'streak', p.streak,
    'weekKey', p.week_key, 'weekStars', p.week_stars, 'heat', p.heat, 'weekHeat', p.week_heat, 'avatar', p.avatar, 'online', p.seen_at > now() - interval '70 seconds')
$$;

create or replace function public.kz_push(p_items jsonb, p_stats jsonb default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v uuid := krazy.me();
  week bigint;
begin
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 400 then raise exception 'too_many'; end if;
  perform pg_advisory_xact_lock(hashtextextended(v::text, 7));
  if (select count(*) from krazy.saves where user_id = v) > 40000 then raise exception 'full'; end if;
  insert into krazy.saves as s (user_id, kind, key, value, at)
    select v, i ->> 'kind', i ->> 'key', i -> 'value', (i ->> 'at')::bigint
    from jsonb_array_elements(p_items) i
    where length(i::text) < 400000
      -- City buildings and districts are bought through kz_city_start; a phone only brings them back.
      and not (i ->> 'kind' = 'purchase' and (i ->> 'key' like 'city:%' or i ->> 'key' like 'land:%'))
  on conflict (user_id, kind, key) do update set value = excluded.value, at = excluded.at, rev = nextval('krazy.saves_rev')
    where excluded.at > s.at;
  if p_stats is not null then
    -- When this week began on the phone; never more than eight days back.
    week := case when jsonb_typeof(p_stats -> 'weekStart') = 'number' then greatest((p_stats ->> 'weekStart')::numeric::bigint, (extract(epoch from now()) * 1000)::bigint - 691200000) end;
    update krazy.profiles set
      stars = greatest(0, least(coalesce((p_stats ->> 'stars')::int, stars), 10000000)),
      solved = greatest(0, least(coalesce((p_stats ->> 'solved')::int, solved), 1000000)),
      streak = greatest(0, least(coalesce((p_stats ->> 'streak')::int, streak), 100000)),
      week_key = left(coalesce(p_stats ->> 'weekKey', week_key), 12),
      week_stars = greatest(0, least(coalesce((p_stats ->> 'weekStars')::int, week_stars), 1000000)),
      -- Heat never goes down. A phone from before there was heat says nothing of the week.
      heat = case when week is null then heat else greatest(heat, krazy.heat_of(v)) end,
      week_heat = case when week is null then (case when left(coalesce(p_stats ->> 'weekKey', week_key), 12) = week_key then week_heat else 0 end) else krazy.heat_of(v, week) end,
      avatar = case when length((p_stats -> 'avatar')::text) < 2000 then p_stats -> 'avatar' else avatar end,
      seen_at = now()
    where id = v;
  end if;
  return jsonb_build_object('ok', true);
end $$;

revoke all on all functions in schema krazy from public, anon, authenticated;
