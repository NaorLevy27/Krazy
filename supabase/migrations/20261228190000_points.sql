-- Matches are decided by points: each round gives points for solving and for speed, both sides see
-- them as they go, and the higher total wins. A live match always ends: once one side is through,
-- the other has a minute (the app counts it down), and the server closes it a little after that.

alter table krazy.duel_players add column rounds jsonb check (rounds is null or (jsonb_typeof(rounds) = 'array' and length(rounds::text) < 2000));

create or replace function krazy.duel_json(d krazy.duels, viewer uuid, with_puzzle boolean) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', d.id, 'gameId', d.game_id, 'difficulty', d.difficulty, 'status', d.status, 'winner', d.winner, 'mode', d.mode,
    'mine', d.host = viewer, 'createdAt', d.created_at, 'startAt', d.start_at, 'endedAt', d.ended_at,
    'rival', (select jsonb_build_object('id', p.id, 'name', p.username, 'avatar', p.avatar) from krazy.profiles p where p.id = case when d.host = viewer then d.guest else d.host end),
    'players', coalesce((select jsonb_object_agg(x.user_id, jsonb_build_object('progress', x.progress, 'finishedAt', x.finished_at, 'solved', x.solved, 'score', x.score,
        'timeMs', x.time_ms, 'gaveUp', x.gave_up, 'rounds', x.rounds, 'emote', x.emote, 'emoteAt', x.emote_at)) from krazy.duel_players x where x.duel_id = d.id), '{}'::jsonb))
    || case when with_puzzle then jsonb_build_object('puzzle', d.puzzle) else '{}'::jsonb end
$$;

/** Ends a match once it is decided: giving up loses at once; else, when both are through, more points win, then the shorter time. */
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
  if x.gave_up and not y.gave_up then win := d.guest;
  elsif y.gave_up and not x.gave_up then win := d.host;
  elsif x.finished_at is null or y.finished_at is null then return;
  elsif coalesce(x.score, 0) <> coalesce(y.score, 0) then
    win := case when coalesce(x.score, 0) > coalesce(y.score, 0) then d.host else d.guest end;
  elsif coalesce(x.score, 0) > 0 and coalesce(x.time_ms, 0) <> coalesce(y.time_ms, 0) then
    win := case when coalesce(x.time_ms, 2147483647) < coalesce(y.time_ms, 2147483647) then d.host else d.guest end;
  end if;
  update krazy.duels set status = 'done', winner = win, ended_at = now() where id = p_duel;
end $$;

/** Closes this player's live matches that ran out: a while after one side finished, or hours after nobody did. */
create function krazy.close_late(v uuid) returns void language plpgsql set search_path = '' as $$
declare
  late uuid;
begin
  for late in
    select d.id from krazy.duels d where v in (d.host, d.guest) and d.status = 'playing' and d.mode = 'live'
      and (d.start_at < now() - interval '3 hours'
        or exists (select 1 from krazy.duel_players x where x.duel_id = d.id and x.finished_at < now() - interval '75 seconds'))
  loop
    update krazy.duel_players set finished_at = now(), solved = false where duel_id = late and finished_at is null;
    perform krazy.settle(late);
  end loop;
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

create or replace function public.kz_duel(p_duel uuid, p_puzzle boolean default false) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  v uuid := krazy.me();
  d krazy.duels;
begin
  perform krazy.close_late(v);
  select * into d from krazy.duels where id = p_duel and v in (host, guest);
  if d.id is null then raise exception 'no_such_duel'; end if;
  return krazy.duel_json(d, v, p_puzzle) || jsonb_build_object('now', now());
end $$;

-- One function with defaults, not two: older versions of the app call it without the rounds.
drop function public.kz_duel_report(uuid, real, boolean, boolean, int, int, boolean);
/** Reports where this player stands: points so far on the way, and the final word at the end. */
create function public.kz_duel_report(p_duel uuid, p_progress real, p_finished boolean default false, p_solved boolean default false, p_score int default null, p_time_ms int default null, p_give_up boolean default false, p_rounds jsonb default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v uuid := krazy.me();
  d krazy.duels;
begin
  select * into d from krazy.duels where id = p_duel and v in (host, guest) for update;
  if d.id is null then raise exception 'no_such_duel'; end if;
  if d.status in ('playing', 'done') and now() >= d.start_at then
    update krazy.duel_players set
      progress = greatest(0, least(1, p_progress)),
      finished_at = case when p_finished or p_give_up then now() end,
      solved = case when p_finished then p_solved when p_give_up then false end,
      score = coalesce(p_score, score), time_ms = coalesce(p_time_ms, time_ms), rounds = coalesce(p_rounds, rounds), gave_up = p_give_up
    where duel_id = p_duel and user_id = v and finished_at is null;
    if p_finished or p_give_up then perform krazy.settle(p_duel); end if;
  elsif d.status = 'playing' and p_give_up then
    update krazy.duel_players set finished_at = now(), solved = false, gave_up = true where duel_id = p_duel and user_id = v and finished_at is null;
    perform krazy.settle(p_duel);
  end if;
  return public.kz_duel(p_duel, false);
end $$;

-- Matches still open were played by the old rules, whose numbers don't compare with points.
update krazy.duels set status = 'cancelled', ended_at = now() where status in ('invited', 'playing');

revoke all on all functions in schema krazy from public, anon, authenticated;
revoke all on function public.kz_duel_report(uuid, real, boolean, boolean, int, int, boolean, jsonb) from public, anon;
grant execute on function public.kz_duel_report(uuid, real, boolean, boolean, int, int, boolean, jsonb) to authenticated;
