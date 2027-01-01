-- Who takes a round, said plainly and kept as it was. In a race whoever solves it first. When
-- nobody did, whoever got further on the same board, then the cleaner, then the quicker. In a game
-- that counts right answers the score itself, then the time. Nothing is rounded before it is compared.
-- Shorter waits between the rounds, a ban is seen at once, and the queue says how many are in it.

alter table krazy.party_seats add column open jsonb;

create function krazy.counts_answers(g text) returns boolean language sql immutable set search_path = '' as $$ select g in ('trivia', 'magnitudle') $$;
/** How well, out of what the app says: kept beside the round, and shown. */
create function krazy.round_well(r jsonb) returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_strip_nulls(jsonb_build_object('acc', case when r->>'acc' is not null then greatest(0, least(1, (r->>'acc')::numeric)) end, 'score', case when r->>'score' is not null then greatest(0, least(100000, (r->>'score')::numeric)) end))
$$;
/** What a round is compared by, the first thing first. Same as rankOf in the app. */
create function krazy.round_rank(drawn boolean, game text, r jsonb) returns numeric[] language sql immutable set search_path = '' as $$
  select case when not drawn then array[(r->>'base')::numeric, 0, 0, 0, -(r->>'ms')::numeric]
    when r->'away' is not null then array[-1, 0, 0, 0, 0] when r->'walk' is not null then array[1, 1, 1, 1, 0]
    when krazy.counts_answers(game) then array[coalesce((r->>'score')::numeric, 0), 0, 0, 0, -(r->>'ms')::numeric]
    else array[case when (r->>'solved')::boolean then 1 else 0 end, case when (r->>'solved')::boolean then 1 else coalesce((r->>'at')::numeric, 0) end, 0, case when (r->>'solved')::boolean then 1 else coalesce((r->>'acc')::numeric, 0) end, -(r->>'ms')::numeric] end
$$;
/** Ends the round for whoever is still in it, with the board as it stood. */
create function krazy.party_cut(p_party uuid, p_round integer, p_ms integer) returns void language sql set search_path = '' as $$
  update krazy.party_seats set plan = null, rounds = rounds || jsonb_build_array(jsonb_build_object('base', least(80, round(80 * progress))::integer, 'speed', 0, 'ms', greatest(0, p_ms), 'solved', false, 'cut', true, 'at', progress) || coalesce(open, '{}'::jsonb))
    where party = p_party and jsonb_array_length(rounds) = p_round
$$;
revoke all on function krazy.counts_answers(text), krazy.round_well(jsonb), krazy.round_rank(boolean, text, jsonb), krazy.party_cut(uuid, integer, integer) from public, anon, authenticated;

create or replace function krazy.party_wins(p_party uuid) returns table (side smallint, wins integer) language sql stable set search_path = '' as $$
  with all_ as (select case when p.teams then s.team else s.seat end as side, s.seat, o.i, (o.r ->> 'base')::numeric as base, (o.r ->> 'ms')::numeric as ms, krazy.round_rank(p.draws is not null, p.games[o.i], o.r) as rank
      from krazy.party_seats s join krazy.parties p on p.id = s.party cross join lateral jsonb_array_elements(s.rounds) with ordinality o(r, i) where s.party = p_party),
    whole as (select i from all_ group by i having count(*) = (select count(*) from krazy.party_seats where party = p_party)),
    placed as (select a.*, rank() over (partition by a.i order by a.rank desc) as place from all_ a join whole using (i) where a.rank[1] > 0 or a.rank[2] > 0 or a.rank[3] > 0),
    taken as (select i, min(side) as side from placed where place = 1 group by i having count(*) = 1)
  select t.side::smallint, count(*)::integer from taken t group by t.side
$$;
/** The most a round may take. */
create or replace function krazy.round_ms(p krazy.parties) returns integer language sql immutable set search_path = '' as $$
  select case when p.draws is not null then least(300000, greatest(120000, 3 * coalesce(p.goods[p.round + 1], 60000))) else least(1200000, greatest(420000, 5 * coalesce(p.goods[p.round + 1], 60000))) end
$$;

create or replace function krazy.party_draw(p_party uuid, p_at timestamptz) returns void language plpgsql set search_path = '' as $$
begin
  update krazy.parties set draw_at = p_at, ban_until = p_at + interval '8 seconds', start_at = p_at + interval '13 seconds', end_at = p_at + interval '10 minutes' where id = p_party;
  update krazy.party_seats set ban = null, open = null where party = p_party;
end $$;

create or replace function krazy.party_go(p_party uuid) returns void language plpgsql set search_path = '' as $$
declare p krazy.parties;
begin
  update krazy.parties set status = 'playing', round = 0, start_at = now() + interval '7 seconds' where id = p_party returning * into p;
  update krazy.parties set end_at = start_at + krazy.round_ms(p) * interval '1 millisecond' where id = p_party;
  update krazy.party_seats set seen_at = now() where party = p_party and user_id is not null;
  if p.draws is not null then perform krazy.party_draw(p_party, now() + interval '5 seconds'); else perform krazy.party_plan(p_party); end if;
end $$;

create or replace function krazy.party_json(p krazy.parties, viewer uuid, with_boards boolean) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'code', p.code, 'mode', p.mode, 'status', p.status, 'host', (select h.seat from krazy.party_seats h where h.party = p.id and h.user_id = p.host),
    'me', (select m.seat from krazy.party_seats m where m.party = p.id and m.user_id = viewer), 'teams', p.teams, 'level', p.level, 'total', p.total, 'pick', p.pick, 'long', p.long,
    'games', p.games, 'round', p.round, 'startAt', p.start_at, 'endAt', p.end_at, 'createdAt', p.created_at, 'next', p.next, 'now', clock_timestamp(),
    'seats', (select jsonb_agg(jsonb_build_object('seat', s.seat, 'id', coalesce(s.user_id::text, 'bot' || s.seat), 'name', coalesce(q.username, s.name), 'avatar', coalesce(q.avatar, s.look),
      'bot', s.bot, 'human', s.user_id is not null, 'team', s.team, 'ok', s.ok, 'here', s.user_id is null or s.seen_at > now() - interval '12 seconds', 'rounds', s.rounds,
      'progress', case when s.bot and s.plan is not null and p.start_at is not null then least(0.95, greatest(0, extract(epoch from clock_timestamp() - p.start_at) * 1000 / (s.plan->>'ms')::real)) else s.progress end,
      'flames', case when p.mode = 'ranked' and s.user_id is not null then coalesce(s.flames_now, krazy.flames_of(s.user_id)) end, 'flamesWas', s.flames_was, 'gone', s.gone,
      'banned', s.ban is not null, 'ban', s.ban) order by s.seat)
      from krazy.party_seats s left join krazy.profiles q on q.id = s.user_id where s.party = p.id))
    || case when p.draws is null then '{}'::jsonb else jsonb_build_object('bans', true, 'drawAt', p.draw_at, 'banUntil', p.ban_until,
      'draw', case when p.status = 'playing' and clock_timestamp() >= p.draw_at then to_jsonb(p.draws[p.round * 3 + 1 : p.round * 3 + 3]) end) end
    -- While it waits: how many are looking, and how many of them came before.
    || case when p.status = 'open' and p.mode = 'ranked' then jsonb_build_object('queue', (select jsonb_build_array(1 + count(*) filter (where q.created_at < p.created_at), 1 + count(*))
      from krazy.parties q join krazy.party_seats s on s.party = q.id where q.status = 'open' and q.mode = 'ranked' and q.id <> p.id and s.seen_at > now() - interval '12 seconds')) else '{}'::jsonb end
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
      update krazy.parties set end_at = least(end_at, t + interval '45 seconds') where id = p_party returning * into p;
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
  -- Between two sides it is over as soon as one has taken more than half of the rounds.
  if p.round + 1 >= p.total or ((select count(distinct case when p.teams then team else seat end) from krazy.party_seats where party = p_party) = 2
    and (select max(w.wins) from krazy.party_wins(p_party) w) > p.total / 2) then
    update krazy.parties set status = 'done', ended_at = t where id = p_party;
    perform krazy.party_settle(p_party);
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

create or replace function public.kz_party_find(p_mode text, p_level integer, p_games text[], p_goods integer[], p_boards jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v uuid := krazy.me(); mine integer := krazy.flames_roll(v); n integer := case when p_mode <> 'ranked' then 1 when cardinality(p_games) in (3, 15) then cardinality(p_games) else 5 end; p krazy.parties;
begin
  if p_mode not in ('quick', 'ranked') then raise exception 'bad_mode'; end if;
  -- Everybody in the queue plays by the same rules: an app from before has to be updated first.
  if p_mode = 'ranked' and n <> 15 then raise exception 'old_app'; end if;
  perform krazy.boards_ok(p_games, p_goods, p_boards, n);
  perform pg_advisory_xact_lock(hashtext('krazy.party.' || p_mode));
  delete from krazy.parties where created_at < now() - interval '2 days';
  perform krazy.party_out(v, null);
  -- The nearest in flames first; the longer someone waits, the wider it looks.
  select q.* into p from krazy.parties q join krazy.party_seats s on s.party = q.id and s.user_id = q.host
    where q.status = 'open' and q.mode = p_mode and q.host <> v and (q.draws is not null) = (n = 15) and s.seen_at > now() - interval '12 seconds' and (p_mode = 'quick' or abs(q.flames - mine) <= 250 + 40 * extract(epoch from now() - q.created_at))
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
    if p.round = p_round and clock_timestamp() < p.draw_at - interval '500 milliseconds'
      and not exists (select 1 from krazy.party_seats where party = p_party and user_id is not null and not bot and not gone and ready < p_round) then
      perform krazy.party_draw(p_party, clock_timestamp() + interval '400 milliseconds');
      select * into p from krazy.parties where id = p_party;
    end if;
  elsif p.status = 'playing' and p.round = p_round and clock_timestamp() < p.start_at - interval '2 seconds'
    and not exists (select 1 from krazy.party_seats where party = p_party and user_id is not null and not bot and not gone and ready < p_round) then
    update krazy.parties set start_at = clock_timestamp() + interval '2 seconds' where id = p_party returning * into p;
    update krazy.parties set end_at = start_at + krazy.round_ms(p) * interval '1 millisecond' where id = p_party returning * into p;
  end if;
  return krazy.party_json(p, v, false);
end $$;

create or replace function public.kz_party_report(p_party uuid, p_round integer, p_progress real, p_result jsonb default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v uuid := krazy.me(); p krazy.parties; r jsonb;
begin
  select * into p from krazy.parties where id = p_party for update;
  if p.id is null then raise exception 'no_room'; end if;
  if p.status = 'playing' and p.round = p_round and clock_timestamp() >= p.start_at then
    if (p_result->>'open')::boolean then
      -- The board as it stands, in case the round ends here.
      update krazy.party_seats set progress = greatest(0, least(1, p_progress)), seen_at = now(), open = krazy.round_well(p_result) where party = p_party and user_id = v and not gone;
    elsif p_result is not null then
      r := jsonb_build_object('base', greatest(0, least(100, (p_result->>'base')::integer)), 'speed', greatest(0, least(50, (p_result->>'speed')::integer)), 'ms', greatest(0, least(1300000, (p_result->>'ms')::integer)), 'solved', coalesce((p_result->>'solved')::boolean, false), 'at', case when (p_result->>'solved')::boolean then 1 else greatest(0, least(1, p_progress)) end) || krazy.round_well(p_result);
      update krazy.party_seats set rounds = rounds || jsonb_build_array(r), progress = 1, seen_at = now() where party = p_party and user_id = v and not gone and jsonb_array_length(rounds) = p_round;
    else update krazy.party_seats set progress = greatest(0, least(1, p_progress)), seen_at = now() where party = p_party and user_id = v and not gone; end if;
  end if;
  perform krazy.party_step(p_party);
  select * into p from krazy.parties where id = p_party;
  return krazy.party_json(p, v, false);
end $$;

