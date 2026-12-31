-- Online is people. A quick or a ranked match waits for a player and never fills with a bot, and
-- the rating moves only between two people. It has a season, a month long: at its end what is over
-- a hundred comes half the way down, and the highest one reached is kept for its prize.

alter table krazy.flames add column season text, add column peak integer not null default 0, add column last_season text, add column last_peak integer not null default 0;
create function krazy.season_now() returns text language sql stable set search_path = '' as $$ select to_char(now() at time zone 'Asia/Jerusalem', 'YYYY-MM') $$;
update krazy.flames set season = krazy.season_now(), peak = flames;

/** A player's rating, brought into this season if it is still in an older one. */
create function krazy.flames_roll(u uuid) returns integer language plpgsql set search_path = '' as $$
declare s text := krazy.season_now(); n integer;
begin
  insert into krazy.flames (user_id, season) values (u, s) on conflict (user_id) do nothing;
  update krazy.flames set last_season = season, last_peak = peak, season = s, flames = case when flames > 100 then 100 + (flames - 100) / 2 else flames end, peak = case when flames > 100 then 100 + (flames - 100) / 2 else flames end
    where user_id = u and season is distinct from s;
  select flames into n from krazy.flames where user_id = u;
  return n;
end $$;
revoke all on function krazy.flames_roll(uuid), krazy.season_now() from public, anon, authenticated;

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

create or replace function krazy.party_settle(p_party uuid) returns void language plpgsql set search_path = '' as $$
declare p krazy.parties; a krazy.party_seats; b krazy.party_seats; fa integer; fb integer; won real; gain integer; loss integer; na integer; nb integer;
begin
  select * into p from krazy.parties where id = p_party;
  if p.mode <> 'ranked' then return; end if;
  select * into a from krazy.party_seats where party = p_party order by seat limit 1;
  select * into b from krazy.party_seats where party = p_party order by seat offset 1 limit 1;
  won := case when a.gone and not b.gone then 0 when b.gone and not a.gone then 1 when krazy.seat_points(a.rounds) = krazy.seat_points(b.rounds) then 0.5 when krazy.seat_points(a.rounds) > krazy.seat_points(b.rounds) then 1 else 0 end;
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
declare v uuid := krazy.me(); mine integer := krazy.flames_roll(v); n integer := case when p_mode = 'ranked' then 3 else 1 end; p krazy.parties;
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

create or replace function public.kz_party_news() returns jsonb language plpgsql security definer set search_path = '' as $$
declare v uuid := krazy.me();
begin
  perform krazy.flames_roll(v);
  return jsonb_build_object('flames', krazy.flames_of(v), 'season', (select jsonb_build_object('id', f.season, 'peak', f.peak, 'last', f.last_season, 'lastPeak', f.last_peak) from krazy.flames f where f.user_id = v), 'record', (select jsonb_build_array(f.won, f.lost, f.drawn) from krazy.flames f where f.user_id = v),
    'calls', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'code', p.code, 'name', q.username, 'avatar', q.avatar, 'players', (select count(*) from krazy.party_seats s where s.party = p.id and s.user_id is not null)) order by c.at desc)
      from krazy.party_calls c join krazy.parties p on p.id = c.party join krazy.profiles q on q.id = c.by_id where c.user_id = v and not c.answered and p.status = 'open' and c.at > now() - interval '3 minutes'), '[]'::jsonb),
    'open', (select jsonb_build_object('id', p.id, 'mode', p.mode) from krazy.party_seats s join krazy.parties p on p.id = s.party where s.user_id = v and not s.gone and p.status = 'playing' and p.end_at > now() - interval '1 minute' order by p.created_at desc limit 1));
end $$;
