-- Krazyks between friends: seeing each other's shelf, and giving a double away. A shelf is read
-- from the player's own save, so there is nothing more to keep in step; a gift is one row that
-- both phones write into their own save once.
create table krazy.gifts (
  id uuid primary key default gen_random_uuid(),
  giver uuid not null references krazy.profiles (id) on delete cascade,
  taker uuid not null references krazy.profiles (id) on delete cascade,
  krazyk text not null check (krazyk ~ '^[a-z0-9]{2,12}:[0-5]$'),
  at timestamptz not null default now()
);
create index gifts_by_giver on krazy.gifts (giver, at);
create index gifts_by_taker on krazy.gifts (taker, at);
alter table krazy.gifts enable row level security;

/** The records that say who is on a shelf. Never coins, tries or tickets. */
create function krazy.shelf(p uuid) returns table (item text, at bigint) language sql stable set search_path = '' as $$
  select s.value ->> 'itemId', floor((s.value ->> 'at')::numeric)::bigint
  from krazy.saves s
  where s.user_id = p and s.kind = 'purchase' and jsonb_typeof(s.value) = 'object' and jsonb_typeof(s.value -> 'at') = 'number'
    and s.value ->> 'itemId' ~ '^(krazyk|brew|prize|melt|gave|got|shine):'
$$;

create function public.kz_shelf(p_friend uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v uuid := krazy.me();
begin
  if not krazy.are_friends(v, p_friend) then raise exception 'not_friends'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('itemId', item, 'at', at)), '[]'::jsonb) from krazy.shelf(p_friend));
end $$;

/** Gives one double. The giver keeps at least one, counting gifts their save has not heard of yet. */
create function public.kz_gift(p_friend uuid, p_krazyk text) returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare v uuid := krazy.me(); have int; fresh int; g uuid;
begin
  if not krazy.are_friends(v, p_friend) then raise exception 'not_friends'; end if;
  if coalesce(p_krazyk, '') !~ '^[a-z0-9]{2,12}:[0-5]$' then raise exception 'bad_krazyk'; end if;
  perform 1 from krazy.profiles where id = v for update;
  if (select count(*) from krazy.gifts where giver = v and at > now() - interval '1 day') >= 10 then raise exception 'too_many_gifts'; end if;
  select coalesce(sum(case when split_part(item, ':', 1) in ('melt', 'gave') then -1 else 1 end), 0) into have
    from (select distinct on (case when item ~ '^(gave|got):' then item else item || at::text || random()::text end) item from krazy.shelf(v)) s
    where split_part(item, ':', 1) <> 'shine' and split_part(item, ':', 2) || ':' || split_part(item, ':', 3) = p_krazyk;
  select count(*) into fresh from krazy.gifts x
    where x.giver = v and x.krazyk = p_krazyk and not exists (select 1 from krazy.shelf(v) s where s.item = 'gave:' || p_krazyk || ':' || x.id);
  if have - fresh < 2 then raise exception 'no_double'; end if;
  insert into krazy.gifts (giver, taker, krazyk) values (v, p_friend, p_krazyk) returning id into g;
  return g;
end $$;

/** The last weeks' gifts, given and got. */
create function public.kz_gifts() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v uuid := krazy.me();
begin
  return (select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'krazyk', g.krazyk, 'from', g.giver, 'name', p.username, 'mine', g.giver = v) order by g.at), '[]'::jsonb)
    from (select * from krazy.gifts where (giver = v or taker = v) and at > now() - interval '60 days' order by at desc limit 200) g
    join krazy.profiles p on p.id = g.giver);
end $$;

/**
 * What the closed city still held: wood, stone and building levels. Null when there never was one.
 * Only looks. `kz_city` founds a town for whoever has none, and clears their old purchases on the way.
 */
create function public.kz_city_stock() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('wood', c.wood, 'stone', c.stone,
    'levels', (select coalesce(jsonb_object_agg(b.kind, b.level), '{}'::jsonb) from krazy.city_buildings b where b.user_id = c.user_id))
  from krazy.cities c where c.user_id = krazy.me()
$$;

-- A phone still on an old version may open the city once more: founding it must not touch the arcade.
create or replace function krazy.city_open(cfg jsonb, u uuid, out t timestamptz) language plpgsql set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(u::text, 7));
  -- After the lock: a request that waited must not act in the past.
  t := clock_timestamp();
  if not exists (select 1 from krazy.cities where user_id = u) then
    with old as (
      delete from krazy.saves where user_id = u
        and ((kind = 'purchase' and key !~ '^(wear|furn|palette|plush|pack|claw|krazyk|brew|prize|melt|gave|got|shine|night|fun|won|perk):') or (kind = 'doc' and key in ('layout', 'requests')))
      returning user_id, kind, key, value, at)
    insert into krazy.city_before select * from old;
    insert into krazy.cities (user_id, wood, stone) values (u, (cfg #>> '{start,wood}')::int, (cfg #>> '{start,stone}')::int);
    insert into krazy.city_buildings (user_id, kind, level, since) values (u, 'hall', 1, t);
    perform krazy.city_spend(u, 'city:hall', 'hall', 0);
  end if;
  update krazy.cities set traded = 0, traded_on = krazy.city_day() where user_id = u and traded_on is distinct from krazy.city_day();
  perform krazy.city_settle(cfg, u, t);
end $$;

-- The first try at the claw, between the first game and signing up.
alter table krazy.funnel add column pulled_at timestamptz;
create or replace function public.kz_step(p_device uuid, p_step text, p_veteran boolean default false) returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if p_step not in ('open', 'play', 'pull', 'join') then raise exception 'bad_step'; end if;
  if not exists (select 1 from krazy.funnel where device = p_device) then
    -- Anyone can call this, so a day takes no more than so many new devices.
    if (select count(*) from krazy.funnel where opened_at > now() - interval '1 day') >= 1000 then return; end if;
    insert into krazy.funnel (device, veteran) values (p_device, coalesce(p_veteran, false)) on conflict do nothing;
  end if;
  update krazy.funnel f set
    played_at = case when p_step = 'play' then coalesce(f.played_at, now()) else f.played_at end,
    pulled_at = case when p_step = 'pull' then coalesce(f.pulled_at, now()) else f.pulled_at end,
    joined_at = case when p_step = 'join' then coalesce(f.joined_at, now()) else f.joined_at end,
    day2_at = case when x.days >= 1 then coalesce(f.day2_at, now()) else f.day2_at end,
    day7_at = case when x.days >= 6 then coalesce(f.day7_at, now()) else f.day7_at end
  from (select ((now() at time zone 'Asia/Jerusalem')::date - (g.opened_at at time zone 'Asia/Jerusalem')::date) as days from krazy.funnel g where g.device = p_device) x
  where f.device = p_device;
end $$;
create or replace view krazy.funnel_report with (security_invoker = true) as
  select date_trunc('week', opened_at at time zone 'Asia/Jerusalem')::date as week, count(*) as opened, count(played_at) as played,
    count(joined_at) as joined, count(day2_at) as back_next_day, count(day7_at) as back_after_a_week,
    count(*) filter (where pulled_at is not null) as pulled
  from krazy.funnel where not veteran group by 1 order by 1 desc;

/** The arcade, day by day: who came, what they did, and where coins went. */
create view krazy.arcade_report with (security_invoker = true) as
  with p as (
    select s.user_id, (to_timestamp((s.value ->> 'at')::numeric / 1000) at time zone 'Asia/Jerusalem')::date as day, split_part(s.value ->> 'itemId', ':', 1) as kind,
      split_part(s.value ->> 'itemId', ':', 3) as what, coalesce((s.value ->> 'coins')::numeric, 0) as coins
    from krazy.saves s where s.kind = 'purchase' and jsonb_typeof(s.value) = 'object' and jsonb_typeof(s.value -> 'at') = 'number'
  )
  select day, count(distinct user_id) filter (where kind = 'claw') as claw_players, count(*) filter (where kind = 'claw') as pulls,
    round(100.0 * count(*) filter (where kind = 'claw' and what = 'hold') / nullif(count(*) filter (where kind = 'claw'), 0)) as held_percent,
    count(*) filter (where kind = 'pack') as packs, count(*) filter (where kind = 'fun') as ticket_games, count(*) filter (where kind = 'gave') as gifts,
    sum(coins) filter (where kind = 'claw') as claw_coins, sum(coins) filter (where kind = 'fun') as ticket_coins, sum(coins) filter (where kind not in ('claw', 'fun')) as other_coins
  from p group by day order by day desc;

revoke all on all functions in schema krazy from public, anon, authenticated;
revoke all on function public.kz_shelf(uuid), public.kz_gift(uuid, text), public.kz_gifts(), public.kz_city_stock() from public, anon;
grant execute on function public.kz_shelf(uuid), public.kz_gift(uuid, text), public.kz_gifts(), public.kz_city_stock() to authenticated;
