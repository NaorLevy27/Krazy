-- Parties: one way to play the quick game, the ranked one and a room of two to four. Everybody
-- gets the same boards at the same moment, points add up over the rounds, and the clock is the
-- server's. A seat nobody holds, or that was left, is played by a bot, and is shown as one.
-- There are no stakes: flames are only a rating, worked out here, and nobody's go to anybody.

create table krazy.parties (
  id uuid primary key default gen_random_uuid(),
  code text unique,
  mode text not null check (mode in ('quick', 'ranked', 'party')),
  status text not null default 'open' check (status in ('open', 'playing', 'done', 'closed')),
  host uuid references krazy.profiles (id) on delete set null,
  teams boolean not null default false,
  level smallint not null check (level between 1 and 5),
  total smallint not null check (total between 1 and 5),
  -- The games picked by hand; null for a draw. With a long one among them everyone has to agree.
  pick text[] check (pick is null or cardinality(pick) between 1 and 5),
  long boolean not null default false,
  games text[], boards jsonb, goods integer[],
  round smallint not null default 0,
  start_at timestamptz, end_at timestamptz,
  flames integer not null default 0,
  next uuid,
  created_at timestamptz not null default now(), ended_at timestamptz
);
create index parties_open on krazy.parties (mode, created_at) where status = 'open';
create table krazy.party_seats (
  party uuid not null references krazy.parties (id) on delete cascade,
  seat smallint not null check (seat between 0 and 3),
  user_id uuid references krazy.profiles (id) on delete cascade,
  name text, look jsonb,
  bot boolean not null default false,
  skill real not null default 0.4,
  team smallint not null default 0 check (team in (0, 1)),
  ok boolean not null default false,
  seen_at timestamptz not null default now(),
  gone boolean not null default false,
  progress real not null default 0,
  rounds jsonb not null default '[]',
  -- What a bot will do in the round that is on.
  plan jsonb,
  flames_was integer, flames_now integer,
  primary key (party, seat)
);
create unique index party_seats_once on krazy.party_seats (party, user_id) where user_id is not null;
create index party_seats_by_user on krazy.party_seats (user_id);
create table krazy.flames (
  user_id uuid primary key references krazy.profiles (id) on delete cascade,
  flames integer not null default 0 check (flames >= 0),
  won integer not null default 0, lost integer not null default 0, drawn integer not null default 0
);
create table krazy.party_calls (
  party uuid not null references krazy.parties (id) on delete cascade,
  user_id uuid not null references krazy.profiles (id) on delete cascade,
  by_id uuid not null references krazy.profiles (id) on delete cascade,
  at timestamptz not null default now(), rung_at timestamptz, answered boolean not null default false,
  primary key (party, user_id)
);
create index party_calls_by_user on krazy.party_calls (user_id);
alter table krazy.parties enable row level security;
alter table krazy.party_seats enable row level security;
alter table krazy.flames enable row level security;
alter table krazy.party_calls enable row level security;
revoke all on krazy.parties, krazy.party_seats, krazy.flames, krazy.party_calls from public, anon, authenticated;

create function krazy.flames_of(u uuid) returns integer language sql stable set search_path = '' as $$ select coalesce((select f.flames from krazy.flames f where f.user_id = u), 0) $$;

/** What everyone in it sees. Strangers may meet here, so a player is a name and a figure, no more. */
create function krazy.party_json(p krazy.parties, viewer uuid, with_boards boolean) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'code', p.code, 'mode', p.mode, 'status', p.status, 'host', (select h.seat from krazy.party_seats h where h.party = p.id and h.user_id = p.host),
    'me', (select m.seat from krazy.party_seats m where m.party = p.id and m.user_id = viewer), 'teams', p.teams, 'level', p.level, 'total', p.total, 'pick', p.pick, 'long', p.long,
    'games', p.games, 'round', p.round, 'startAt', p.start_at, 'endAt', p.end_at, 'createdAt', p.created_at, 'next', p.next, 'now', clock_timestamp(),
    'seats', (select jsonb_agg(jsonb_build_object('seat', s.seat, 'id', coalesce(s.user_id::text, 'bot' || s.seat), 'name', coalesce(q.username, s.name), 'avatar', coalesce(q.avatar, s.look),
      'bot', s.bot, 'human', s.user_id is not null, 'team', s.team, 'ok', s.ok, 'here', s.user_id is null or s.seen_at > now() - interval '12 seconds', 'rounds', s.rounds,
      'progress', case when s.bot and s.plan is not null and p.start_at is not null then least(0.95, greatest(0, extract(epoch from clock_timestamp() - p.start_at) * 1000 / (s.plan->>'ms')::real)) else s.progress end,
      'flames', case when p.mode = 'ranked' and s.user_id is not null then coalesce(s.flames_now, krazy.flames_of(s.user_id)) end, 'flamesWas', s.flames_was, 'gone', s.gone) order by s.seat)
      from krazy.party_seats s left join krazy.profiles q on q.id = s.user_id where s.party = p.id))
    || case when with_boards then jsonb_build_object('boards', p.boards) else '{}'::jsonb end
$$;

/** What a bot does this round: how well, and when. A better one is right more often and sooner. */
create function krazy.bot_plan(good integer, skill real, cap_ms integer) returns jsonb language plpgsql volatile set search_path = '' as $$
declare ms integer := least(cap_ms - 4000, greatest(9000, good * (1.5 - 0.8 * skill) * (0.75 + 0.5 * random())))::integer; ok boolean := random() < 0.72 + 0.22 * skill;
begin
  return jsonb_build_object('base', case when ok then 100 else 10 + floor(random() * 30)::integer end, 'speed', case when ok then round(50 * greatest(0, 1 - ms / (2.0 * good)))::integer else 0 end, 'ms', ms, 'solved', ok);
end $$;
create function krazy.round_ms(p krazy.parties) returns integer language sql immutable set search_path = '' as $$ select least(1200000, greatest(150000, 3 * coalesce(p.goods[p.round + 1], 60000))) $$;

create function krazy.party_plan(p_party uuid) returns void language plpgsql set search_path = '' as $$
declare p krazy.parties; s krazy.party_seats;
begin
  select * into p from krazy.parties where id = p_party;
  for s in select * from krazy.party_seats where party = p_party and bot and plan is null and jsonb_array_length(rounds) = p.round loop
    update krazy.party_seats set plan = krazy.bot_plan(p.goods[p.round + 1], s.skill, krazy.round_ms(p)) where party = p_party and seat = s.seat;
  end loop;
end $$;

create function krazy.party_bots(p_party uuid, upto integer, p_skill real) returns void language plpgsql set search_path = '' as $$
declare n integer; t smallint; names text[] := array['רובי', 'פיקסל', 'בלוקי', 'זיפי', 'ביפ', 'טורבו', 'גלידו', 'ניאון'];
begin
  for n in 0..3 loop
    exit when (select count(*) from krazy.party_seats where party = p_party) >= upto;
    continue when exists (select 1 from krazy.party_seats where party = p_party and seat = n);
    select case when count(*) filter (where team = 0) <= count(*) filter (where team = 1) then 0 else 1 end into t from krazy.party_seats where party = p_party;
    insert into krazy.party_seats (party, seat, name, bot, skill, team, ok) values (p_party, n, (select x from unnest(names) x where x not in (select s.name from krazy.party_seats s where s.party = p_party and s.name is not null) order by random() limit 1), true, p_skill, t, true);
  end loop;
end $$;

create function krazy.party_go(p_party uuid) returns void language plpgsql set search_path = '' as $$
declare p krazy.parties;
begin
  update krazy.parties set status = 'playing', round = 0, start_at = now() + interval '7 seconds' where id = p_party returning * into p;
  update krazy.parties set end_at = start_at + krazy.round_ms(p) * interval '1 millisecond' where id = p_party;
  update krazy.party_seats set seen_at = now() where party = p_party and user_id is not null;
  perform krazy.party_plan(p_party);
end $$;

create function krazy.seat_points(r jsonb) returns integer language sql immutable set search_path = '' as $$ select coalesce(sum((x->>'base')::integer + (x->>'speed')::integer), 0)::integer from jsonb_array_elements(r) x $$;

/** The end of a ranked match: whoever has more points, and whoever stayed. */
create function krazy.party_settle(p_party uuid) returns void language plpgsql set search_path = '' as $$
declare p krazy.parties; a krazy.party_seats; b krazy.party_seats; fa integer; fb integer; won real; gain integer; loss integer; na integer; nb integer;
begin
  select * into p from krazy.parties where id = p_party;
  if p.mode <> 'ranked' then return; end if;
  select * into a from krazy.party_seats where party = p_party order by seat limit 1;
  select * into b from krazy.party_seats where party = p_party order by seat offset 1 limit 1;
  won := case when a.gone and not b.gone then 0 when b.gone and not a.gone then 1 when krazy.seat_points(a.rounds) = krazy.seat_points(b.rounds) then 0.5 when krazy.seat_points(a.rounds) > krazy.seat_points(b.rounds) then 1 else 0 end;
  if a.user_id is null or b.user_id is null then
    -- Against a bot nothing is lost, and past the first steps nothing is won either.
    if a.user_id is null then a := b; won := 1 - won; end if;
    fa := krazy.flames_of(a.user_id); na := fa + case when won = 1 and fa < 300 then 8 else 0 end;
    insert into krazy.flames (user_id, flames) values (a.user_id, na) on conflict (user_id) do update set flames = excluded.flames;
    update krazy.party_seats set flames_was = fa, flames_now = na where party = p_party and seat = a.seat;
    return;
  end if;
  fa := krazy.flames_of(a.user_id); fb := krazy.flames_of(b.user_id);
  if won = 0.5 then na := fa + 4; nb := fb + 4;
  else
    -- Beating someone above gives more. A loss costs less than a win gives, and never below nothing.
    gain := 20 + greatest(-10, least(10, (case when won = 1 then fb - fa else fa - fb end) / 25)); loss := round(gain * 0.6);
    na := case when won = 1 then fa + gain else greatest(0, fa - loss) end; nb := case when won = 1 then greatest(0, fb - loss) else fb + gain end;
  end if;
  insert into krazy.flames as f (user_id, flames, won, lost, drawn) values (a.user_id, na, (won = 1)::integer, (won = 0)::integer, (won = 0.5)::integer), (b.user_id, nb, (won = 0)::integer, (won = 1)::integer, (won = 0.5)::integer)
    on conflict (user_id) do update set flames = excluded.flames, won = f.won + excluded.won, lost = f.lost + excluded.lost, drawn = f.drawn + excluded.drawn;
  update krazy.party_seats set flames_was = case when seat = a.seat then fa else fb end, flames_now = case when seat = a.seat then na else nb end where party = p_party;
end $$;

/** Moves a party on by the clock. Called with its row locked, whenever anyone in it looks. */
create function krazy.party_step(p_party uuid) returns void language plpgsql set search_path = '' as $$
declare p krazy.parties; s krazy.party_seats; t timestamptz := clock_timestamp(); late boolean;
begin
  select * into p from krazy.parties where id = p_party;
  if p.status = 'open' then
    if p.mode <> 'party' then
      if t > p.created_at + (case when p.mode = 'quick' then interval '4 seconds' else interval '15 seconds' end) then
        perform krazy.party_bots(p_party, 2, case when p.mode = 'quick' then 0.35 else least(0.9, 0.3 + p.flames / 1500.0) end::real);
        perform krazy.party_go(p_party);
      end if;
      return;
    end if;
    -- Whoever left the room without a word frees the seat, and the room passes on.
    delete from krazy.party_seats where party = p_party and user_id is not null and seen_at < t - interval '90 seconds';
    if not exists (select 1 from krazy.party_seats where party = p_party and user_id is not null) then update krazy.parties set status = 'closed', ended_at = t where id = p_party; return; end if;
    if not exists (select 1 from krazy.party_seats where party = p_party and user_id = p.host) then
      update krazy.parties set host = (select user_id from krazy.party_seats where party = p_party and user_id is not null order by seat limit 1) where id = p_party;
    end if;
    return;
  end if;
  if p.status <> 'playing' or t < p.start_at then return; end if;
  -- Gone from the screen for long: a bot holds the seat, until they are back.
  update krazy.party_seats set bot = true where party = p_party and user_id is not null and not bot and seen_at < t - interval '25 seconds';
  perform krazy.party_plan(p_party);
  for s in select * from krazy.party_seats where party = p_party and bot and plan is not null and jsonb_array_length(rounds) = p.round loop
    if t >= p.start_at + (s.plan->>'ms')::integer * interval '1 millisecond' then
      update krazy.party_seats set rounds = rounds || jsonb_build_array(plan), plan = null, progress = 1 where party = p_party and seat = s.seat;
    end if;
  end loop;
  -- Once someone has it right, the others have a little longer and no more.
  if exists (select 1 from krazy.party_seats where party = p_party and (rounds->p.round->>'solved')::boolean) then
    update krazy.parties set end_at = least(end_at, t + interval '45 seconds') where id = p_party returning * into p;
  end if;
  late := t > p.end_at + interval '3 seconds';
  if late then
    update krazy.party_seats set rounds = rounds || jsonb_build_array(jsonb_build_object('base', least(50, round(50 * progress))::integer, 'speed', 0, 'ms', (extract(epoch from p.end_at - p.start_at) * 1000)::integer, 'solved', false, 'cut', true)), plan = null
      where party = p_party and jsonb_array_length(rounds) = p.round;
  end if;
  if exists (select 1 from krazy.party_seats where party = p_party and jsonb_array_length(rounds) <= p.round) then return; end if;
  if p.round + 1 >= p.total then
    update krazy.parties set status = 'done', ended_at = t where id = p_party;
    perform krazy.party_settle(p_party);
  else
    update krazy.parties set round = p.round + 1, start_at = t + interval '9 seconds' where id = p_party returning * into p;
    update krazy.parties set end_at = start_at + krazy.round_ms(p) * interval '1 millisecond' where id = p_party;
    update krazy.party_seats set progress = 0, plan = null where party = p_party;
    perform krazy.party_plan(p_party);
  end if;
end $$;

/** Out of every other game that has not begun: one is in one place. */
create function krazy.party_out(u uuid, but uuid) returns void language plpgsql set search_path = '' as $$
begin
  update krazy.parties p set status = 'closed', ended_at = now() where p.status = 'open' and p.mode <> 'party' and p.host = u and p.id is distinct from but;
  delete from krazy.party_seats s using krazy.parties p where p.id = s.party and p.status = 'open' and p.mode = 'party' and s.user_id = u and p.id is distinct from but;
end $$;
create function krazy.boards_ok(p_games text[], p_goods integer[], p_boards jsonb, n integer) returns void language plpgsql immutable set search_path = '' as $$
begin
  if p_games is null or cardinality(p_games) <> n or cardinality(p_goods) <> n or jsonb_typeof(p_boards) <> 'array' or jsonb_array_length(p_boards) <> n or length(p_boards::text) > 600000
    or exists (select 1 from unnest(p_games) g where g !~ '^[a-z-]{2,30}$') or exists (select 1 from unnest(p_goods) g where g is null or g not between 5000 and 1200000) then raise exception 'bad_boards'; end if;
end $$;

/** A quick or a ranked match: into one that waits, or a new one that waits for a moment. */
create function public.kz_party_find(p_mode text, p_level integer, p_games text[], p_goods integer[], p_boards jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v uuid := krazy.me(); mine integer := krazy.flames_of(v); n integer := case when p_mode = 'ranked' then 3 else 1 end; p krazy.parties;
begin
  if p_mode not in ('quick', 'ranked') then raise exception 'bad_mode'; end if;
  perform krazy.boards_ok(p_games, p_goods, p_boards, n);
  perform pg_advisory_xact_lock(hashtext('krazy.party.' || p_mode));
  delete from krazy.parties where created_at < now() - interval '2 days';
  perform krazy.party_out(v, null);
  -- The nearest in flames first; the longer someone waits, the wider it looks.
  select q.* into p from krazy.parties q join krazy.party_seats s on s.party = q.id and s.user_id = q.host
    where q.status = 'open' and q.mode = p_mode and q.host <> v and s.seen_at > now() - interval '5 seconds' and (p_mode = 'quick' or abs(q.flames - mine) <= 250 + 40 * extract(epoch from now() - q.created_at))
    order by abs(q.flames - mine), q.created_at limit 1 for update of q;
  if p.id is not null then
    insert into krazy.party_seats (party, seat, user_id, team) values (p.id, 1, v, 1);
    perform krazy.party_go(p.id);
  else
    insert into krazy.parties (mode, host, level, total, games, goods, boards, flames) values (p_mode, v, p_level, n, p_games, p_goods, p_boards, mine) returning * into p;
    insert into krazy.party_seats (party, seat, user_id) values (p.id, 0, v);
  end if;
  select * into p from krazy.parties where id = p.id;
  return krazy.party_json(p, v, true);
end $$;

/** A room of one's own, with a code to come in by. */
create function public.kz_party_new(p_level integer, p_total integer, p_teams boolean) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v uuid := krazy.me(); p krazy.parties; c text;
begin
  perform krazy.party_out(v, null);
  loop
    -- No letters or digits that look alike.
    select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::integer, 1), '') into c from generate_series(1, 5);
    exit when not exists (select 1 from krazy.parties where code = c);
  end loop;
  insert into krazy.parties (mode, code, host, level, total, teams) values ('party', c, v, p_level, greatest(1, least(5, p_total)), p_teams) returning * into p;
  insert into krazy.party_seats (party, seat, user_id) values (p.id, 0, v);
  return krazy.party_json(p, v, false);
end $$;

create function public.kz_party_join(p_code text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v uuid := krazy.me(); p krazy.parties; n smallint; t smallint;
begin
  select * into p from krazy.parties where code = upper(trim(p_code)) for update;
  if p.id is null or p.status = 'closed' then raise exception 'no_room'; end if;
  update krazy.party_calls set answered = true where party = p.id and user_id = v;
  if exists (select 1 from krazy.party_seats where party = p.id and user_id = v) then return krazy.party_json(p, v, false); end if;
  if p.status <> 'open' then raise exception 'room_started'; end if;
  select x into n from generate_series(0, 3) x where not exists (select 1 from krazy.party_seats where party = p.id and seat = x) order by x limit 1;
  if n is null then
    -- A bot gives its seat to a player.
    select seat into n from krazy.party_seats where party = p.id and user_id is null order by seat desc limit 1;
    if n is null then raise exception 'room_full'; end if;
    delete from krazy.party_seats where party = p.id and seat = n;
  end if;
  perform krazy.party_out(v, p.id);
  select case when count(*) filter (where team = 0) <= count(*) filter (where team = 1) then 0 else 1 end into t from krazy.party_seats where party = p.id;
  insert into krazy.party_seats (party, seat, user_id, team) values (p.id, n, v, t);
  return krazy.party_json(p, v, false);
end $$;

/** The room's settings, by whoever opened it; and one's own team and consent, by anyone. */
create function public.kz_party_set(p_party uuid, p_set jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v uuid := krazy.me(); p krazy.parties;
begin
  select * into p from krazy.parties where id = p_party for update;
  if p.id is null or not exists (select 1 from krazy.party_seats where party = p_party and user_id = v) then raise exception 'no_room'; end if;
  if p.status <> 'open' or p.mode <> 'party' then raise exception 'room_started'; end if;
  if p_set ? 'team' then update krazy.party_seats set team = (p_set->>'team')::smallint where party = p_party and user_id = v; end if;
  if p_set ? 'ok' then update krazy.party_seats set ok = (p_set->>'ok')::boolean where party = p_party and user_id = v; end if;
  if p.host = v then
    if p_set ? 'level' then update krazy.parties set level = (p_set->>'level')::smallint where id = p_party; end if;
    if p_set ? 'total' then update krazy.parties set total = greatest(1, least(5, (p_set->>'total')::integer)) where id = p_party; end if;
    if p_set ? 'teams' then
      update krazy.parties set teams = (p_set->>'teams')::boolean where id = p_party;
      update krazy.party_seats s set team = x.n % 2 from (select seat, row_number() over (order by seat) - 1 as n from krazy.party_seats where party = p_party) x where s.party = p_party and s.seat = x.seat;
    end if;
    if p_set ? 'pick' then
      update krazy.parties set pick = case when jsonb_typeof(p_set->'pick') = 'array' then (select array_agg(x) from jsonb_array_elements_text(p_set->'pick') x) end, long = coalesce((p_set->>'long')::boolean, false) where id = p_party;
      -- A new choice asks everyone again.
      update krazy.party_seats set ok = (user_id is null or user_id = v) where party = p_party;
    end if;
    if p_set ? 'bot' then
      if (p_set->>'bot')::boolean then perform krazy.party_bots(p_party, 1 + (select count(*)::integer from krazy.party_seats where party = p_party), 0.45);
      else delete from krazy.party_seats where party = p_party and seat = (select max(seat) from krazy.party_seats where party = p_party and user_id is null); end if;
    end if;
    if p_set ? 'out' then delete from krazy.party_seats where party = p_party and seat = (p_set->>'out')::smallint and user_id is distinct from v; end if;
  end if;
  select * into p from krazy.parties where id = p_party;
  return krazy.party_json(p, v, false);
end $$;

create function public.kz_party_start(p_party uuid, p_games text[], p_goods integer[], p_boards jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v uuid := krazy.me(); p krazy.parties; i integer; s krazy.party_seats;
begin
  select * into p from krazy.parties where id = p_party for update;
  if p.id is null or p.host is distinct from v then raise exception 'not_host'; end if;
  if p.status <> 'open' then return krazy.party_json(p, v, true); end if;
  perform krazy.boards_ok(p_games, p_goods, p_boards, p.total);
  delete from krazy.party_seats where party = p_party and user_id is not null and user_id <> v and seen_at < now() - interval '20 seconds';
  if p.long and exists (select 1 from krazy.party_seats where party = p_party and user_id is not null and not ok and user_id <> v) then raise exception 'not_agreed'; end if;
  if p.teams then
    perform krazy.party_bots(p_party, 4, 0.45);
    -- Two against two, whatever was asked for: the last ones over the count move across.
    while (select count(*) from krazy.party_seats where party = p_party and team = 0) <> 2 loop
      i := case when (select count(*) from krazy.party_seats where party = p_party and team = 0) > 2 then 0 else 1 end;
      update krazy.party_seats set team = 1 - i where party = p_party and seat = (select seat from krazy.party_seats where party = p_party and team = i order by (user_id is null) desc, seat desc limit 1);
    end loop;
  else perform krazy.party_bots(p_party, 2, 0.45); end if;
  update krazy.parties set games = p_games, goods = p_goods, boards = p_boards where id = p_party;
  perform krazy.party_go(p_party);
  select * into p from krazy.parties where id = p_party;
  return krazy.party_json(p, v, true);
end $$;

/** A look, about once a second: it says I am here, and moves the game on. */
create function public.kz_party(p_party uuid, p_boards boolean default false) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v uuid := krazy.me(); p krazy.parties; n smallint;
begin
  select * into p from krazy.parties where id = p_party for update;
  -- Back in one's own seat, unless it was given up.
  update krazy.party_seats set seen_at = now(), bot = gone, plan = case when gone then plan end where party = p_party and user_id = v returning seat into n;
  if n is null then raise exception 'no_room'; end if;
  perform krazy.party_step(p_party);
  select * into p from krazy.parties where id = p_party;
  return krazy.party_json(p, v, p_boards);
end $$;

create function public.kz_party_report(p_party uuid, p_round integer, p_progress real, p_result jsonb default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v uuid := krazy.me(); p krazy.parties; r jsonb;
begin
  select * into p from krazy.parties where id = p_party for update;
  if p.id is null then raise exception 'no_room'; end if;
  if p.status = 'playing' and p.round = p_round and clock_timestamp() >= p.start_at then
    if p_result is not null then
      r := jsonb_build_object('base', greatest(0, least(100, (p_result->>'base')::integer)), 'speed', greatest(0, least(50, (p_result->>'speed')::integer)), 'ms', greatest(0, least(1300000, (p_result->>'ms')::integer)), 'solved', coalesce((p_result->>'solved')::boolean, false));
      update krazy.party_seats set rounds = rounds || jsonb_build_array(r), progress = 1, seen_at = now() where party = p_party and user_id = v and not gone and jsonb_array_length(rounds) = p_round;
    else update krazy.party_seats set progress = greatest(0, least(1, p_progress)), seen_at = now() where party = p_party and user_id = v and not gone; end if;
  end if;
  perform krazy.party_step(p_party);
  select * into p from krazy.parties where id = p_party;
  return krazy.party_json(p, v, false);
end $$;

/** Out. Before it begins the seat is free again; after that a bot plays on, so the others can finish. */
create function public.kz_party_leave(p_party uuid) returns void language plpgsql security definer set search_path = '' as $$
declare v uuid := krazy.me(); p krazy.parties;
begin
  select * into p from krazy.parties where id = p_party for update;
  if p.status = 'open' then
    delete from krazy.party_seats where party = p_party and user_id = v;
    if p.mode <> 'party' or not exists (select 1 from krazy.party_seats where party = p_party and user_id is not null) then update krazy.parties set status = 'closed', ended_at = now() where id = p_party;
    elsif p.host = v then update krazy.parties set host = (select user_id from krazy.party_seats where party = p_party and user_id is not null order by seat limit 1) where id = p_party; end if;
  elsif p.status = 'playing' then
    update krazy.party_seats set gone = true, bot = true where party = p_party and user_id = v;
    -- One against one it is over there and then; a room goes on for as long as someone is in it.
    if p.mode = 'ranked' or not exists (select 1 from krazy.party_seats where party = p_party and user_id is not null and not gone) then
      update krazy.parties set status = 'done', ended_at = now() where id = p_party;
      perform krazy.party_settle(p_party);
    end if;
  end if;
end $$;

/** The same room once more: the first to ask opens it, and the others come in after. */
create function public.kz_party_again(p_party uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v uuid := krazy.me(); p krazy.parties; r jsonb;
begin
  select * into p from krazy.parties where id = p_party for update;
  if p.id is null or p.mode <> 'party' or p.status <> 'done' or not exists (select 1 from krazy.party_seats where party = p_party and user_id = v) then raise exception 'no_room'; end if;
  if p.next is not null and exists (select 1 from krazy.parties where id = p.next and status = 'open') then return public.kz_party_join((select code from krazy.parties where id = p.next)); end if;
  r := public.kz_party_new(p.level, p.total, p.teams);
  update krazy.parties set next = (r->>'id')::uuid where id = p_party;
  update krazy.parties set pick = p.pick, long = p.long where id = (r->>'id')::uuid;
  return r;
end $$;

create function public.kz_party_call(p_party uuid, p_friend uuid) returns void language plpgsql security definer set search_path = '' as $$
declare v uuid := krazy.me();
begin
  if not krazy.are_friends(v, p_friend) then raise exception 'not_friends'; end if;
  if not exists (select 1 from krazy.party_seats s join krazy.parties p on p.id = s.party where s.party = p_party and s.user_id = v and p.status = 'open' and p.mode = 'party') then raise exception 'no_room'; end if;
  insert into krazy.party_calls (party, user_id, by_id) values (p_party, p_friend, v) on conflict (party, user_id) do update set at = now(), rung_at = null, answered = false, by_id = v where krazy.party_calls.at < now() - interval '20 seconds';
end $$;
create function public.kz_party_no(p_party uuid) returns void language plpgsql security definer set search_path = '' as $$
declare v uuid := krazy.me();
begin update krazy.party_calls set answered = true where party = p_party and user_id = v; end $$;

/** Between games: my flames, rooms I am called to, and a game I am in the middle of. */
create function public.kz_party_news() returns jsonb language plpgsql security definer set search_path = '' as $$
declare v uuid := krazy.me();
begin
  return jsonb_build_object('flames', krazy.flames_of(v), 'record', (select jsonb_build_array(f.won, f.lost, f.drawn) from krazy.flames f where f.user_id = v),
    'calls', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'code', p.code, 'name', q.username, 'avatar', q.avatar, 'players', (select count(*) from krazy.party_seats s where s.party = p.id and s.user_id is not null)) order by c.at desc)
      from krazy.party_calls c join krazy.parties p on p.id = c.party join krazy.profiles q on q.id = c.by_id where c.user_id = v and not c.answered and p.status = 'open' and c.at > now() - interval '3 minutes'), '[]'::jsonb),
    'open', (select jsonb_build_object('id', p.id, 'mode', p.mode) from krazy.party_seats s join krazy.parties p on p.id = s.party where s.user_id = v and not s.gone and p.status = 'playing' and p.end_at > now() - interval '1 minute' order by p.created_at desc limit 1));
end $$;

/** The phones to ring for a room: everyone called to it by this player and not rung yet. */
create function public.kz_push_party(p_from uuid, p_party uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare who uuid[];
begin
  with rung as (update krazy.party_calls c set rung_at = now() where c.party = p_party and c.by_id = p_from and c.rung_at is null and not c.answered
      and not exists (select 1 from krazy.profiles p where p.id = c.user_id and p.seen_at > now() - interval '15 seconds') returning c.user_id)
    select array_agg(user_id) into who from rung;
  if who is null then return null; end if;
  return jsonb_build_object('from', (select username from krazy.profiles where id = p_from), 'code', (select code from krazy.parties where id = p_party),
    'subs', coalesce((select jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'keys', jsonb_build_object('p256dh', s.p256dh, 'auth', s.auth))) from krazy.push_subs s where s.user_id = any (who)), '[]'::jsonb));
end $$;

do $$ declare f record;
begin
  for f in select p.oid::regprocedure as sig, n.nspname, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where (n.nspname = 'krazy' and (p.proname like 'party\_%' or p.proname in ('flames_of', 'bot_plan', 'round_ms', 'seat_points', 'boards_ok'))) or (n.nspname = 'public' and (p.proname like 'kz\_party%' or p.proname = 'kz_push_party')) loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    if f.nspname = 'public' and f.proname <> 'kz_push_party' then execute format('grant execute on function %s to authenticated', f.sig); end if;
  end loop;
end $$;
grant execute on function public.kz_push_party(uuid, uuid) to service_role;
