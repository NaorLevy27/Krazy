-- Ranked, round by round: three games are drawn, each of the two throws one out, and the one that is
-- left is played. Whoever solves it first takes the round, and nobody waits for the other to end.
-- Then how it went, and the next draw. The best of five.

alter table krazy.parties add column draws text[], add column draw_goods integer[], add column draw_boards jsonb, add column draw_at timestamptz, add column ban_until timestamptz;
alter table krazy.party_seats add column ban smallint check (ban between 0 and 2);

/** The draw of the round that comes, from this moment: time to throw one out, then a look at what is left. */
create function krazy.party_draw(p_party uuid, p_at timestamptz) returns void language plpgsql set search_path = '' as $$
begin
  update krazy.parties set draw_at = p_at, ban_until = p_at + interval '13 seconds', start_at = p_at + interval '18 seconds', end_at = p_at + interval '10 minutes' where id = p_party;
  update krazy.party_seats set ban = null where party = p_party;
end $$;

/** Once both threw one out, or the time is up, what is left is the game. Luck chooses for whoever did not. */
create function krazy.party_drawn(p_party uuid) returns void language plpgsql set search_path = '' as $$
declare p krazy.parties; t timestamptz := clock_timestamp(); k integer;
begin
  select * into p from krazy.parties where id = p_party;
  if t < p.draw_at then return; end if;
  if t < p.ban_until and exists (select 1 from krazy.party_seats where party = p_party and ban is null and not bot and not gone) then return; end if;
  update krazy.party_seats set ban = floor(random() * 3)::smallint where party = p_party and ban is null;
  select x into k from generate_series(0, 2) x where not exists (select 1 from krazy.party_seats where party = p_party and ban = x) order by random() limit 1;
  k := p.round * 3 + k;
  update krazy.parties set games = games || draws[k + 1], goods = goods || draw_goods[k + 1], boards = boards || jsonb_build_array(draw_boards -> k), start_at = t + interval '5 seconds' where id = p_party returning * into p;
  update krazy.parties set end_at = start_at + krazy.round_ms(p) * interval '1 millisecond' where id = p_party;
  perform krazy.party_plan(p_party);
end $$;
revoke all on function krazy.party_draw(uuid, timestamptz), krazy.party_drawn(uuid) from public, anon, authenticated;

create or replace function krazy.party_plan(p_party uuid) returns void language plpgsql set search_path = '' as $$
declare p krazy.parties; s krazy.party_seats;
begin
  select * into p from krazy.parties where id = p_party;
  if p.goods[p.round + 1] is null then return; end if;
  for s in select * from krazy.party_seats where party = p_party and bot and plan is null and jsonb_array_length(rounds) = p.round loop
    update krazy.party_seats set plan = krazy.bot_plan(p.goods[p.round + 1], s.skill, krazy.round_ms(p)) where party = p_party and seat = s.seat;
  end loop;
end $$;

create or replace function krazy.party_go(p_party uuid) returns void language plpgsql set search_path = '' as $$
declare p krazy.parties;
begin
  update krazy.parties set status = 'playing', round = 0, start_at = now() + interval '7 seconds' where id = p_party returning * into p;
  update krazy.parties set end_at = start_at + krazy.round_ms(p) * interval '1 millisecond' where id = p_party;
  update krazy.party_seats set seen_at = now() where party = p_party and user_id is not null;
  if p.draws is not null then perform krazy.party_draw(p_party, now() + interval '6 seconds'); else perform krazy.party_plan(p_party); end if;
end $$;

create or replace function krazy.party_json(p krazy.parties, viewer uuid, with_boards boolean) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'code', p.code, 'mode', p.mode, 'status', p.status, 'host', (select h.seat from krazy.party_seats h where h.party = p.id and h.user_id = p.host),
    'me', (select m.seat from krazy.party_seats m where m.party = p.id and m.user_id = viewer), 'teams', p.teams, 'level', p.level, 'total', p.total, 'pick', p.pick, 'long', p.long,
    'games', p.games, 'round', p.round, 'startAt', p.start_at, 'endAt', p.end_at, 'createdAt', p.created_at, 'next', p.next, 'now', clock_timestamp(),
    'seats', (select jsonb_agg(jsonb_build_object('seat', s.seat, 'id', coalesce(s.user_id::text, 'bot' || s.seat), 'name', coalesce(q.username, s.name), 'avatar', coalesce(q.avatar, s.look),
      'bot', s.bot, 'human', s.user_id is not null, 'team', s.team, 'ok', s.ok, 'here', s.user_id is null or s.seen_at > now() - interval '12 seconds', 'rounds', s.rounds,
      'progress', case when s.bot and s.plan is not null and p.start_at is not null then least(0.95, greatest(0, extract(epoch from clock_timestamp() - p.start_at) * 1000 / (s.plan->>'ms')::real)) else s.progress end,
      'flames', case when p.mode = 'ranked' and s.user_id is not null then coalesce(s.flames_now, krazy.flames_of(s.user_id)) end, 'flamesWas', s.flames_was, 'gone', s.gone,
      -- What the other one threw out is told once both have.
      'banned', s.ban is not null, 'ban', case when s.user_id = viewer or cardinality(p.games) > p.round then s.ban end) order by s.seat)
      from krazy.party_seats s left join krazy.profiles q on q.id = s.user_id where s.party = p.id))
    || case when p.draws is null then '{}'::jsonb else jsonb_build_object('bans', true, 'drawAt', p.draw_at, 'banUntil', p.ban_until,
      'draw', case when p.status = 'playing' and clock_timestamp() >= p.draw_at then to_jsonb(p.draws[p.round * 3 + 1 : p.round * 3 + 3]) end) end
    || case when with_boards then jsonb_build_object('boards', p.boards) else '{}'::jsonb end
$$;

create or replace function krazy.party_step(p_party uuid) returns void language plpgsql set search_path = '' as $$
declare p krazy.parties; s krazy.party_seats; t timestamptz := clock_timestamp(); late boolean; first integer;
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
  -- Gone from the screen for long: a bot holds the seat, until they are back.
  update krazy.party_seats set bot = true where party = p_party and user_id is not null and not bot and seen_at < t - interval '25 seconds';
  perform krazy.party_plan(p_party);
  for s in select * from krazy.party_seats where party = p_party and bot and plan is not null and jsonb_array_length(rounds) = p.round loop
    if t >= p.start_at + (s.plan->>'ms')::integer * interval '1 millisecond' then
      update krazy.party_seats set rounds = rounds || jsonb_build_array(plan), plan = null, progress = 1 where party = p_party and seat = s.seat;
    end if;
  end loop;
  if p.mode = 'ranked' then
    -- The first to solve takes the round, and it is over for both. What the other had done stays, under the winner's.
    if not (p.games[p.round + 1] = any (array['trivia', 'magnitudle'])) then
      -- Above whatever the other got without solving it.
      select greatest(1, max((rounds->p.round->>'base')::integer) filter (where (rounds->p.round->>'solved')::boolean), 1 + max((rounds->p.round->>'base')::integer) filter (where not (rounds->p.round->>'solved')::boolean))
        into first from krazy.party_seats where party = p_party having bool_or((rounds->p.round->>'solved')::boolean);
    end if;
    if first is not null then
      update krazy.party_seats set rounds = jsonb_set(rounds, array[p.round::text, 'base'], to_jsonb(first)) where party = p_party and (rounds->p.round->>'solved')::boolean;
      update krazy.party_seats set rounds = rounds || jsonb_build_array(jsonb_build_object('base', greatest(0, least(first - 1, round(80 * progress)::integer)), 'speed', 0, 'ms', greatest(0, (extract(epoch from t - p.start_at) * 1000)::integer), 'solved', false, 'cut', true)), plan = null
        where party = p_party and jsonb_array_length(rounds) = p.round;
    elsif exists (select 1 from krazy.party_seats where party = p_party and jsonb_array_length(rounds) > p.round) then
      -- Ended without solving it, or in a game that counts right answers: a little longer for the other, and no more.
      update krazy.parties set end_at = least(end_at, t + interval '45 seconds') where id = p_party returning * into p;
    end if;
  -- In a room, once someone has it right the others go on to their own end. This is only for a phone put away.
  elsif exists (select 1 from krazy.party_seats where party = p_party and (rounds->p.round->>'solved')::boolean) then
    update krazy.parties set end_at = least(end_at, t + greatest(180000, 2 * coalesce(p.goods[p.round + 1], 60000)) * interval '1 millisecond') where id = p_party returning * into p;
  end if;
  late := t > p.end_at + interval '3 seconds';
  if late then
    update krazy.party_seats set rounds = rounds || jsonb_build_array(jsonb_build_object('base', least(80, round(80 * progress))::integer, 'speed', 0, 'ms', (extract(epoch from p.end_at - p.start_at) * 1000)::integer, 'solved', false, 'cut', true)), plan = null
      where party = p_party and jsonb_array_length(rounds) = p.round;
  end if;
  if exists (select 1 from krazy.party_seats where party = p_party and jsonb_array_length(rounds) <= p.round) then return; end if;
  -- Between two sides it is over as soon as one has taken more than half of the rounds.
  if p.round + 1 >= p.total or ((select count(distinct case when p.teams then team else seat end) from krazy.party_seats where party = p_party) = 2
    and (select max(w.wins) from krazy.party_wins(p_party) w) > p.total / 2) then
    update krazy.parties set status = 'done', ended_at = t where id = p_party;
    perform krazy.party_settle(p_party);
  elsif p.draws is not null then
    update krazy.parties set round = p.round + 1 where id = p_party;
    update krazy.party_seats set progress = 0, plan = null where party = p_party;
    perform krazy.party_draw(p_party, t + interval '12 seconds');
  else
    update krazy.parties set round = p.round + 1, start_at = t + case when p.mode = 'ranked' then interval '9 seconds' else interval '15 seconds' end where id = p_party returning * into p;
    update krazy.parties set end_at = start_at + krazy.round_ms(p) * interval '1 millisecond' where id = p_party;
    update krazy.party_seats set progress = 0, plan = null where party = p_party;
    perform krazy.party_plan(p_party);
  end if;
end $$;

create or replace function public.kz_party_find(p_mode text, p_level integer, p_games text[], p_goods integer[], p_boards jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v uuid := krazy.me(); mine integer := krazy.flames_roll(v); n integer := case when p_mode <> 'ranked' then 1 when cardinality(p_games) in (3, 15) then cardinality(p_games) else 5 end; p krazy.parties;
begin
  if p_mode not in ('quick', 'ranked') then raise exception 'bad_mode'; end if;
  perform krazy.boards_ok(p_games, p_goods, p_boards, n);
  perform pg_advisory_xact_lock(hashtext('krazy.party.' || p_mode));
  delete from krazy.parties where created_at < now() - interval '2 days';
  perform krazy.party_out(v, null);
  -- The nearest in flames first; the longer someone waits, the wider it looks.
  select q.* into p from krazy.parties q join krazy.party_seats s on s.party = q.id and s.user_id = q.host
    where q.status = 'open' and q.mode = p_mode and q.host <> v and (q.draws is not null) = (n = 15) and s.seen_at > now() - interval '5 seconds' and (p_mode = 'quick' or abs(q.flames - mine) <= 250 + 40 * extract(epoch from now() - q.created_at))
    order by abs(q.flames - mine), q.created_at limit 1 for update of q;
  if p.id is not null then
    insert into krazy.party_seats (party, seat, user_id, team) values (p.id, 1, v, 1);
    perform krazy.party_go(p.id);
  elsif n = 15 then
    insert into krazy.parties (mode, host, level, total, games, goods, boards, draws, draw_goods, draw_boards, flames) values (p_mode, v, p_level, 5, '{}', '{}', '[]', p_games, p_goods, p_boards, mine) returning * into p;
    insert into krazy.party_seats (party, seat, user_id) values (p.id, 0, v);
  else
    insert into krazy.parties (mode, host, level, total, games, goods, boards, flames) values (p_mode, v, p_level, n, p_games, p_goods, p_boards, mine) returning * into p;
    insert into krazy.party_seats (party, seat, user_id) values (p.id, 0, v);
  end if;
  select * into p from krazy.parties where id = p.id;
  return krazy.party_json(p, v, true);
end $$;

create or replace function public.kz_party_next(p_party uuid, p_round integer) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v uuid := krazy.me(); p krazy.parties;
begin
  select * into p from krazy.parties where id = p_party for update;
  update krazy.party_seats set ready = p_round, seen_at = now() where party = p_party and user_id = v;
  if not found then raise exception 'no_room'; end if;
  if p.status = 'playing' and p.draws is not null then
    if p.round = p_round and clock_timestamp() < p.draw_at - interval '1 second'
      and not exists (select 1 from krazy.party_seats where party = p_party and user_id is not null and not bot and not gone and ready < p_round) then
      perform krazy.party_draw(p_party, clock_timestamp() + interval '1 second');
      select * into p from krazy.parties where id = p_party;
    end if;
  elsif p.status = 'playing' and p.round = p_round and clock_timestamp() < p.start_at - interval '2 seconds'
    and not exists (select 1 from krazy.party_seats where party = p_party and user_id is not null and not bot and not gone and ready < p_round) then
    update krazy.parties set start_at = clock_timestamp() + interval '2 seconds' where id = p_party returning * into p;
    update krazy.parties set end_at = start_at + krazy.round_ms(p) * interval '1 millisecond' where id = p_party returning * into p;
  end if;
  return krazy.party_json(p, v, false);
end $$;

/** Throws one of the three out. Once, and only while it is the time for it. */
create function public.kz_party_ban(p_party uuid, p_round integer, p_pick integer) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v uuid := krazy.me(); p krazy.parties;
begin
  select * into p from krazy.parties where id = p_party for update;
  if p.id is null or not exists (select 1 from krazy.party_seats where party = p_party and user_id = v) then raise exception 'no_room'; end if;
  if p_pick is null or p_pick not between 0 and 2 then raise exception 'bad_pick'; end if;
  if p.status = 'playing' and p.draws is not null and p.round = p_round and cardinality(p.games) <= p.round and clock_timestamp() between p.draw_at and p.ban_until then
    update krazy.party_seats set ban = p_pick, seen_at = now() where party = p_party and user_id = v and ban is null and not gone;
  end if;
  perform krazy.party_step(p_party);
  select * into p from krazy.parties where id = p_party;
  return krazy.party_json(p, v, false);
end $$;
revoke all on function public.kz_party_ban(uuid, integer, integer) from public, anon;
grant execute on function public.kz_party_ban(uuid, integer, integer) to authenticated;
