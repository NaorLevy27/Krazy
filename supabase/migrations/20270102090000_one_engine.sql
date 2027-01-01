-- One set of rules for every game online. A room and a match with a friend now go by the same rounds
-- as the ranked one: three games are drawn and each throws one out, or the games were picked by hand;
-- whoever solves it first takes the round and it is over for all, and the answer is shown. In a room
-- of more than two the card fewest threw out is played, and the most rounds win.

alter table krazy.parties add column duo boolean not null default false;
/** Matches between two friends that ended, for the count between them: the rooms themselves are cleared after two days. */
create table krazy.bouts (party uuid primary key, a uuid not null references auth.users(id) on delete cascade, b uuid not null references auth.users(id) on delete cascade, winner uuid, at timestamptz not null default now());
create index bouts_a on krazy.bouts (a);
create index bouts_b on krazy.bouts (b);
alter table krazy.bouts enable row level security;
revoke all on krazy.bouts from public, anon, authenticated;

/** How many cards a round has: three to throw out of, or the one that was picked. */
create function krazy.party_per(p krazy.parties) returns integer language sql immutable set search_path = '' as $$ select cardinality(p.draws) / p.total $$;
/** Notes who won between two friends, once. */
create function krazy.party_bout(p_party uuid) returns void language plpgsql set search_path = '' as $$
declare p krazy.parties; a krazy.party_seats; b krazy.party_seats; wa integer; wb integer;
begin
  select * into p from krazy.parties where id = p_party;
  if not p.duo then return; end if;
  select * into a from krazy.party_seats where party = p_party and user_id is not null order by seat limit 1;
  select * into b from krazy.party_seats where party = p_party and user_id is not null order by seat offset 1 limit 1;
  if b.user_id is null then return; end if;
  select coalesce(max(w.wins) filter (where w.side = a.seat), 0), coalesce(max(w.wins) filter (where w.side = b.seat), 0) into wa, wb from krazy.party_wins(p_party) w;
  insert into krazy.bouts (party, a, b, winner) values (p_party, a.user_id, b.user_id, case when a.gone and not b.gone then b.user_id when b.gone and not a.gone then a.user_id when wa > wb then a.user_id when wb > wa then b.user_id end) on conflict do nothing;
end $$;
revoke all on function krazy.party_per(krazy.parties), krazy.party_bout(uuid) from public, anon, authenticated;


/** The most a round may take; a long game, which everyone agreed to, has up to twenty minutes. */
create or replace function krazy.round_ms(p krazy.parties) returns integer language sql immutable set search_path = '' as $$
  select case when p.long then least(1200000, greatest(120000, 2 * coalesce(p.goods[p.round + 1], 60000))) when p.draws is not null then least(300000, greatest(120000, 3 * coalesce(p.goods[p.round + 1], 60000))) else least(1200000, greatest(420000, 5 * coalesce(p.goods[p.round + 1], 60000))) end
$$;

create or replace function krazy.party_draw(p_party uuid, p_at timestamptz) returns void language plpgsql set search_path = '' as $$
begin
  update krazy.parties p set draw_at = p_at, ban_until = p_at + case when krazy.party_per(p) = 3 then interval '8 seconds' else interval '0' end, start_at = p_at + interval '13 seconds', end_at = p_at + interval '10 minutes' where p.id = p_party;
  update krazy.party_seats set ban = null, open = null where party = p_party;
end $$;

create or replace function krazy.party_drawn(p_party uuid) returns void language plpgsql set search_path = '' as $$
declare p krazy.parties; t timestamptz := clock_timestamp(); k integer;
begin
  select * into p from krazy.parties where id = p_party;
  if t < p.draw_at then return; end if;
  if krazy.party_per(p) = 3 and t < p.ban_until and exists (select 1 from krazy.party_seats where party = p_party and ban is null and not bot and not gone) then return; end if;
  if krazy.party_per(p) = 3 then
  update krazy.party_seats set ban = floor(random() * 3)::smallint where party = p_party and ban is null;
  -- Between two there is always one that nobody threw out. Among more, the one that fewest did.
  select x into k from generate_series(0, 2) x order by (select count(*) from krazy.party_seats where party = p_party and ban = x), random() limit 1;
  k := p.round * 3 + k;
  else k := p.round; end if;
  update krazy.parties set games = games || draws[k + 1], goods = goods || draw_goods[k + 1], boards = boards || jsonb_build_array(draw_boards -> k), start_at = t + interval '5 seconds' where id = p_party returning * into p;
  update krazy.parties set end_at = start_at + krazy.round_ms(p) * interval '1 millisecond' where id = p_party;
  perform krazy.party_plan(p_party);
end $$;

/** What a bot will do, in the same numbers a player's round is compared by. */
create or replace function krazy.party_plan(p_party uuid) returns void language plpgsql set search_path = '' as $$
declare p krazy.parties; s krazy.party_seats;
begin
  select * into p from krazy.parties where id = p_party;
  if p.goods[p.round + 1] is null then return; end if;
  for s in select * from krazy.party_seats where party = p_party and bot and plan is null and jsonb_array_length(rounds) = p.round loop
    update krazy.party_seats set plan = b.r || jsonb_build_object('acc', 1, 'at', case when (b.r->>'solved')::boolean then 1 else least(0.95, (b.r->>'base')::numeric / 80) end)
      || case p.games[p.round + 1] when 'trivia' then jsonb_build_object('score', round(10 * least(80, (b.r->>'base')::numeric - (b.r->>'speed')::numeric) / 80)) when 'magnitudle' then jsonb_build_object('score', round(500 * least(80, (b.r->>'base')::numeric - (b.r->>'speed')::numeric) / 80)) else '{}'::jsonb end
      from (select krazy.bot_plan(p.goods[p.round + 1], s.skill, krazy.round_ms(p)) as r) b where party = p_party and seat = s.seat;
  end loop;
end $$;

create or replace function krazy.party_json(p krazy.parties, viewer uuid, with_boards boolean) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'code', p.code, 'mode', p.mode, 'status', p.status, 'host', (select h.seat from krazy.party_seats h where h.party = p.id and h.user_id = p.host),
    'me', (select m.seat from krazy.party_seats m where m.party = p.id and m.user_id = viewer), 'teams', p.teams, 'level', p.level, 'total', p.total, 'pick', p.pick, 'long', p.long, 'duo', p.duo,
    'games', p.games, 'round', p.round, 'startAt', p.start_at, 'endAt', p.end_at, 'createdAt', p.created_at, 'next', p.next, 'now', clock_timestamp(),
    'seats', (select jsonb_agg(jsonb_build_object('seat', s.seat, 'id', coalesce(s.user_id::text, 'bot' || s.seat), 'name', coalesce(q.username, s.name), 'avatar', coalesce(q.avatar, s.look),
      'bot', s.bot, 'human', s.user_id is not null, 'team', s.team, 'ok', s.ok, 'here', s.user_id is null or s.seen_at > now() - interval '12 seconds', 'rounds', s.rounds,
      'progress', case when s.bot and s.plan is not null and p.start_at is not null then least(0.95, greatest(0, extract(epoch from clock_timestamp() - p.start_at) * 1000 / (s.plan->>'ms')::real)) else s.progress end,
      'flames', case when p.mode = 'ranked' and s.user_id is not null then coalesce(s.flames_now, krazy.flames_of(s.user_id)) end, 'flamesWas', s.flames_was, 'gone', s.gone,
      'banned', s.ban is not null, 'ban', s.ban) order by s.seat)
      from krazy.party_seats s left join krazy.profiles q on q.id = s.user_id where s.party = p.id))
    || case when p.draws is null then '{}'::jsonb else jsonb_build_object('bans', true, 'drawAt', p.draw_at, 'banUntil', p.ban_until,
      'draw', case when p.status = 'playing' and clock_timestamp() >= p.draw_at then to_jsonb(p.draws[p.round * krazy.party_per(p) + 1 : (p.round + 1) * krazy.party_per(p)]) end) end
    -- While it waits: how many are looking, and how many of them came before.
    || case when p.status = 'open' and p.mode = 'ranked' then jsonb_build_object('queue', (select jsonb_build_array(1 + count(*) filter (where q.created_at < p.created_at), 1 + count(*))
      from krazy.parties q join krazy.party_seats s on s.party = q.id where q.status = 'open' and q.mode = 'ranked' and q.id <> p.id and s.seen_at > now() - interval '12 seconds')) else '{}'::jsonb end
    -- The friend that was asked said no.
    || case when p.duo and p.status = 'open' and exists (select 1 from krazy.party_calls c where c.party = p.id and c.answered and not exists (select 1 from krazy.party_seats s where s.party = p.id and s.user_id = c.user_id)) then jsonb_build_object('no', true) else '{}'::jsonb end
    || case when p.duo and p.status = 'open' then jsonb_build_object('called', (select c.user_id from krazy.party_calls c where c.party = p.id order by c.at desc limit 1)) else '{}'::jsonb end
    || case when with_boards then jsonb_build_object('boards', p.boards) else '{}'::jsonb end
$$;

create or replace function krazy.party_step(p_party uuid) returns void language plpgsql set search_path = '' as $$
declare p krazy.parties; s krazy.party_seats; t timestamptz := clock_timestamp(); late boolean;
begin
  select * into p from krazy.parties where id = p_party;
  if p.status = 'open' then
    -- A quick or a ranked match waits for a player, for as long as it takes. Bots are for practice.
    if p.mode <> 'party' then return; end if;
    -- Whoever left the room without a word frees the seat, and the room passes on.
    delete from krazy.party_seats where party = p_party and user_id is not null and seen_at < t - interval '90 seconds';
    if not exists (select 1 from krazy.party_seats where party = p_party and user_id is not null) then update krazy.parties set status = 'closed', ended_at = t where id = p_party; return; end if;
    if not exists (select 1 from krazy.party_seats where party = p_party and user_id = p.host) then
      update krazy.parties set host = (select user_id from krazy.party_seats where party = p_party and user_id is not null order by seat limit 1) where id = p_party;
    end if;
    return;
  end if;
  if p.status <> 'playing' then return; end if;
  if p.draws is not null and cardinality(p.games) <= p.round then
    perform krazy.party_drawn(p_party);
    return;
  end if;
  if t < p.start_at then return; end if;
  if p.draws is not null then
    -- Nobody plays for whoever dropped off. Twenty seconds to come back, and then this round is lost, not the match.
    update krazy.party_seats set plan = null, rounds = rounds || jsonb_build_array(jsonb_build_object('base', 0, 'speed', 0, 'ms', (extract(epoch from t - p.start_at) * 1000)::integer, 'solved', false, 'cut', true, 'at', progress, 'away', true))
      where party = p_party and user_id is not null and not bot and not gone and seen_at < t - interval '20 seconds' and jsonb_array_length(rounds) = p.round and t > p.start_at + interval '5 seconds';
    if (select count(*) from krazy.party_seats where party = p_party and jsonb_array_length(rounds) = p.round) = 1
      and not exists (select 1 from krazy.party_seats where party = p_party and jsonb_array_length(rounds) > p.round and rounds->p.round->'away' is null) then
      update krazy.party_seats set progress = 1, rounds = rounds || jsonb_build_array(jsonb_build_object('base', 0, 'speed', 0, 'ms', (extract(epoch from t - p.start_at) * 1000)::integer, 'solved', false, 'cut', true, 'at', progress, 'walk', true))
        where party = p_party and jsonb_array_length(rounds) = p.round;
    end if;
  end if;
  -- Gone from the screen for long: a bot holds the seat, until they are back.
  update krazy.party_seats set bot = true where p.draws is null and party = p_party and user_id is not null and not bot and seen_at < t - interval '25 seconds';
  perform krazy.party_plan(p_party);
  for s in select * from krazy.party_seats where party = p_party and bot and plan is not null and jsonb_array_length(rounds) = p.round loop
    if t >= p.start_at + (s.plan->>'ms')::integer * interval '1 millisecond' then
      update krazy.party_seats set rounds = rounds || jsonb_build_array(plan), plan = null, progress = 1 where party = p_party and seat = s.seat;
    end if;
  end loop;
  if p.draws is not null then
    -- A race is over for both the moment one has it right. What the other had done by then is kept as it was.
    if not krazy.counts_answers(p.games[p.round + 1]) and exists (select 1 from krazy.party_seats where party = p_party and (rounds->p.round->>'solved')::boolean) then
      perform krazy.party_cut(p_party, p.round, (extract(epoch from t - p.start_at) * 1000)::integer);
    elsif exists (select 1 from krazy.party_seats where party = p_party and jsonb_array_length(rounds) > p.round) then
      -- Ended without solving it, or in a game that counts right answers: a little longer for the other, and no more.
      update krazy.parties set end_at = least(end_at, t + greatest(45000, case when p.long then coalesce(p.goods[p.round + 1], 0) else 0 end) * interval '1 millisecond') where id = p_party returning * into p;
    end if;
  -- In a room, once someone has it right the others go on to their own end. This is only for a phone put away.
  elsif exists (select 1 from krazy.party_seats where party = p_party and (rounds->p.round->>'solved')::boolean) then
    update krazy.parties set end_at = least(end_at, t + greatest(180000, 2 * coalesce(p.goods[p.round + 1], 60000)) * interval '1 millisecond') where id = p_party returning * into p;
  end if;
  late := t > p.end_at + interval '3 seconds';
  if late and p.draws is not null then
    perform krazy.party_cut(p_party, p.round, (extract(epoch from p.end_at - p.start_at) * 1000)::integer);
  elsif late then
    update krazy.party_seats set rounds = rounds || jsonb_build_array(jsonb_build_object('base', least(80, round(80 * progress))::integer, 'speed', 0, 'ms', (extract(epoch from p.end_at - p.start_at) * 1000)::integer, 'solved', false, 'cut', true)), plan = null
      where party = p_party and jsonb_array_length(rounds) = p.round;
  end if;
  if exists (select 1 from krazy.party_seats where party = p_party and jsonb_array_length(rounds) <= p.round) then return; end if;
  -- It is over once nobody can catch up with the first.
  if p.round + 1 >= p.total or (select coalesce(max(x.wins) filter (where x.n = 1), 0) > coalesce(max(x.wins) filter (where x.n = 2), 0) + p.total - p.round - 1 from (select w.wins, row_number() over (order by w.wins desc) as n from krazy.party_wins(p_party) w) x) then
    update krazy.parties set status = 'done', ended_at = t where id = p_party;
    perform krazy.party_settle(p_party);
    perform krazy.party_bout(p_party);
  elsif p.draws is not null then
    update krazy.parties set round = p.round + 1 where id = p_party;
    update krazy.party_seats set progress = 0, plan = null where party = p_party;
    perform krazy.party_draw(p_party, t + interval '5 seconds');
  else
    update krazy.parties set round = p.round + 1, start_at = t + interval '15 seconds' where id = p_party returning * into p;
    update krazy.parties set end_at = start_at + krazy.round_ms(p) * interval '1 millisecond' where id = p_party;
    update krazy.party_seats set progress = 0, plan = null where party = p_party;
    perform krazy.party_plan(p_party);
  end if;
end $$;

create or replace function public.kz_party_join(p_code text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v uuid := krazy.me(); p krazy.parties; n smallint; t smallint;
begin
  select * into p from krazy.parties where code = upper(trim(p_code)) for update;
  if p.id is null or p.status = 'closed' then raise exception 'no_room'; end if;
  update krazy.party_calls set answered = true where party = p.id and user_id = v;
  if exists (select 1 from krazy.party_seats where party = p.id and user_id = v) then return krazy.party_json(p, v, false); end if;
  if p.status <> 'open' then raise exception 'room_started'; end if;
  select x into n from generate_series(0, case when p.duo then 1 else 3 end) x where not exists (select 1 from krazy.party_seats where party = p.id and seat = x) order by x limit 1;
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

create or replace function public.kz_party_leave(p_party uuid) returns void language plpgsql security definer set search_path = '' as $$
declare v uuid := krazy.me(); p krazy.parties;
begin
  select * into p from krazy.parties where id = p_party for update;
  if p.status = 'open' then
    delete from krazy.party_seats where party = p_party and user_id = v;
    if p.mode <> 'party' or (p.duo and p.host = v) or not exists (select 1 from krazy.party_seats where party = p_party and user_id is not null) then update krazy.parties set status = 'closed', ended_at = now() where id = p_party;
    elsif p.host = v then update krazy.parties set host = (select user_id from krazy.party_seats where party = p_party and user_id is not null order by seat limit 1) where id = p_party; end if;
  elsif p.status = 'playing' then
    update krazy.party_seats set gone = true, bot = true where party = p_party and user_id = v;
    -- One against one it is over there and then; a room goes on for as long as someone is in it.
    if p.mode = 'ranked' or p.duo or not exists (select 1 from krazy.party_seats where party = p_party and user_id is not null and not gone) then
      update krazy.parties set status = 'done', ended_at = now() where id = p_party;
      perform krazy.party_settle(p_party);
      perform krazy.party_bout(p_party);
    end if;
  end if;
end $$;

/** A match with a friend: a room for the two, and the friend is called to it. */
create function public.kz_party_duo(p_friend uuid, p_level integer, p_total integer, p_pick text[] default null, p_long boolean default false) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v uuid := krazy.me(); r jsonb; p krazy.parties;
begin
  if not krazy.are_friends(v, p_friend) then raise exception 'not_friends'; end if;
  if p_total not in (1, 3, 5) or p_level not between 1 and 5 or cardinality(p_pick) > p_total then raise exception 'bad_boards'; end if;
  r := public.kz_party_new(p_level, p_total, false);
  update krazy.parties set duo = true, pick = p_pick, long = coalesce(p_long, false) where id = (r->>'id')::uuid returning * into p;
  perform public.kz_party_call(p.id, p_friend);
  return krazy.party_json(p, v, false);
end $$;
revoke all on function public.kz_party_duo(uuid, integer, integer, text[], boolean) from public, anon;
grant execute on function public.kz_party_duo(uuid, integer, integer, text[], boolean) to authenticated;


create or replace function public.kz_party_again(p_party uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v uuid := krazy.me(); p krazy.parties; r jsonb;
begin
  select * into p from krazy.parties where id = p_party for update;
  if p.id is null or p.mode <> 'party' or p.status <> 'done' or not exists (select 1 from krazy.party_seats where party = p_party and user_id = v) then raise exception 'no_room'; end if;
  if p.next is not null and exists (select 1 from krazy.parties where id = p.next and status = 'open') then return public.kz_party_join((select code from krazy.parties where id = p.next)); end if;
  r := public.kz_party_new(p.level, p.total, p.teams);
  update krazy.parties set next = (r->>'id')::uuid where id = p_party;
  update krazy.parties set pick = p.pick, long = p.long, duo = p.duo where id = (r->>'id')::uuid returning * into p;
  if p.duo then insert into krazy.party_calls (party, user_id, by_id) select p.id, s.user_id, v from krazy.party_seats s where s.party = p_party and s.user_id is not null and s.user_id <> v and not s.gone on conflict do nothing; end if;
  return krazy.party_json(p, v, false);
end $$;

drop function public.kz_party_start(uuid, text[], integer[], jsonb);
create function public.kz_party_start(p_party uuid, p_games text[], p_goods integer[], p_boards jsonb, p_rules integer default 1) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v uuid := krazy.me(); p krazy.parties; i integer; s krazy.party_seats;
begin
  select * into p from krazy.parties where id = p_party for update;
  if p.id is null or p.host is distinct from v then raise exception 'not_host'; end if;
  if p.status <> 'open' then return krazy.party_json(p, v, true); end if;
  -- An app that knows only the rules from before has to be updated first.
  if coalesce(p_rules, 1) < 2 then raise exception 'old_app'; end if;
  perform krazy.boards_ok(p_games, p_goods, p_boards, p.total * case when p.pick is null then 3 else 1 end);
  delete from krazy.party_seats where party = p_party and user_id is not null and user_id <> v and seen_at < now() - interval '20 seconds';
  if p.duo and (select count(*) from krazy.party_seats where party = p_party and user_id is not null) < 2 then raise exception 'alone'; end if;
  if p.long and not p.duo and exists (select 1 from krazy.party_seats where party = p_party and user_id is not null and not ok and user_id <> v) then raise exception 'not_agreed'; end if;
  if p.teams then
    perform krazy.party_bots(p_party, 4, 0.45);
    -- Two against two, whatever was asked for: the last ones over the count move across.
    while (select count(*) from krazy.party_seats where party = p_party and team = 0) <> 2 loop
      i := case when (select count(*) from krazy.party_seats where party = p_party and team = 0) > 2 then 0 else 1 end;
      update krazy.party_seats set team = 1 - i where party = p_party and seat = (select seat from krazy.party_seats where party = p_party and team = i order by (user_id is null) desc, seat desc limit 1);
    end loop;
  elsif not p.duo then perform krazy.party_bots(p_party, 2, 0.45); end if;
  update krazy.parties set games = '{}', goods = '{}', boards = '[]', draws = p_games, draw_goods = p_goods, draw_boards = p_boards where id = p_party;
  perform krazy.party_go(p_party);
  select * into p from krazy.parties where id = p_party;
  return krazy.party_json(p, v, true);
end $$;
revoke all on function public.kz_party_start(uuid, text[], integer[], jsonb, integer) from public, anon;
grant execute on function public.kz_party_start(uuid, text[], integer[], jsonb, integer) to authenticated;

create or replace function public.kz_party_news() returns jsonb language plpgsql security definer set search_path = '' as $$
declare v uuid := krazy.me();
begin
  perform krazy.flames_roll(v);
  return jsonb_build_object('flames', krazy.flames_of(v), 'season', (select jsonb_build_object('id', f.season, 'peak', f.peak, 'last', f.last_season, 'lastPeak', f.last_peak) from krazy.flames f where f.user_id = v), 'record', (select jsonb_build_array(f.won, f.lost, f.drawn) from krazy.flames f where f.user_id = v),
    'calls', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'code', p.code, 'name', q.username, 'avatar', q.avatar, 'duo', p.duo, 'total', p.total, 'level', p.level, 'pick', p.pick, 'long', p.long, 'players', (select count(*) from krazy.party_seats s where s.party = p.id and s.user_id is not null)) order by c.at desc)
      from krazy.party_calls c join krazy.parties p on p.id = c.party join krazy.profiles q on q.id = c.by_id where c.user_id = v and not c.answered and p.status = 'open' and c.at > now() - interval '3 minutes'), '[]'::jsonb),
    'open', (select jsonb_build_object('id', p.id, 'mode', p.mode) from krazy.party_seats s join krazy.parties p on p.id = s.party where s.user_id = v and not s.gone and p.status = 'playing' and p.end_at > now() - interval '1 minute' order by p.created_at desc limit 1));
end $$;

create or replace function public.kz_social() returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v uuid := krazy.me();
begin
  update krazy.profiles set seen_at = now() where id = v;
  update krazy.duels set status = 'cancelled', ended_at = now() where v in (host, guest) and status = 'invited' and created_at < now() - interval '1 hour';
  perform krazy.close_late(v);
  -- A turn waits three days. Then whoever played wins; if nobody did, it is dropped.
  update krazy.duels d set ended_at = now(),
      winner = (select x.user_id from krazy.duel_players x where x.duel_id = d.id and x.finished_at is not null and not x.gave_up limit 1),
      status = case when exists (select 1 from krazy.duel_players x where x.duel_id = d.id and x.finished_at is not null) then 'done' else 'cancelled' end
    where v in (host, guest) and status = 'playing' and mode = 'turns' and created_at < now() - interval '3 days';
  return jsonb_build_object(
    'now', now(),
    'me', (select krazy.person(p) from krazy.profiles p where p.id = v),
    'friends', coalesce((
      select jsonb_agg(krazy.person(p) || jsonb_build_object(
        'wins', (select count(*) from krazy.duels d where d.status = 'done' and d.winner = v and p.id in (d.host, d.guest)) + (select count(*) from krazy.bouts o where o.winner = v and p.id in (o.a, o.b)),
        'losses', (select count(*) from krazy.duels d where d.status = 'done' and d.winner = p.id and v in (d.host, d.guest)) + (select count(*) from krazy.bouts o where o.winner = p.id and v in (o.a, o.b))) order by p.username)
      from krazy.friendships f join krazy.profiles p on p.id = case when f.a = v then f.b else f.a end
      where v in (f.a, f.b) and f.accepted), '[]'::jsonb),
    'asking', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.username, 'mine', f.asked_by = v) order by f.created_at)
      from krazy.friendships f join krazy.profiles p on p.id = case when f.a = v then f.b else f.a end
      where v in (f.a, f.b) and not f.accepted), '[]'::jsonb),
    'duels', coalesce((
      select jsonb_agg(krazy.duel_json(d, v, false) order by d.created_at desc)
      from (select * from krazy.duels where v in (host, guest) and (status in ('invited', 'playing') or created_at > now() - interval '14 days') order by status in ('invited', 'playing') desc, created_at desc limit 50) d), '[]'::jsonb),
    'duelWins', (select count(*) from krazy.duels d where d.status = 'done' and d.winner = v));
end $$;
