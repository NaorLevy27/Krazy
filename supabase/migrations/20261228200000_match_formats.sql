-- Kinds of match. 'best': best of 1, 3 or 5 rounds, each round won by the better answer and then the
-- shorter time, and the match by the first to win most of them. 'points': the higher total.
-- Rounds may be different games. In a live match both sides wait for each other after every round.

alter table krazy.duels add column format text not null default 'points' check (format in ('points', 'best')),
  add column total smallint not null default 1 check (total between 1 and 5),
  add column games text[] check (games is null or cardinality(games) between 1 and 5);
alter table krazy.duel_players add column round_at timestamptz;
update krazy.duels set status = 'cancelled', ended_at = now() where status in ('invited', 'playing');

create function krazy.played(x krazy.duel_players) returns int language sql immutable set search_path = '' as $$ select coalesce(jsonb_array_length(x.rounds), 0) $$;

/** Rounds each side won, over those both have played. */
create function krazy.round_wins(a jsonb, b jsonb) returns int[] language plpgsql immutable set search_path = '' as $$
declare
  wa int := 0; wb int := 0;
  ba numeric; bb numeric; ta numeric; tb numeric;
begin
  for i in 0 .. least(coalesce(jsonb_array_length(a), 0), coalesce(jsonb_array_length(b), 0)) - 1 loop
    ba := coalesce((a -> i ->> 'base')::numeric, 0); bb := coalesce((b -> i ->> 'base')::numeric, 0);
    ta := coalesce((a -> i ->> 'ms')::numeric, 0); tb := coalesce((b -> i ->> 'ms')::numeric, 0);
    if ba > bb or (ba = bb and ba > 0 and ta < tb) then wa := wa + 1;
    elsif bb > ba or (ba = bb and ba > 0 and tb < ta) then wb := wb + 1;
    end if;
  end loop;
  return array[wa, wb];
end $$;

create or replace function krazy.duel_json(d krazy.duels, viewer uuid, with_puzzle boolean) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', d.id, 'gameId', d.game_id, 'difficulty', d.difficulty, 'status', d.status, 'winner', d.winner, 'mode', d.mode,
    'format', d.format, 'total', d.total, 'games', d.games,
    'mine', d.host = viewer, 'createdAt', d.created_at, 'startAt', d.start_at, 'endedAt', d.ended_at,
    'rival', (select jsonb_build_object('id', p.id, 'name', p.username, 'avatar', p.avatar) from krazy.profiles p where p.id = case when d.host = viewer then d.guest else d.host end),
    'players', coalesce((select jsonb_object_agg(x.user_id, jsonb_build_object('progress', x.progress, 'finishedAt', x.finished_at, 'solved', x.solved, 'score', x.score,
        'timeMs', x.time_ms, 'gaveUp', x.gave_up, 'rounds', x.rounds, 'roundAt', x.round_at, 'emote', x.emote, 'emoteAt', x.emote_at)) from krazy.duel_players x where x.duel_id = d.id), '{}'::jsonb))
    || case when with_puzzle then jsonb_build_object('puzzle', d.puzzle) else '{}'::jsonb end
$$;

/** Ends a match once it is decided. Giving up loses at once. */
create or replace function krazy.settle(p_duel uuid) returns void language plpgsql set search_path = '' as $$
declare
  d krazy.duels;
  x krazy.duel_players;
  y krazy.duel_players;
  win uuid;
  w int[];
  ended boolean;
begin
  select * into d from krazy.duels where id = p_duel for update;
  if d.status <> 'playing' then return; end if;
  select * into x from krazy.duel_players where duel_id = p_duel and user_id = d.host;
  select * into y from krazy.duel_players where duel_id = p_duel and user_id = d.guest;
  ended := x.finished_at is not null and y.finished_at is not null;
  if x.gave_up and not y.gave_up then win := d.guest;
  elsif y.gave_up and not x.gave_up then win := d.host;
  elsif d.format = 'best' then
    w := krazy.round_wins(x.rounds, y.rounds);
    -- Won by most of the rounds, as soon as that is certain; else by more of them, else by the shorter time.
    if w[1] > d.total / 2 then win := d.host;
    elsif w[2] > d.total / 2 then win := d.guest;
    elsif not ended then return;
    elsif w[1] <> w[2] then win := case when w[1] > w[2] then d.host else d.guest end;
    elsif w[1] > 0 and coalesce(x.time_ms, 0) <> coalesce(y.time_ms, 0) then
      win := case when coalesce(x.time_ms, 2147483647) < coalesce(y.time_ms, 2147483647) then d.host else d.guest end;
    end if;
  elsif not ended then return;
  elsif coalesce(x.score, 0) <> coalesce(y.score, 0) then
    win := case when coalesce(x.score, 0) > coalesce(y.score, 0) then d.host else d.guest end;
  elsif coalesce(x.score, 0) > 0 and coalesce(x.time_ms, 0) <> coalesce(y.time_ms, 0) then
    win := case when coalesce(x.time_ms, 2147483647) < coalesce(y.time_ms, 2147483647) then d.host else d.guest end;
  end if;
  update krazy.duel_players set finished_at = now() where duel_id = p_duel and finished_at is null;
  update krazy.duels set status = 'done', winner = win, ended_at = now() where id = p_duel;
end $$;

/** Closes this player's live matches that were left: a player who is a round behind for too long has gone. */
create or replace function krazy.close_late(v uuid) returns void language plpgsql set search_path = '' as $$
declare
  late record;
begin
  for late in
    select d.id, (select y.user_id from krazy.duel_players x join krazy.duel_players y on y.duel_id = x.duel_id and y.user_id <> x.user_id
        where x.duel_id = d.id and y.finished_at is null and krazy.played(x) > krazy.played(y) and x.round_at < now() - interval '90 seconds' limit 1) as gone, d.start_at
      from krazy.duels d where v in (d.host, d.guest) and d.status = 'playing' and d.mode = 'live'
  loop
    if late.gone is not null then
      update krazy.duel_players set finished_at = now(), solved = false, gave_up = true where duel_id = late.id and user_id = late.gone;
      perform krazy.settle(late.id);
    elsif late.start_at < now() - interval '3 hours' then
      update krazy.duel_players set finished_at = now(), solved = false where duel_id = late.id and finished_at is null;
      perform krazy.settle(late.id);
    end if;
  end loop;
end $$;

drop function public.kz_duel_new(uuid, text, int, text, text);
create function public.kz_duel_new(p_friend uuid, p_game text, p_difficulty int, p_puzzle text, p_mode text default 'live', p_format text default 'points', p_games jsonb default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v uuid := krazy.me();
  d krazy.duels;
  n int := coalesce(jsonb_array_length(p_games), 1);
  list text[] := (select array_agg(g) from jsonb_array_elements_text(p_games) g);
begin
  if not krazy.are_friends(v, p_friend) then raise exception 'not_friends'; end if;
  if (select count(*) from krazy.duels where host = v and created_at > now() - interval '1 hour') >= 60 then raise exception 'slow_down'; end if;
  if exists (select 1 from unnest(list) g where g !~ '^[a-z-]{2,40}$') then raise exception 'bad_game'; end if;
  if p_mode = 'turns' then
    if (select count(*) from krazy.duels where status = 'playing' and mode = 'turns' and v in (host, guest) and p_friend in (host, guest)) >= 8 then raise exception 'too_many_open'; end if;
  else
    -- One open invitation at a time: a new one takes the place of the last.
    update krazy.duels set status = 'cancelled', ended_at = now() where host = v and status = 'invited';
  end if;
  insert into krazy.duels (host, guest, game_id, difficulty, puzzle, mode, status, start_at, format, total, games)
    values (v, p_friend, p_game, p_difficulty, p_puzzle, p_mode, case when p_mode = 'turns' then 'playing' else 'invited' end, case when p_mode = 'turns' then now() end, p_format, n, list) returning * into d;
  insert into krazy.duel_players (duel_id, user_id) values (d.id, v), (d.id, p_friend);
  return krazy.duel_json(d, v, true) || jsonb_build_object('now', now());
end $$;

create or replace function public.kz_duel_answer(p_duel uuid, p_accept boolean) returns void language plpgsql security definer set search_path = '' as $$
declare
  v uuid := krazy.me();
begin
  if p_accept then
    -- Both screens need a moment to load the boards and read what the first round is.
    update krazy.duels set status = 'playing', start_at = now() + interval '8 seconds' where id = p_duel and guest = v and status = 'invited';
  else
    update krazy.duels set status = case when host = v then 'cancelled' else 'declined' end, ended_at = now()
      where id = p_duel and v in (host, guest) and (status = 'invited'
        -- A match in turns can be dropped as long as neither side has played in it.
        or (mode = 'turns' and status = 'playing' and not exists (select 1 from krazy.duel_players x where x.duel_id = p_duel and (x.finished_at is not null or krazy.played(x) > 0))));
  end if;
end $$;

/** Reports where this player stands: each round as it ends, and the final word with the last one. */
create or replace function public.kz_duel_report(p_duel uuid, p_progress real, p_finished boolean default false, p_solved boolean default false, p_score int default null, p_time_ms int default null, p_give_up boolean default false, p_rounds jsonb default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v uuid := krazy.me();
  d krazy.duels;
begin
  select * into d from krazy.duels where id = p_duel and v in (host, guest) for update;
  if d.id is null then raise exception 'no_such_duel'; end if;
  if jsonb_array_length(p_rounds) > d.total and d.games is not null then raise exception 'too_many_rounds'; end if;
  if d.status = 'playing' and (now() >= d.start_at or p_give_up) then
    update krazy.duel_players x set
      progress = greatest(0, least(1, p_progress)),
      finished_at = case when p_finished or p_give_up then now() end,
      solved = case when p_finished then p_solved when p_give_up then false end,
      score = coalesce(p_score, score), time_ms = coalesce(p_time_ms, time_ms), gave_up = p_give_up,
      round_at = case when coalesce(jsonb_array_length(p_rounds), 0) > krazy.played(x) then now() else round_at end,
      rounds = case when coalesce(jsonb_array_length(p_rounds), 0) >= krazy.played(x) then coalesce(p_rounds, rounds) else rounds end
    where duel_id = p_duel and user_id = v and finished_at is null;
    if p_finished or p_give_up or p_rounds is not null then perform krazy.settle(p_duel); end if;
  end if;
  return public.kz_duel(p_duel, false);
end $$;

revoke all on all functions in schema krazy from public, anon, authenticated;
revoke all on function public.kz_duel_new(uuid, text, int, text, text, text, jsonb) from public, anon;
grant execute on function public.kz_duel_new(uuid, text, int, text, text, text, jsonb) to authenticated;
