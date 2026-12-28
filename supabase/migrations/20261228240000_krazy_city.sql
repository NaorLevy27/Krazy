-- Krazy City: wood and stone made over time, buildings and districts that take stars,
-- materials, a worker and time. Everything that moves a balance happens here, in one
-- transaction under the player's own lock, by this server's clock. The app only names what it
-- wants; prices, rates and times come from krazy.city_config. The rules are the same as in
-- packages/economy/src/cityEngine.ts, and a test there runs both side by side.
--
-- There is one star balance: what the games paid (krazy.saves), less every purchase. The
-- city's spending is written as purchases too, so the app's own wallet shows it.

create table krazy.city_config (
  version integer primary key,
  data jsonb not null,
  created_at timestamptz not null default now()
);

create table krazy.cities (
  user_id uuid primary key references krazy.profiles (id) on delete cascade,
  wood integer not null check (wood >= 0),
  stone integer not null check (stone >= 0),
  land integer not null default 0 check (land >= 0),
  traded integer not null default 0 check (traded >= 0),
  traded_on date,
  created_at timestamptz not null default now()
);

create table krazy.city_buildings (
  user_id uuid not null references krazy.cities (user_id) on delete cascade,
  kind text not null,
  level integer not null check (level > 0),
  stored numeric not null default 0 check (stored >= 0),
  since timestamptz not null,
  primary key (user_id, kind)
);

-- Work under way, and what was finished: the log a weekly city ranking can be counted from.
create table krazy.city_jobs (
  user_id uuid not null references krazy.cities (user_id) on delete cascade,
  target text not null,
  level integer not null,
  start_at timestamptz not null,
  end_at timestamptz not null,
  done_at timestamptz,
  told boolean not null default false,
  primary key (user_id, target, level),
  check (end_at >= start_at)
);
create unique index city_jobs_one_at_a_time on krazy.city_jobs (user_id, target) where done_at is null;
create index city_jobs_to_tell on krazy.city_jobs (end_at) where not told;

create table krazy.city_gifts (
  user_id uuid not null references krazy.cities (user_id) on delete cascade,
  id text not null check (length(id) <= 120),
  kind text not null,
  wood integer not null,
  stone integer not null,
  day date not null,
  primary key (user_id, id)
);

-- What the city was before this one, as it stood when each player's new city was founded.
create table krazy.city_before (
  user_id uuid not null references krazy.profiles (id) on delete cascade,
  kind text not null,
  key text not null,
  value jsonb,
  at bigint not null,
  primary key (user_id, kind, key)
);

alter table krazy.city_before enable row level security;
alter table krazy.city_config enable row level security;
alter table krazy.cities enable row level security;
alter table krazy.city_buildings enable row level security;
alter table krazy.city_jobs enable row level security;
alter table krazy.city_gifts enable row level security;

insert into krazy.city_config (version, data) values (1, $city$
{"version":1,"start":{"wood":60,"stone":30},"fillHours":12,"bonus":[{"from":1,"percent":15},{"from":0.5,"percent":10}],"baseStorage":200,"landStorage":40,"baseWorkers":1,"buildings":{"hall":{"name":"בית העירייה","blurb":"הלב של העיר. כל רמה פותחת מבנים, שכונות ושדרוגים חדשים","type":"hall","levels":[{"stars":0,"wood":0,"stone":0,"minutes":0,"hall":0},{"stars":18,"wood":110,"stone":60,"minutes":60,"hall":1,"needs":{"mill":1,"quarry":1,"warehouse":1}},{"stars":28,"wood":340,"stone":220,"minutes":360,"hall":2,"needs":{"mill":2,"quarry":2,"warehouse":2,"builders":1}},{"stars":55,"wood":900,"stone":640,"minutes":960,"hall":3,"needs":{"mill":3,"quarry":3,"warehouse":3,"workshop":2}},{"stars":105,"wood":1850,"stone":1350,"minutes":1800,"hall":4,"needs":{"mill":4,"quarry":4,"warehouse":4,"workshop":3,"market":2}}]},"mill":{"name":"המנסרה","blurb":"מנסרת עצים בלי הפסקה, גם כשלא כאן","type":"producer","makes":"wood","levels":[{"stars":5,"wood":20,"stone":0,"minutes":1,"hall":1},{"stars":7,"wood":60,"stone":35,"minutes":30,"hall":1},{"stars":12,"wood":200,"stone":120,"minutes":180,"hall":2},{"stars":22,"wood":520,"stone":340,"minutes":480,"hall":3},{"stars":45,"wood":1150,"stone":800,"minutes":960,"hall":4}],"gives":[10,15,22,30,40]},"quarry":{"name":"המחצבה","blurb":"חוצבת אבן ביום ובלילה","type":"producer","makes":"stone","levels":[{"stars":6,"wood":30,"stone":0,"minutes":5,"hall":1},{"stars":8,"wood":80,"stone":25,"minutes":45,"hall":1},{"stars":14,"wood":240,"stone":100,"minutes":210,"hall":2},{"stars":24,"wood":600,"stone":280,"minutes":540,"hall":3},{"stars":50,"wood":1300,"stone":680,"minutes":1080,"hall":4}],"gives":[6,9,13,18,24]},"warehouse":{"name":"המחסן","blurb":"ככל שהוא גדול יותר, יש מקום ליותר עץ ואבן","type":"storage","levels":[{"stars":5,"wood":50,"stone":20,"minutes":10,"hall":1},{"stars":8,"wood":120,"stone":70,"minutes":60,"hall":1},{"stars":14,"wood":360,"stone":250,"minutes":240,"hall":2},{"stars":26,"wood":880,"stone":620,"minutes":600,"hall":3},{"stars":50,"wood":1750,"stone":1300,"minutes":1200,"hall":4}],"gives":[400,700,1200,2000,3200]},"builders":{"name":"בית הבנאים","blurb":"עוד פועל, ועוד בנייה באותו זמן","type":"workers","levels":[{"stars":14,"wood":120,"stone":80,"minutes":90,"hall":2},{"stars":50,"wood":1000,"stone":720,"minutes":840,"hall":4}],"gives":[2,3]},"workshop":{"name":"הסדנה","blurb":"כלים טובים יותר למנסרה ולמחצבה","type":"boost","levels":[{"stars":10,"wood":140,"stone":90,"minutes":120,"hall":2},{"stars":16,"wood":300,"stone":200,"minutes":240,"hall":2},{"stars":28,"wood":680,"stone":480,"minutes":540,"hall":3},{"stars":55,"wood":1350,"stone":950,"minutes":960,"hall":4}],"gives":[5,10,16,24]},"market":{"name":"השוק","blurb":"מחליפים עץ באבן, ואבן בעץ","type":"market","levels":[{"stars":18,"wood":360,"stone":270,"minutes":300,"hall":3},{"stars":28,"wood":640,"stone":460,"minutes":480,"hall":3},{"stars":50,"wood":1150,"stone":850,"minutes":840,"hall":4}],"gives":[80,160,280],"rate":[0.6,0.7,0.8]},"library":{"name":"הספרייה","blurb":"אלף סיפורים על המדף","type":"special","levels":[{"stars":12,"wood":200,"stone":130,"minutes":180,"hall":2},{"stars":14,"wood":260,"stone":169,"minutes":270,"hall":3},{"stars":18,"wood":320,"stone":208,"minutes":360,"hall":5}],"gives":[2,3,5]},"clock-tower":{"name":"מגדל השעון","blurb":"תמיד בזמן","type":"special","levels":[{"stars":18,"wood":380,"stone":330,"minutes":300,"hall":3},{"stars":22,"wood":494,"stone":429,"minutes":450,"hall":4},{"stars":27,"wood":608,"stone":528,"minutes":600,"hall":5}],"gives":[2,3,5]},"museum":{"name":"המוזיאון","blurb":"כל ההישגים, השיאים והאוספים","type":"special","levels":[{"stars":24,"wood":480,"stone":400,"minutes":420,"hall":3},{"stars":29,"wood":624,"stone":520,"minutes":630,"hall":4},{"stars":36,"wood":768,"stone":640,"minutes":840,"hall":5}],"gives":[2,3,5]},"tree-house":{"name":"בית העץ","blurb":"מקום סודי למעלה","type":"special","levels":[{"stars":20,"wood":520,"stone":200,"minutes":300,"hall":3},{"stars":24,"wood":676,"stone":260,"minutes":450,"hall":4},{"stars":30,"wood":832,"stone":320,"minutes":600,"hall":5}],"gives":[2,3,5]},"arcade":{"name":"הארקייד","blurb":"אורות, צלילים ומכונות משחק","type":"special","levels":[{"stars":36,"wood":950,"stone":720,"minutes":600,"hall":4},{"stars":43,"wood":1235,"stone":936,"minutes":900,"hall":5},{"stars":54,"wood":1520,"stone":1152,"minutes":1200,"hall":5}],"gives":[2,3,5]},"lighthouse":{"name":"המגדלור","blurb":"תמיד מוצא את הדרך הביתה","type":"special","levels":[{"stars":40,"wood":850,"stone":870,"minutes":720,"hall":4},{"stars":48,"wood":1105,"stone":1131,"minutes":1080,"hall":5},{"stars":60,"wood":1360,"stone":1392,"minutes":1440,"hall":5}],"gives":[2,3,5]},"observatory":{"name":"מצפה הכוכבים","blurb":"מכאן רואים כמה רחוק הגעת","type":"special","levels":[{"stars":70,"wood":1450,"stone":1300,"minutes":1080,"hall":5},{"stars":84,"wood":1885,"stone":1690,"minutes":1620,"hall":5},{"stars":105,"wood":2320,"stone":2080,"minutes":2160,"hall":5}],"gives":[2,3,5]},"hill-house":{"name":"הבית על הגבעה","blurb":"מהגבעה רואים את כל העיר","type":"special","levels":[{"stars":100,"wood":1900,"stone":1550,"minutes":1440,"hall":5},{"stars":120,"wood":2470,"stone":2015,"minutes":2160,"hall":5},{"stars":150,"wood":3040,"stone":2480,"minutes":2880,"hall":5}],"gives":[2,3,5]}},"land":[{"stars":12,"wood":180,"stone":100,"minutes":120,"hall":2},{"stars":20,"wood":380,"stone":250,"minutes":300,"hall":3},{"stars":28,"wood":540,"stone":380,"minutes":480,"hall":3},{"stars":38,"wood":850,"stone":600,"minutes":720,"hall":4},{"stars":46,"wood":1000,"stone":740,"minutes":720,"hall":4},{"stars":56,"wood":1250,"stone":900,"minutes":840,"hall":5}],"landStep":{"stars":8,"wood":70,"stone":50,"minutes":30},"gifts":{"request":{"wood":12,"stone":8,"perDay":3},"collection":{"wood":80,"stone":60,"ids":["garden","street","beach","landmarks","rare","home","plush","hats"]},"birthday":{"wood":150,"stone":150},"wheel":[{"wood":15,"stone":0,"item":false,"weight":26},{"wood":0,"stone":0,"item":true,"weight":8},{"wood":0,"stone":10,"item":false,"weight":22},{"wood":30,"stone":0,"item":false,"weight":10},{"wood":0,"stone":20,"item":false,"weight":18},{"wood":0,"stone":0,"item":true,"weight":7},{"wood":20,"stone":20,"item":false,"weight":6},{"wood":50,"stone":50,"item":false,"weight":3}]}}
$city$::jsonb);

-- ---------- the numbers ----------

create function krazy.city_cfg() returns jsonb language sql stable set search_path = '' as $$
  select data from krazy.city_config order by version desc limit 1
$$;

create function krazy.city_day() returns date language sql stable set search_path = '' as $$
  select (clock_timestamp() at time zone 'Asia/Jerusalem')::date
$$;

create function krazy.city_ms(t timestamptz) returns bigint language sql immutable set search_path = '' as $$
  select floor(extract(epoch from t) * 1000)::bigint
$$;

create function krazy.city_level(u uuid, k text) returns integer language sql stable set search_path = '' as $$
  select coalesce((select level from krazy.city_buildings where user_id = u and kind = k), 0)
$$;

/** What a building's present level gives: units an hour, room, workers, percent, or units a day. */
create function krazy.city_gives(cfg jsonb, u uuid, k text) returns numeric language sql stable set search_path = '' as $$
  select coalesce((cfg #>> array['buildings', k, 'gives', (krazy.city_level(u, k) - 1)::text])::numeric, 0) where krazy.city_level(u, k) > 0
  union all select 0 where krazy.city_level(u, k) = 0
$$;

create function krazy.city_boost(cfg jsonb, u uuid) returns numeric language sql stable set search_path = '' as $$
  select coalesce(sum((cfg #>> array['buildings', b.kind, 'gives', (b.level - 1)::text])::numeric), 0)
  from krazy.city_buildings b where b.user_id = u and cfg #>> array['buildings', b.kind, 'type'] in ('boost', 'special')
$$;

create function krazy.city_workers(cfg jsonb, u uuid) returns integer language sql stable set search_path = '' as $$
  select greatest((cfg ->> 'baseWorkers')::int, krazy.city_gives(cfg, u, 'builders')::int)
$$;

create function krazy.city_storage(cfg jsonb, u uuid) returns integer language sql stable set search_path = '' as $$
  select greatest((cfg ->> 'baseStorage')::int, krazy.city_gives(cfg, u, 'warehouse')::int)
    + (select c.land from krazy.cities c where c.user_id = u) * (cfg ->> 'landStorage')::int
$$;

create function krazy.city_rate(cfg jsonb, u uuid, k text) returns numeric language sql stable set search_path = '' as $$
  select krazy.city_gives(cfg, u, k) * (100 + krazy.city_boost(cfg, u)) / 100
$$;

/** Stars, wood, stone, minutes and conditions of one level, or null past the last. */
create function krazy.city_price(cfg jsonb, target text, lvl integer) returns jsonb language plpgsql stable set search_path = '' as $$
declare
  n integer := jsonb_array_length(cfg -> 'land');
  last jsonb := cfg -> 'land' -> -1;
  step jsonb := cfg -> 'landStep';
  most integer;
begin
  if lvl < 1 then return null; end if;
  if target <> 'land' then return cfg #> array['buildings', target, 'levels', (lvl - 1)::text]; end if;
  if lvl <= n then return cfg -> 'land' -> (lvl - 1); end if;
  select max(x::int) into most from jsonb_array_elements_text(cfg #> '{buildings,warehouse,gives}') x;
  return jsonb_build_object(
    'stars', (last ->> 'stars')::int + (lvl - n) * (step ->> 'stars')::int,
    'wood', least(most, (last ->> 'wood')::int + (lvl - n) * (step ->> 'wood')::int),
    'stone', least(most, (last ->> 'stone')::int + (lvl - n) * (step ->> 'stone')::int),
    'minutes', least(1440, (last ->> 'minutes')::int + (lvl - n) * (step ->> 'minutes')::int),
    'hall', (last ->> 'hall')::int);
end $$;

/** The star balance, from what is saved: the games' stars, less everything bought. */
create function krazy.city_stars(u uuid) returns integer language sql stable set search_path = '' as $$
  select (
    -- A game pays up to 15: three stars at the hardest of five levels.
    coalesce((select sum(greatest(0, least(15, coalesce((value ->> 'stars')::numeric, 0)))) from krazy.saves where user_id = u and kind = 'result'), 0)
    -- Five more for each day on which three of the day's puzzles were solved.
    + 5 * (select count(*) from (
        select split_part(key, ':', 2) from krazy.saves
        where user_id = u and kind = 'result' and key like 'daily:%' and (value #>> '{result,solved}') = 'true'
        group by 1 having count(distinct value ->> 'gameId') >= 3
          and (split_part(min(key), ':', 2) < '2026-12-30' or bool_or(value ->> 'gameId' = 'crossword'))) d)
    + coalesce((select sum(greatest(0, least(200, coalesce((value ->> 'stars')::numeric, 0)))) from krazy.saves where user_id = u and kind = 'bonus'), 0)
    -- Stars put into a project of the old journey that never opened are the player's again.
    - coalesce((select sum(greatest(0, coalesce((p.value ->> 'price')::numeric, 0))) from krazy.saves p where p.user_id = u and p.kind = 'purchase'
        and not (p.key like 'invest:%' and not exists (select 1 from krazy.saves b where b.user_id = u and b.kind = 'purchase' and b.key = 'built:' || split_part(p.key, ':', 2)))), 0)
  )::int
$$;

-- ---------- time ----------

/** Writes down what every producer has made up to `t`, so a change of rate counts from there. */
create function krazy.city_accrue(cfg jsonb, u uuid, t timestamptz) returns void language sql set search_path = '' as $$
  update krazy.city_buildings b set
    stored = greatest(b.stored, least(r.rate * (cfg ->> 'fillHours')::numeric, b.stored + r.rate * greatest(0, extract(epoch from t - b.since)) / 3600)),
    since = greatest(b.since, t)
  from (select x.kind, krazy.city_rate(cfg, u, x.kind) as rate from krazy.city_buildings x where x.user_id = u and cfg #>> array['buildings', x.kind, 'type'] = 'producer') r
  where b.user_id = u and b.kind = r.kind
$$;

create function krazy.city_spend(u uuid, p_id text, p_item text, p_price integer) returns void language sql set search_path = '' as $$
  insert into krazy.saves (user_id, kind, key, value, at)
  select u, 'purchase', p_id, jsonb_build_object('id', p_id, 'itemId', p_item, 'price', p_price, 'at', m), m from krazy.city_ms(clock_timestamp()) m
  on conflict (user_id, kind, key) do nothing
$$;

/** Finishes the work whose time has come, each at its own moment. */
create function krazy.city_settle(cfg jsonb, u uuid, t timestamptz) returns void language plpgsql set search_path = '' as $$
declare
  j krazy.city_jobs;
begin
  for j in select * from krazy.city_jobs where user_id = u and done_at is null and end_at <= t order by end_at, target loop
    perform krazy.city_accrue(cfg, u, j.end_at);
    if j.target = 'land' then
      update krazy.cities set land = j.level where user_id = u;
      perform krazy.city_spend(u, 'land:' || j.level, 'land:' || j.level, 0);
    else
      insert into krazy.city_buildings as b (user_id, kind, level, since) values (u, j.target, j.level, j.end_at)
      on conflict (user_id, kind) do update set level = excluded.level, since = excluded.since;
    end if;
    update krazy.city_jobs set done_at = j.end_at where user_id = u and target = j.target and level = j.level;
  end loop;
end $$;

/**
 * Takes the player's lock, founds the city on the first visit, and brings it up to now.
 * Everyone starts the new city from an empty street: what stood before is put aside in
 * krazy.city_before, and the stars it took are the player's again. Clothes, furniture and
 * colours are not the city's and stay.
 */
create function krazy.city_open(cfg jsonb, u uuid, out t timestamptz) language plpgsql set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(u::text, 7));
  -- After the lock: a request that waited must not act in the past.
  t := clock_timestamp();
  if not exists (select 1 from krazy.cities where user_id = u) then
    with old as (
      delete from krazy.saves where user_id = u
        and ((kind = 'purchase' and key !~ '^(wear|furn|palette|plush):') or (kind = 'doc' and key in ('layout', 'requests')))
      returning user_id, kind, key, value, at)
    insert into krazy.city_before select * from old;
    insert into krazy.cities (user_id, wood, stone) values (u, (cfg #>> '{start,wood}')::int, (cfg #>> '{start,stone}')::int);
    insert into krazy.city_buildings (user_id, kind, level, since) values (u, 'hall', 1, t);
    perform krazy.city_spend(u, 'city:hall', 'hall', 0);
  end if;
  update krazy.cities set traded = 0, traded_on = krazy.city_day() where user_id = u and traded_on is distinct from krazy.city_day();
  perform krazy.city_settle(cfg, u, t);
end $$;

create function krazy.city_state(cfg jsonb, u uuid, t timestamptz) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('now', krazy.city_ms(t), 'founded', krazy.city_ms(c.created_at), 'version', cfg -> 'version', 'stars', krazy.city_stars(u),
    'wood', c.wood, 'stone', c.stone, 'land', c.land, 'traded', c.traded,
    'buildings', (select jsonb_object_agg(b.kind, jsonb_build_object('level', b.level, 'stored', b.stored, 'since', krazy.city_ms(b.since))) from krazy.city_buildings b where b.user_id = u),
    'jobs', coalesce((select jsonb_agg(jsonb_build_object('target', j.target, 'level', j.level, 'start', krazy.city_ms(j.start_at), 'end', krazy.city_ms(j.end_at)) order by j.end_at)
      from krazy.city_jobs j where j.user_id = u and j.done_at is null), '[]'::jsonb),
    'wheel', exists (select 1 from krazy.city_gifts g where g.user_id = u and g.id = 'wheel:' || krazy.city_day()),
    'thanks', (select count(*) from krazy.city_gifts g where g.user_id = u and g.kind = 'request' and g.day = krazy.city_day()),
    'purchases', (select coalesce(jsonb_agg(s.value), '[]'::jsonb) from krazy.saves s where s.user_id = u and s.kind = 'purchase' and (s.key like 'city:%' or s.key like 'land:%')))
  from krazy.cities c where c.user_id = u
$$;

-- ---------- what the app may ask for ----------

create function public.kz_city() returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  u uuid := krazy.me();
  cfg jsonb := krazy.city_cfg();
  t timestamptz;
begin
  t := krazy.city_open(cfg, u);
  return krazy.city_state(cfg, u, t);
end $$;

/**
 * Starts building or upgrading, or opening a district. `p_level` is the level the player saw
 * and asked for, so the same tap arriving twice, or from two phones, is only ever done once.
 */
create function public.kz_city_start(p_target text, p_level integer) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  u uuid := krazy.me();
  cfg jsonb := krazy.city_cfg();
  t timestamptz;
  c krazy.cities;
  price jsonb;
  no text;
begin
  t := krazy.city_open(cfg, u);
  select * into c from krazy.cities where user_id = u for update;
  if p_target <> 'land' and cfg #> array['buildings', p_target] is null then
    no := 'unknown';
  elsif p_level is distinct from (case when p_target = 'land' then c.land else krazy.city_level(u, p_target) end) + 1 then
    no := 'stale';
  else
    price := krazy.city_price(cfg, p_target, p_level);
    no := case
      when price is null then 'max'
      when exists (select 1 from krazy.city_jobs where user_id = u and target = p_target and done_at is null) then 'busy'
      when krazy.city_level(u, 'hall') < (price ->> 'hall')::int then 'hall'
      when exists (select 1 from jsonb_each_text(coalesce(price -> 'needs', '{}'::jsonb)) n where krazy.city_level(u, n.key) < n.value::int) then 'needs'
      when (select count(*) from krazy.city_jobs where user_id = u and done_at is null) >= krazy.city_workers(cfg, u) then 'worker'
      when krazy.city_stars(u) < (price ->> 'stars')::int then 'stars'
      when c.wood < (price ->> 'wood')::int then 'wood'
      when c.stone < (price ->> 'stone')::int then 'stone'
    end;
  end if;
  if no is not null then return krazy.city_state(cfg, u, t) || jsonb_build_object('refused', no); end if;
  update krazy.cities set wood = wood - (price ->> 'wood')::int, stone = stone - (price ->> 'stone')::int where user_id = u;
  insert into krazy.city_jobs (user_id, target, level, start_at, end_at) values (u, p_target, p_level, t, t + make_interval(mins => (price ->> 'minutes')::int));
  -- The building itself is a purchase of its own item, so it can be placed and moved like any other.
  perform krazy.city_spend(u, 'city:' || p_target || case when p_level > 1 or p_target = 'land' then ':' || p_level else '' end,
    case when p_level = 1 and p_target <> 'land' then p_target else 'city:' || p_target || ':' || p_level end, (price ->> 'stars')::int);
  return krazy.city_state(cfg, u, t);
end $$;

/** Moves what a producer has made into the warehouse, with the bonus for a fuller one; all of them when none is named. */
create function public.kz_city_collect(p_kind text default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  u uuid := krazy.me();
  cfg jsonb := krazy.city_cfg();
  t timestamptz;
  b record;
  cap numeric;
  pct integer;
  every integer;
  room integer;
  got integer;
  hauls jsonb := '[]'::jsonb;
begin
  t := krazy.city_open(cfg, u);
  perform krazy.city_accrue(cfg, u, t);
  for b in select x.kind, x.stored, cfg #>> array['buildings', x.kind, 'makes'] as makes from krazy.city_buildings x
    where x.user_id = u and cfg #>> array['buildings', x.kind, 'type'] = 'producer' and (p_kind is null or x.kind = p_kind) order by x.kind loop
    cap := krazy.city_rate(cfg, u, b.kind) * (cfg ->> 'fillHours')::numeric;
    pct := coalesce((select (o ->> 'percent')::int from jsonb_array_elements(cfg -> 'bonus') with ordinality as o (o, i) where b.stored >= cap * (o ->> 'from')::numeric - 0.000001 order by i limit 1), 0);
    every := floor(b.stored * (100 + pct) / 100 + 0.000001);
    select greatest(0, krazy.city_storage(cfg, u) - case b.makes when 'wood' then c.wood else c.stone end) into room from krazy.cities c where c.user_id = u;
    got := least(every, room);
    if got < 1 then continue; end if;
    update krazy.city_buildings set stored = greatest(0, stored - got * 100::numeric / (100 + pct)) where user_id = u and kind = b.kind;
    update krazy.cities set wood = wood + case b.makes when 'wood' then got else 0 end, stone = stone + case b.makes when 'stone' then got else 0 end where user_id = u;
    hauls := hauls || jsonb_build_object('kind', b.kind, 'resource', b.makes, 'amount', got, 'percent', pct, 'partly', got < every);
  end loop;
  return krazy.city_state(cfg, u, t) || jsonb_build_object('hauls', hauls);
end $$;

/** The market: some wood for stone, or stone for wood, up to a day's trade. */
create function public.kz_city_trade(p_give text, p_amount integer) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  u uuid := krazy.me();
  cfg jsonb := krazy.city_cfg();
  t timestamptz;
  c krazy.cities;
  lvl integer;
  got integer;
begin
  t := krazy.city_open(cfg, u);
  select * into c from krazy.cities where user_id = u for update;
  lvl := krazy.city_level(u, 'market');
  got := floor(p_amount * coalesce((cfg #>> array['buildings', 'market', 'rate', (lvl - 1)::text])::numeric, 0) + 0.000001);
  if lvl = 0 or p_give not in ('wood', 'stone') or p_amount is null or p_amount < 1 or got < 1 or p_amount > krazy.city_gives(cfg, u, 'market') - c.traded
    or p_amount > (case p_give when 'wood' then c.wood else c.stone end)
    or got + (case p_give when 'wood' then c.stone else c.wood end) > krazy.city_storage(cfg, u) then
    return krazy.city_state(cfg, u, t) || jsonb_build_object('refused', 'trade');
  end if;
  update krazy.cities set traded = traded + p_amount,
    wood = wood + case p_give when 'wood' then -p_amount else got end,
    stone = stone + case p_give when 'stone' then -p_amount else got end where user_id = u;
  return krazy.city_state(cfg, u, t) || jsonb_build_object('got', got);
end $$;

/**
 * Small gifts in wood and stone, never stars: thanks for a resident's request (a few a day), a
 * finished collection (once), a birthday (once a year) and the daily wheel, which turns here.
 * A gift may go over the warehouse's limit: it is never lost.
 */
create function public.kz_city_gift(p_kind text, p_id text default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  u uuid := krazy.me();
  cfg jsonb := krazy.city_cfg();
  t timestamptz;
  today date := krazy.city_day();
  g jsonb := cfg #> array['gifts', p_kind];
  key text;
  roll numeric;
  slice integer;
begin
  t := krazy.city_open(cfg, u);
  key := case p_kind
    when 'wheel' then 'wheel:' || today
    when 'birthday' then 'birthday:' || extract(year from today)
    when 'collection' then case when g -> 'ids' ? p_id then 'collection:' || p_id end
    when 'request' then case when length(p_id) between 1 and 100 and (select count(*) from krazy.city_gifts where user_id = u and kind = 'request' and day = today) < (g ->> 'perDay')::int then 'request:' || p_id end
  end;
  if key is null or exists (select 1 from krazy.city_gifts where user_id = u and id = key) then
    return krazy.city_state(cfg, u, t) || jsonb_build_object('refused', 'gift');
  end if;
  if p_kind = 'wheel' then
    roll := random() * (select sum((w ->> 'weight')::numeric) from jsonb_array_elements(g) w);
    select i - 1, w into slice, g from (select w, i, sum((w ->> 'weight')::numeric) over (order by i) as upto from jsonb_array_elements(g) with ordinality as x (w, i)) x where x.upto > roll order by i limit 1;
  end if;
  insert into krazy.city_gifts (user_id, id, kind, wood, stone, day) values (u, key, p_kind, (g ->> 'wood')::int, (g ->> 'stone')::int, today);
  update krazy.cities set wood = wood + (g ->> 'wood')::int, stone = stone + (g ->> 'stone')::int where user_id = u;
  return krazy.city_state(cfg, u, t) || jsonb_build_object('gift', jsonb_build_object('wood', (g ->> 'wood')::int, 'stone', (g ->> 'stone')::int, 'item', coalesce((g ->> 'item')::boolean, false), 'slice', slice));
end $$;

/** A friend's city, to look at: levels, the map and what was finished this week. Never balances. */
create function public.kz_city_visit(p_friend uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not krazy.are_friends(krazy.me(), p_friend) then return null; end if;
  return (select jsonb_build_object('name', p.username, 'hall', krazy.city_level(p_friend, 'hall'), 'land', c.land,
      'levels', (select jsonb_object_agg(b.kind, b.level) from krazy.city_buildings b where b.user_id = p_friend),
      'layout', (select s.value from krazy.saves s where s.user_id = p_friend and s.kind = 'doc' and s.key = 'layout'),
      'week', (select count(*) from krazy.city_jobs j where j.user_id = p_friend and j.end_at between now() - interval '7 days' and now()))
    from krazy.cities c join krazy.profiles p on p.id = c.user_id where c.user_id = p_friend);
end $$;

-- ---------- saves: what the city wrote is the server's alone ----------

create or replace function public.kz_push(p_items jsonb, p_stats jsonb default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v uuid := krazy.me();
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
    update krazy.profiles set
      stars = greatest(0, least(coalesce((p_stats ->> 'stars')::int, stars), 10000000)),
      solved = greatest(0, least(coalesce((p_stats ->> 'solved')::int, solved), 1000000)),
      streak = greatest(0, least(coalesce((p_stats ->> 'streak')::int, streak), 100000)),
      week_key = left(coalesce(p_stats ->> 'weekKey', week_key), 12),
      week_stars = greatest(0, least(coalesce((p_stats ->> 'weekStars')::int, week_stars), 1000000)),
      avatar = case when length((p_stats -> 'avatar')::text) < 2000 then p_stats -> 'avatar' else avatar end,
      seen_at = now()
    where id = v;
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- ---------- "the building is ready", on phones that take notifications ----------

/** For the 'push' function only: work that just finished, once each, and not to someone who is in the app. */
create function public.kz_push_city_job(p_secret text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  out_ jsonb;
begin
  if not exists (select 1 from krazy.push_keys where secret = p_secret) then return null; end if;
  with due as (
    update krazy.city_jobs j set told = true where not j.told and j.end_at <= now()
    returning j.user_id, j.target, j.level, j.start_at, j.end_at)
  select coalesce(jsonb_agg(jsonb_build_object('name', case d.target when 'land' then null else krazy.city_cfg() #>> array['buildings', d.target, 'name'] end, 'level', d.level,
      'subs', (select jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'keys', jsonb_build_object('p256dh', s.p256dh, 'auth', s.auth))) from krazy.push_subs s where s.user_id = d.user_id and s.daily))), '[]'::jsonb)
    into out_
  from due d join krazy.profiles p on p.id = d.user_id
  where d.end_at > now() - interval '2 hours' and d.end_at - d.start_at >= interval '30 minutes' and p.seen_at < now() - interval '1 minute'
    and exists (select 1 from krazy.push_subs s where s.user_id = d.user_id and s.daily);
  return out_;
end $$;

revoke all on all functions in schema krazy from public, anon, authenticated;
revoke all on function public.kz_city(), public.kz_city_start(text, integer), public.kz_city_collect(text), public.kz_city_trade(text, integer), public.kz_city_gift(text, text), public.kz_city_visit(uuid), public.kz_push_city_job(text) from public, anon, authenticated;
grant execute on function public.kz_city(), public.kz_city_start(text, integer), public.kz_city_collect(text), public.kz_city_trade(text, integer), public.kz_city_gift(text, text), public.kz_city_visit(uuid) to authenticated;
grant execute on function public.kz_push_city_job(text) to service_role;

do $outer$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') and exists (select 1 from pg_available_extensions where name = 'pg_net') then
    perform cron.schedule('krazy-city', '*/5 * * * *', $job$
      select net.http_post(
        url := 'https://vlgufhbavvqshhejtadc.supabase.co/functions/v1/push',
        headers := '{"Content-Type": "application/json"}'::jsonb,
        body := jsonb_build_object('kind', 'city', 'secret', k.secret),
        timeout_milliseconds := 20000)
      from krazy.push_keys k where exists (select 1 from krazy.city_jobs j where not j.told and j.end_at <= now())
    $job$);
  end if;
end $outer$;
