-- Online, everywhere the same: a round is one whole game, played to its own end by everyone. It is
-- worth up to 100: 80 for how well and how far, as the game itself counts it, and up to 20 for
-- time (see online/score.ts). `base` is all of it, and `speed` the part of it that was for time.
-- The higher one takes the round, rounds are counted, and the rating moves by who took the match.

alter table krazy.party_seats add column ready smallint not null default -1;

/** Rounds taken by each side, of those that everybody has ended: a side is a seat, or a team. Same as takenIn in the app. */
create function krazy.party_wins(p_party uuid) returns table (side smallint, wins integer) language sql stable set search_path = '' as $$
  with all_ as (select case when p.teams then s.team else s.seat end as side, s.seat, o.i, (o.r ->> 'base')::numeric as base, (o.r ->> 'ms')::numeric as ms
      from krazy.party_seats s join krazy.parties p on p.id = s.party cross join lateral jsonb_array_elements(s.rounds) with ordinality o(r, i) where s.party = p_party),
    whole as (select i from all_ group by i having count(*) = (select count(*) from krazy.party_seats where party = p_party)),
    placed as (select a.*, rank() over (partition by a.i order by a.base desc, a.ms) as place from all_ a join whole using (i) where a.base > 0),
    taken as (select i, min(side) as side from placed where place = 1 group by i having count(*) = 1)
  select t.side::smallint, count(*)::integer from taken t group by t.side
$$;
revoke all on function krazy.party_wins(uuid) from public, anon, authenticated;
create or replace function krazy.round_ms(p krazy.parties) returns integer language sql immutable set search_path = '' as $$ select least(1200000, greatest(420000, 5 * coalesce(p.goods[p.round + 1], 60000))) $$;

/** What a bot does this round, counted as a player's. */
create or replace function krazy.bot_plan(good integer, skill real, cap_ms integer) returns jsonb language plpgsql volatile set search_path = '' as $$
declare ms integer := least(cap_ms - 4000, greatest(9000, good * (1.5 - 0.8 * skill) * (0.75 + 0.5 * random())))::integer; ok boolean := random() < 0.72 + 0.22 * skill; well real := 0.7 + 0.3 * random(); fast integer := 0;
begin
  if ok then fast := round(20 * well * greatest(0, 1 - ms / (2.0 * good)))::integer; end if;
  return jsonb_build_object('base', case when ok then round(80 * well)::integer + fast else 15 + floor(random() * 35)::integer end, 'speed', fast, 'ms', ms, 'solved', ok);
end $$;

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
  if p.status <> 'playing' or t < p.start_at then return; end if;
  -- Gone from the screen for long: a bot holds the seat, until they are back.
  update krazy.party_seats set bot = true where party = p_party and user_id is not null and not bot and seen_at < t - interval '25 seconds';
  perform krazy.party_plan(p_party);
  for s in select * from krazy.party_seats where party = p_party and bot and plan is not null and jsonb_array_length(rounds) = p.round loop
    if t >= p.start_at + (s.plan->>'ms')::integer * interval '1 millisecond' then
      update krazy.party_seats set rounds = rounds || jsonb_build_array(plan), plan = null, progress = 1 where party = p_party and seat = s.seat;
    end if;
  end loop;
  -- Once someone has it right the others go on to their own end. This is only for a phone put away.
  if exists (select 1 from krazy.party_seats where party = p_party and (rounds->p.round->>'solved')::boolean) then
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
  else
    update krazy.parties set round = p.round + 1, start_at = t + interval '15 seconds' where id = p_party returning * into p;
    update krazy.parties set end_at = start_at + krazy.round_ms(p) * interval '1 millisecond' where id = p_party;
    update krazy.party_seats set progress = 0, plan = null where party = p_party;
    perform krazy.party_plan(p_party);
  end if;
end $$;

create or replace function krazy.party_settle(p_party uuid) returns void language plpgsql set search_path = '' as $$
declare p krazy.parties; a krazy.party_seats; b krazy.party_seats; fa integer; fb integer; won real; wa integer; wb integer; gain integer; loss integer; na integer; nb integer;
begin
  select * into p from krazy.parties where id = p_party;
  if p.mode <> 'ranked' then return; end if;
  select * into a from krazy.party_seats where party = p_party order by seat limit 1;
  select * into b from krazy.party_seats where party = p_party order by seat offset 1 limit 1;
  -- Only who took the match counts, by rounds.
  select coalesce(max(w.wins) filter (where w.side = a.seat), 0), coalesce(max(w.wins) filter (where w.side = b.seat), 0) into wa, wb from krazy.party_wins(p_party) w;
  won := case when a.gone and not b.gone then 0 when b.gone and not a.gone then 1 when wa = wb then 0.5 when wa > wb then 1 else 0 end;
  if a.user_id is null or b.user_id is null then
    -- The rating moves only between people.
    return;
  end if;
  fa := krazy.flames_roll(a.user_id); fb := krazy.flames_roll(b.user_id);
  if won = 0.5 then na := fa + 4; nb := fb + 4;
  else
    -- Beating someone above gives more. A loss costs less than a win gives, and never below nothing.
    gain := 20 + greatest(-10, least(10, (case when won = 1 then fb - fa else fa - fb end) / 25)); loss := round(gain * 0.6);
    na := case when won = 1 then fa + gain else greatest(0, fa - loss) end; nb := case when won = 1 then greatest(0, fb - loss) else fb + gain end;
  end if;
  insert into krazy.flames as f (user_id, flames, won, lost, drawn) values (a.user_id, na, (won = 1)::integer, (won = 0)::integer, (won = 0.5)::integer), (b.user_id, nb, (won = 0)::integer, (won = 1)::integer, (won = 0.5)::integer)
    on conflict (user_id) do update set flames = excluded.flames, peak = greatest(f.peak, excluded.flames), won = f.won + excluded.won, lost = f.lost + excluded.lost, drawn = f.drawn + excluded.drawn;
  update krazy.party_seats set flames_was = case when seat = a.seat then fa else fb end, flames_now = case when seat = a.seat then na else nb end where party = p_party;
end $$;

create or replace function public.kz_party_find(p_mode text, p_level integer, p_games text[], p_goods integer[], p_boards jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v uuid := krazy.me(); mine integer := krazy.flames_roll(v); n integer := case when p_mode <> 'ranked' then 1 when cardinality(p_games) = 3 then 3 else 5 end; p krazy.parties;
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

/** Ready for the round that comes: once everyone on the screen is, it begins. */
create function public.kz_party_next(p_party uuid, p_round integer) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v uuid := krazy.me(); p krazy.parties;
begin
  select * into p from krazy.parties where id = p_party for update;
  update krazy.party_seats set ready = p_round, seen_at = now() where party = p_party and user_id = v;
  if not found then raise exception 'no_room'; end if;
  if p.status = 'playing' and p.round = p_round and clock_timestamp() < p.start_at - interval '2 seconds'
    and not exists (select 1 from krazy.party_seats where party = p_party and user_id is not null and not bot and not gone and ready < p_round) then
    update krazy.parties set start_at = clock_timestamp() + interval '2 seconds' where id = p_party returning * into p;
    update krazy.parties set end_at = start_at + krazy.round_ms(p) * interval '1 millisecond' where id = p_party returning * into p;
  end if;
  return krazy.party_json(p, v, false);
end $$;
revoke all on function public.kz_party_next(uuid, integer) from public, anon, authenticated;
grant execute on function public.kz_party_next(uuid, integer) to authenticated;
