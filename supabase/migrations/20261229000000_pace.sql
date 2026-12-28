-- The pace of the first town halls: seconds at the first, hours only at the fifth; two hundred
-- an hour from a first mill, full in five hours. Mills and quarries have ten levels, the
-- warehouse nine, times are kept in seconds, and the town hall has room of its own.
insert into krazy.city_config (version, data) values (3, $city${"version":3,"start":{"wood":750,"stone":750},"bonus":[],"landStorage":1000,"baseWorkers":1,"wanting":[6,20,52,120,260],"buildings":{"hall":{"name":"בית העירייה","blurb":"הלב של העיר. כל רמה פותחת מבנים, שכונות ושדרוגים חדשים","type":"hall","levels":[{"stars":0,"wood":0,"stone":0,"seconds":0,"hall":0},{"stars":18,"wood":1000,"stone":0,"seconds":10,"hall":1,"needs":{"mill":2,"quarry":2,"warehouse":1,"house":1}},{"stars":26,"wood":4000,"stone":0,"seconds":1800,"hall":2,"needs":{"mill":4,"quarry":4,"warehouse":3,"builders":1,"house":2}},{"stars":55,"wood":25000,"stone":0,"seconds":10800,"hall":3,"needs":{"mill":6,"quarry":6,"warehouse":6,"workshop":2,"house":3}},{"stars":105,"wood":150000,"stone":0,"seconds":21600,"hall":4,"needs":{"mill":8,"quarry":8,"warehouse":8,"house":4,"house2":3,"market":1}}],"gives":[1000,2500,10000,50000,100000]},"mill":{"name":"המנסרה","blurb":"מנסרת עצים בלי הפסקה, גם כשלא כאן","type":"producer","makes":"wood","levels":[{"stars":2,"wood":0,"stone":150,"seconds":5,"hall":1},{"stars":2,"wood":0,"stone":300,"seconds":15,"hall":1},{"stars":3,"wood":0,"stone":700,"seconds":60,"hall":2},{"stars":4,"wood":0,"stone":1400,"seconds":120,"hall":2},{"stars":8,"wood":0,"stone":3000,"seconds":300,"hall":3},{"stars":10,"wood":0,"stone":7000,"seconds":900,"hall":3},{"stars":12,"wood":0,"stone":14000,"seconds":1800,"hall":4},{"stars":14,"wood":0,"stone":28000,"seconds":3600,"hall":4},{"stars":17,"wood":0,"stone":56000,"seconds":5400,"hall":5},{"stars":20,"wood":0,"stone":75000,"seconds":7200,"hall":5}],"gives":[200,400,600,800,1000,1300,1600,1900,2200,2800],"holds":[1000,2000,3000,5000,10000,20000,30000,50000,75000,100000]},"quarry":{"name":"המחצבה","blurb":"חוצבת אבן ביום ובלילה","type":"producer","makes":"stone","levels":[{"stars":2,"wood":150,"stone":0,"seconds":5,"hall":1},{"stars":2,"wood":300,"stone":0,"seconds":15,"hall":1},{"stars":3,"wood":700,"stone":0,"seconds":60,"hall":2},{"stars":4,"wood":1400,"stone":0,"seconds":120,"hall":2},{"stars":8,"wood":3000,"stone":0,"seconds":300,"hall":3},{"stars":10,"wood":7000,"stone":0,"seconds":900,"hall":3},{"stars":12,"wood":14000,"stone":0,"seconds":1800,"hall":4},{"stars":15,"wood":28000,"stone":0,"seconds":3600,"hall":4},{"stars":18,"wood":56000,"stone":0,"seconds":5400,"hall":5},{"stars":20,"wood":75000,"stone":0,"seconds":7200,"hall":5}],"gives":[200,400,600,800,1000,1300,1600,1900,2200,2800],"holds":[1000,2000,3000,5000,10000,20000,30000,50000,75000,100000]},"warehouse":{"name":"המחסן","blurb":"ככל שהוא גדול יותר, יש מקום ליותר עץ ואבן","type":"storage","levels":[{"stars":3,"wood":300,"stone":300,"seconds":10,"hall":1},{"stars":3,"wood":750,"stone":750,"seconds":120,"hall":2},{"stars":4,"wood":1500,"stone":1500,"seconds":300,"hall":2},{"stars":8,"wood":3000,"stone":3000,"seconds":900,"hall":3},{"stars":10,"wood":6000,"stone":6000,"seconds":1800,"hall":3},{"stars":12,"wood":12000,"stone":12000,"seconds":3600,"hall":3},{"stars":15,"wood":25000,"stone":25000,"seconds":7200,"hall":4},{"stars":18,"wood":50000,"stone":50000,"seconds":10800,"hall":4},{"stars":22,"wood":100000,"stone":100000,"seconds":14400,"hall":5}],"gives":[1500,3000,6000,12000,25000,45000,100000,225000,450000]},"builders":{"name":"בית הבנאים","blurb":"עוד פועל, ועוד בנייה באותו זמן","type":"workers","levels":[{"stars":14,"wood":1450,"stone":960,"seconds":420,"hall":2},{"stars":50,"wood":40000,"stone":29000,"seconds":14100,"hall":4}],"gives":[2,3]},"workshop":{"name":"הסדנה","blurb":"כלים טובים יותר למנסרה ולמחצבה","type":"boost","levels":[{"stars":10,"wood":1700,"stone":1100,"seconds":600,"hall":2},{"stars":16,"wood":3600,"stone":2400,"seconds":1200,"hall":2},{"stars":28,"wood":17000,"stone":12000,"seconds":5400,"hall":3},{"stars":55,"wood":54000,"stone":38000,"seconds":16200,"hall":4}],"gives":[5,10,16,24]},"market":{"name":"השוק","blurb":"מחליפים עץ באבן, ואבן בעץ","type":"market","levels":[{"stars":18,"wood":9000,"stone":6750,"seconds":3000,"hall":3},{"stars":28,"wood":16000,"stone":11500,"seconds":4800,"hall":3},{"stars":50,"wood":46000,"stone":34000,"seconds":14100,"hall":4}],"gives":[4000,10000,30000],"rate":[0.6,0.7,0.8]},"library":{"name":"הספרייה","blurb":"אלף סיפורים על המדף","type":"special","levels":[{"stars":12,"wood":2400,"stone":1550,"seconds":900,"hall":2},{"stars":14,"wood":6500,"stone":4250,"seconds":2700,"hall":3},{"stars":18,"wood":19000,"stone":12500,"seconds":7200,"hall":5}],"gives":[2,3,5]},"clock-tower":{"name":"מגדל השעון","blurb":"תמיד בזמן","type":"special","levels":[{"stars":18,"wood":9500,"stone":8250,"seconds":3000,"hall":3},{"stars":22,"wood":20000,"stone":17000,"seconds":7500,"hall":4},{"stars":27,"wood":36500,"stone":31500,"seconds":12000,"hall":5}],"gives":[2,3,5]},"museum":{"name":"המוזיאון","blurb":"כל ההישגים, השיאים והאוספים","type":"special","levels":[{"stars":24,"wood":12000,"stone":10000,"seconds":4200,"hall":3},{"stars":29,"wood":25000,"stone":21000,"seconds":10500,"hall":4},{"stars":36,"wood":46000,"stone":38500,"seconds":16500,"hall":5}],"gives":[2,3,5]},"tree-house":{"name":"בית העץ","blurb":"מקום סודי למעלה","type":"special","levels":[{"stars":20,"wood":13000,"stone":5000,"seconds":3000,"hall":3},{"stars":24,"wood":27000,"stone":10500,"seconds":7500,"hall":4},{"stars":30,"wood":50000,"stone":19000,"seconds":12000,"hall":5}],"gives":[2,3,5]},"arcade":{"name":"הארקייד","blurb":"אורות, צלילים ומכונות משחק","type":"special","levels":[{"stars":36,"wood":38000,"stone":29000,"seconds":10200,"hall":4},{"stars":43,"wood":74000,"stone":56000,"seconds":17700,"hall":5},{"stars":54,"wood":91000,"stone":69000,"seconds":23700,"hall":5}],"gives":[2,3,5]},"lighthouse":{"name":"המגדלור","blurb":"תמיד מוצא את הדרך הביתה","type":"special","levels":[{"stars":40,"wood":34000,"stone":35000,"seconds":12000,"hall":4},{"stars":48,"wood":66500,"stone":68000,"seconds":21300,"hall":5},{"stars":60,"wood":81500,"stone":83500,"seconds":28500,"hall":5}],"gives":[2,3,5]},"observatory":{"name":"מצפה הכוכבים","blurb":"מכאן רואים כמה רחוק הגעת","type":"special","levels":[{"stars":70,"wood":87000,"stone":78000,"seconds":21300,"hall":5},{"stars":84,"wood":113000,"stone":101500,"seconds":32100,"hall":5},{"stars":105,"wood":139000,"stone":125000,"seconds":42900,"hall":5}],"gives":[2,3,5]},"hill-house":{"name":"הבית על הגבעה","blurb":"מהגבעה רואים את כל העיר","type":"special","levels":[{"stars":100,"wood":114000,"stone":93000,"seconds":28500,"hall":5},{"stars":120,"wood":148000,"stone":121000,"seconds":42900,"hall":5},{"stars":150,"wood":182500,"stone":149000,"seconds":57000,"hall":5}],"gives":[2,3,5]},"house":{"name":"בית משפחת לוי","blurb":"יותר דיירים, ויותר ידיים למנסרה ולמחצבה","type":"boost","levels":[{"stars":4,"wood":320,"stone":120,"seconds":30,"hall":1},{"stars":7,"wood":1300,"stone":720,"seconds":300,"hall":2},{"stars":12,"wood":6500,"stone":4250,"seconds":1800,"hall":3},{"stars":20,"wood":22500,"stone":16000,"seconds":7200,"hall":4},{"stars":34,"wood":60000,"stone":44500,"seconds":14400,"hall":5}],"gives":[3,5,8,11,15],"people":[4,8,16,36,80],"stages":["בית קטן","בית","דופלקס","בניין","מגדל"]},"house2":{"name":"בית משפחת כהן","blurb":"יותר דיירים, ויותר ידיים למנסרה ולמחצבה","type":"boost","like":"house","levels":[{"stars":6,"wood":670,"stone":250,"seconds":120,"hall":2},{"stars":10,"wood":1850,"stone":1000,"seconds":420,"hall":2},{"stars":17,"wood":9100,"stone":5950,"seconds":2700,"hall":3},{"stars":28,"wood":31500,"stone":22500,"seconds":9900,"hall":4},{"stars":48,"wood":84000,"stone":62000,"seconds":20100,"hall":5}],"gives":[3,5,8,11,15],"people":[4,8,16,36,80],"stages":["בית קטן","בית","דופלקס","בניין","מגדל"]},"house3":{"name":"בית משפחת מזרחי","blurb":"יותר דיירים, ויותר ידיים למנסרה ולמחצבה","type":"boost","like":"house","levels":[{"stars":7,"wood":1800,"stone":680,"seconds":360,"hall":3},{"stars":13,"wood":4950,"stone":2700,"seconds":1200,"hall":3},{"stars":22,"wood":11500,"stone":7650,"seconds":3300,"hall":3},{"stars":36,"wood":40500,"stone":29000,"seconds":12600,"hall":4},{"stars":61,"wood":108000,"stone":80000,"seconds":25800,"hall":5}],"gives":[3,5,8,11,15],"people":[4,8,16,36,80],"stages":["בית קטן","בית","דופלקס","בניין","מגדל"]},"house4":{"name":"בית משפחת פרץ","blurb":"יותר דיירים, ויותר ידיים למנסרה ולמחצבה","type":"boost","like":"house","levels":[{"stars":9,"wood":3500,"stone":1300,"seconds":600,"hall":4},{"stars":15,"wood":9700,"stone":5300,"seconds":2100,"hall":4},{"stars":26,"wood":23000,"stone":15000,"seconds":6600,"hall":4},{"stars":44,"wood":49500,"stone":35000,"seconds":15600,"hall":4},{"stars":75,"wood":132000,"stone":97500,"seconds":31500,"hall":5}],"gives":[3,5,8,11,15],"people":[4,8,16,36,80],"stages":["בית קטן","בית","דופלקס","בניין","מגדל"]},"mill2":{"name":"מנסרה שנייה","blurb":"מנסרת עצים בלי הפסקה, גם כשלא כאן","type":"producer","like":"mill","makes":"wood","levels":[{"stars":2,"wood":0,"stone":150,"seconds":5,"hall":2},{"stars":2,"wood":0,"stone":300,"seconds":15,"hall":2},{"stars":3,"wood":0,"stone":700,"seconds":60,"hall":2},{"stars":4,"wood":0,"stone":1400,"seconds":120,"hall":2},{"stars":8,"wood":0,"stone":3000,"seconds":300,"hall":3},{"stars":10,"wood":0,"stone":7000,"seconds":900,"hall":3},{"stars":12,"wood":0,"stone":14000,"seconds":1800,"hall":4},{"stars":14,"wood":0,"stone":28000,"seconds":3600,"hall":4},{"stars":17,"wood":0,"stone":56000,"seconds":5400,"hall":5},{"stars":20,"wood":0,"stone":75000,"seconds":7200,"hall":5}],"gives":[200,400,600,800,1000,1300,1600,1900,2200,2800],"holds":[1000,2000,3000,5000,10000,20000,30000,50000,75000,100000]},"quarry2":{"name":"מחצבה שנייה","blurb":"חוצבת אבן ביום ובלילה","type":"producer","like":"quarry","makes":"stone","levels":[{"stars":2,"wood":150,"stone":0,"seconds":5,"hall":2},{"stars":2,"wood":300,"stone":0,"seconds":15,"hall":2},{"stars":3,"wood":700,"stone":0,"seconds":60,"hall":2},{"stars":4,"wood":1400,"stone":0,"seconds":120,"hall":2},{"stars":8,"wood":3000,"stone":0,"seconds":300,"hall":3},{"stars":10,"wood":7000,"stone":0,"seconds":900,"hall":3},{"stars":12,"wood":14000,"stone":0,"seconds":1800,"hall":4},{"stars":15,"wood":28000,"stone":0,"seconds":3600,"hall":4},{"stars":18,"wood":56000,"stone":0,"seconds":5400,"hall":5},{"stars":20,"wood":75000,"stone":0,"seconds":7200,"hall":5}],"gives":[200,400,600,800,1000,1300,1600,1900,2200,2800],"holds":[1000,2000,3000,5000,10000,20000,30000,50000,75000,100000]}},"land":[{"stars":12,"wood":2150,"stone":1200,"seconds":600,"hall":2},{"stars":20,"wood":9500,"stone":6250,"seconds":3000,"hall":3},{"stars":28,"wood":13500,"stone":9500,"seconds":4800,"hall":3},{"stars":38,"wood":34000,"stone":24000,"seconds":12000,"hall":4},{"stars":46,"wood":40000,"stone":29500,"seconds":12000,"hall":4},{"stars":56,"wood":75000,"stone":54000,"seconds":16500,"hall":5}],"landStep":{"stars":8,"wood":4000,"stone":3000,"seconds":600},"gifts":{"request":{"wood":240,"stone":160,"perDay":3},"collection":{"wood":1600,"stone":1200,"ids":["garden","street","beach","landmarks","rare","home","plush","hats"]},"birthday":{"wood":3000,"stone":3000},"wheel":[{"wood":300,"stone":0,"item":false,"weight":26},{"wood":0,"stone":0,"item":true,"weight":8},{"wood":0,"stone":200,"item":false,"weight":22},{"wood":600,"stone":0,"item":false,"weight":10},{"wood":0,"stone":400,"item":false,"weight":18},{"wood":0,"stone":0,"item":true,"weight":7},{"wood":400,"stone":400,"item":false,"weight":6},{"wood":1000,"stone":1000,"item":false,"weight":3}]}}$city$::jsonb);

/** How much waits in a producer before it stops. */
create function krazy.city_cap(cfg jsonb, u uuid, k text) returns numeric language sql stable set search_path = '' as $$
  select coalesce((cfg #>> array['buildings', k, 'holds', (krazy.city_level(u, k) - 1)::text])::numeric, 0) * (100 + krazy.city_boost(cfg, u)) / 100
$$;
revoke all on function krazy.city_cap(jsonb, uuid, text) from public, anon, authenticated;

create or replace function krazy.city_storage(cfg jsonb, u uuid) returns integer language sql stable set search_path = '' as $$
  select krazy.city_gives(cfg, u, 'hall')::int + krazy.city_gives(cfg, u, 'warehouse')::int
    + (select c.land from krazy.cities c where c.user_id = u) * (cfg ->> 'landStorage')::int
$$;

create or replace function krazy.city_price(cfg jsonb, target text, lvl integer) returns jsonb language plpgsql stable set search_path = '' as $$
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
    'seconds', least(86400, (last ->> 'seconds')::int + (lvl - n) * (step ->> 'seconds')::int),
    'hall', (last ->> 'hall')::int);
end $$;

create or replace function krazy.city_accrue(cfg jsonb, u uuid, t timestamptz) returns void language sql set search_path = '' as $$
  update krazy.city_buildings b set
    stored = greatest(b.stored, least(r.cap, b.stored + r.rate * greatest(0, extract(epoch from t - b.since)) / 3600)),
    since = greatest(b.since, t)
  from (select x.kind, krazy.city_rate(cfg, u, x.kind) as rate, krazy.city_cap(cfg, u, x.kind) as cap from krazy.city_buildings x where x.user_id = u and cfg #>> array['buildings', x.kind, 'type'] = 'producer') r
  where b.user_id = u and b.kind = r.kind
$$;

create or replace function public.kz_city_start(p_target text, p_level integer) returns jsonb language plpgsql security definer set search_path = '' as $$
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
  insert into krazy.city_jobs (user_id, target, level, start_at, end_at) values (u, p_target, p_level, t, t + make_interval(secs => (price ->> 'seconds')::int));
  -- The building itself is a purchase of its own item, so it can be placed and moved like any other.
  perform krazy.city_spend(u, 'city:' || p_target || case when p_level > 1 or p_target = 'land' then ':' || p_level else '' end,
    case when p_level = 1 and p_target <> 'land' then p_target else 'city:' || p_target || ':' || p_level end, (price ->> 'stars')::int);
  return krazy.city_state(cfg, u, t);
end $$;

create or replace function public.kz_city_collect(p_kind text default null) returns jsonb language plpgsql security definer set search_path = '' as $$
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
    cap := krazy.city_cap(cfg, u, b.kind);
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

-- The cities that already stand move to the new numbers with nothing lost: a building keeps its
-- look under the level that has it now, wood and stone are worth what they were, and work under
-- way ends as soon as it would have at the new pace.
create function krazy.city_v3_level(k text, l integer) returns integer language sql immutable set search_path = '' as $$
  select case when k in ('mill', 'mill2', 'quarry', 'quarry2') then least(10, 2 * l - 1)
    when k = 'warehouse' then (array[1, 3, 6, 8, 9])[least(l, 5)] else l end
$$;
update krazy.city_buildings set level = krazy.city_v3_level(kind, level), stored = stored * 20;
update krazy.city_jobs set level = krazy.city_v3_level(target, level) where done_at is null;
update krazy.city_jobs set end_at = least(end_at, start_at + make_interval(secs => (krazy.city_price(krazy.city_cfg(), target, level) ->> 'seconds')::int)) where done_at is null;
update krazy.city_buildings b set stored = least(b.stored, krazy.city_cap(krazy.city_cfg(), b.user_id, b.kind));
update krazy.cities c set
  wood = least(krazy.city_storage(krazy.city_cfg(), c.user_id), greatest(750, c.wood * 20)),
  stone = least(krazy.city_storage(krazy.city_cfg(), c.user_id), greatest(750, c.stone * 20));
drop function krazy.city_v3_level(text, integer);
