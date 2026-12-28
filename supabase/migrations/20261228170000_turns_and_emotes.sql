-- Casual play between friends: matches in turns (each plays the same board whenever it suits, the
-- better result wins) beside the live race, and quick emoji reactions during and after a match.

alter table krazy.duels add column mode text not null default 'live' check (mode in ('live', 'turns'));
alter table krazy.duel_players add column emote text check (length(emote) <= 8), add column emote_at timestamptz;

create or replace function krazy.duel_json(d krazy.duels, viewer uuid, with_puzzle boolean) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', d.id, 'gameId', d.game_id, 'difficulty', d.difficulty, 'status', d.status, 'winner', d.winner, 'mode', d.mode,
    'mine', d.host = viewer, 'createdAt', d.created_at, 'startAt', d.start_at, 'endedAt', d.ended_at,
    'rival', (select jsonb_build_object('id', p.id, 'name', p.username, 'avatar', p.avatar) from krazy.profiles p where p.id = case when d.host = viewer then d.guest else d.host end),
    'players', coalesce((select jsonb_object_agg(x.user_id,
        -- In turns, the other side's result stays a surprise until the viewer has played too.
        case when d.mode = 'turns' and d.status = 'playing' and x.user_id <> viewer
               and not exists (select 1 from krazy.duel_players y where y.duel_id = d.id and y.user_id = viewer and y.finished_at is not null)
          then jsonb_build_object('progress', 0, 'finishedAt', x.finished_at, 'solved', null, 'score', null, 'timeMs', null, 'gaveUp', false)
          else jsonb_build_object('progress', x.progress, 'finishedAt', x.finished_at, 'solved', x.solved, 'score', x.score, 'timeMs', x.time_ms, 'gaveUp', x.gave_up) end
        || jsonb_build_object('emote', x.emote, 'emoteAt', x.emote_at)) from krazy.duel_players x where x.duel_id = d.id), '{}'::jsonb))
    || case when with_puzzle then jsonb_build_object('puzzle', d.puzzle) else '{}'::jsonb end
$$;

/**
 * Ends a duel when it is decided. Live: the first to solve every board. Otherwise, once both are
 * through: whoever solved more (the score counts solved boards first), then whoever was quicker.
 */
create or replace function krazy.settle(p_duel uuid) returns void language plpgsql set search_path = '' as $$
declare
  d krazy.duels;
  x krazy.duel_players;
  y krazy.duel_players;
  win uuid;
begin
  select * into d from krazy.duels where id = p_duel for update;
  if d.status <> 'playing' then return; end if;
  select * into x from krazy.duel_players where duel_id = p_duel and user_id = d.host;
  select * into y from krazy.duel_players where duel_id = p_duel and user_id = d.guest;
  if d.mode = 'turns' and (x.finished_at is null or y.finished_at is null) then return; end if;
  if x.solved and y.solved then
    if d.mode = 'live' then
      win := case when x.finished_at <= y.finished_at then d.host else d.guest end;
    elsif x.score is distinct from y.score and x.score is not null and y.score is not null then
      win := case when x.score > y.score then d.host else d.guest end;
    elsif coalesce(x.time_ms, 0) <> coalesce(y.time_ms, 0) then
      win := case when coalesce(x.time_ms, 2147483647) < coalesce(y.time_ms, 2147483647) then d.host else d.guest end;
    end if;
  elsif x.solved then win := d.host;
  elsif y.solved then win := d.guest;
  elsif x.gave_up and not y.gave_up then win := d.guest;
  elsif y.gave_up and not x.gave_up then win := d.host;
  elsif x.finished_at is null or y.finished_at is null then return;
  elsif coalesce(x.score, 0) <> coalesce(y.score, 0) then
    win := case when coalesce(x.score, 0) > coalesce(y.score, 0) then d.host else d.guest end;
  elsif abs(x.progress - y.progress) > 0.001 then
    win := case when x.progress > y.progress then d.host else d.guest end;
  elsif d.mode = 'live' and x.finished_at <> y.finished_at then
    win := case when x.finished_at < y.finished_at then d.host else d.guest end;
  elsif d.mode = 'turns' and coalesce(x.time_ms, 0) <> coalesce(y.time_ms, 0) then
    win := case when coalesce(x.time_ms, 2147483647) < coalesce(y.time_ms, 2147483647) then d.host else d.guest end;
  end if;
  update krazy.duels set status = 'done', winner = win, ended_at = now() where id = p_duel;
end $$;

/** Everything the friends screen shows, in one call. */
create or replace function public.kz_social() returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v uuid := krazy.me();
begin
  update krazy.profiles set seen_at = now() where id = v;
  update krazy.duels set status = 'cancelled', ended_at = now() where v in (host, guest) and status = 'invited' and created_at < now() - interval '1 hour';
  update krazy.duels set status = 'done', ended_at = now() where v in (host, guest) and status = 'playing' and mode = 'live' and start_at < now() - interval '3 hours';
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
        'wins', (select count(*) from krazy.duels d where d.status = 'done' and d.winner = v and p.id in (d.host, d.guest)),
        'losses', (select count(*) from krazy.duels d where d.status = 'done' and d.winner = p.id and v in (d.host, d.guest))) order by p.username)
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

-- One function with a default, not two: the app's older versions call it without a mode.
drop function public.kz_duel_new(uuid, text, int, text);
create function public.kz_duel_new(p_friend uuid, p_game text, p_difficulty int, p_puzzle text, p_mode text default 'live') returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v uuid := krazy.me();
  d krazy.duels;
begin
  if not krazy.are_friends(v, p_friend) then raise exception 'not_friends'; end if;
  if (select count(*) from krazy.duels where host = v and created_at > now() - interval '1 hour') >= 60 then raise exception 'slow_down'; end if;
  if p_mode = 'turns' then
    if (select count(*) from krazy.duels where status = 'playing' and mode = 'turns' and v in (host, guest) and p_friend in (host, guest)) >= 8 then raise exception 'too_many_open'; end if;
    insert into krazy.duels (host, guest, game_id, difficulty, puzzle, mode, status, start_at) values (v, p_friend, p_game, p_difficulty, p_puzzle, 'turns', 'playing', now()) returning * into d;
  else
    -- One open invitation at a time: a new one takes the place of the last.
    update krazy.duels set status = 'cancelled', ended_at = now() where host = v and status = 'invited';
    insert into krazy.duels (host, guest, game_id, difficulty, puzzle) values (v, p_friend, p_game, p_difficulty, p_puzzle) returning * into d;
  end if;
  insert into krazy.duel_players (duel_id, user_id) values (d.id, v), (d.id, p_friend);
  return krazy.duel_json(d, v, true) || jsonb_build_object('now', now());
end $$;

create or replace function public.kz_duel_answer(p_duel uuid, p_accept boolean) returns void language plpgsql security definer set search_path = '' as $$
declare
  v uuid := krazy.me();
begin
  if p_accept then
    -- Both screens need a moment to load the board: the race starts together, a few seconds from now.
    update krazy.duels set status = 'playing', start_at = now() + interval '6 seconds' where id = p_duel and guest = v and status = 'invited';
  else
    update krazy.duels set status = case when host = v then 'cancelled' else 'declined' end, ended_at = now()
      where id = p_duel and v in (host, guest) and (status = 'invited'
        -- A match in turns can be dropped as long as neither side has played it.
        or (mode = 'turns' and status = 'playing' and not exists (select 1 from krazy.duel_players x where x.duel_id = p_duel and x.finished_at is not null)));
  end if;
end $$;

/** A quick reaction the other side sees. */
create function public.kz_duel_emote(p_duel uuid, p_emote text) returns void language plpgsql security definer set search_path = '' as $$
declare
  v uuid := krazy.me();
begin
  if p_emote is null or p_emote not in ('😂', '😎', '🔥', '😱', '👏', '❤️', '😜', '🙈') then raise exception 'bad_emote'; end if;
  update krazy.duel_players set emote = p_emote, emote_at = now() where duel_id = p_duel and user_id = v;
end $$;

revoke all on all functions in schema krazy from public, anon, authenticated;
revoke all on function public.kz_duel_new(uuid, text, int, text, text), public.kz_duel_emote(uuid, text) from public, anon;
grant execute on function public.kz_duel_new(uuid, text, int, text, text), public.kz_duel_emote(uuid, text) to authenticated;
