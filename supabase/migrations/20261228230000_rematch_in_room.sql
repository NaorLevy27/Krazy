-- Another match from inside the room: offered to the other side on the result screen, with no
-- ringing while they are still there. Leaving the room is the answer "not now".

alter table krazy.duels add column again_of uuid references krazy.duels (id) on delete set null;
create index duels_by_again on krazy.duels (again_of, created_at desc) where again_of is not null;
alter table krazy.duel_players add column left_at timestamptz;

/** In the room right now. A look that was on its way when the player left does not count as coming back. */
create function krazy.here(x krazy.duel_players) returns boolean language sql stable set search_path = '' as $$
  select coalesce(x.seen_at > now() - interval '8 seconds' and (x.left_at is null or x.seen_at > x.left_at + interval '3 seconds'), false)
$$;

create or replace function krazy.duel_json(d krazy.duels, viewer uuid, with_puzzle boolean) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', d.id, 'gameId', d.game_id, 'difficulty', d.difficulty, 'status', d.status, 'winner', d.winner, 'mode', d.mode,
    'format', d.format, 'total', d.total, 'games', d.games, 'draw', d.draw, 'againOf', d.again_of,
    'again', (select jsonb_build_object('id', n.id, 'status', n.status, 'mine', n.host = viewer, 'accepted', n.accepted_at is not null, 'gameId', n.game_id, 'games', n.games, 'difficulty', n.difficulty)
      from krazy.duels n where n.again_of = d.id order by n.created_at desc limit 1),
    'mine', d.host = viewer, 'createdAt', d.created_at, 'acceptedAt', d.accepted_at, 'startAt', d.start_at, 'endedAt', d.ended_at,
    'rival', (select jsonb_build_object('id', p.id, 'name', p.username, 'avatar', p.avatar) from krazy.profiles p where p.id = case when d.host = viewer then d.guest else d.host end),
    'players', coalesce((select jsonb_object_agg(x.user_id, jsonb_build_object('progress', x.progress, 'finishedAt', x.finished_at, 'solved', x.solved, 'score', x.score,
        'timeMs', x.time_ms, 'gaveUp', x.gave_up, 'rounds', x.rounds, 'roundAt', x.round_at, 'emote', x.emote, 'emoteAt', x.emote_at, 'veto', x.veto,
        'here', krazy.here(x))) from krazy.duel_players x where x.duel_id = d.id), '{}'::jsonb))
    || case when with_puzzle then jsonb_build_object('puzzle', d.puzzle) else '{}'::jsonb end
$$;

drop function public.kz_duel_new(uuid, text, int, text, text, text, jsonb, int);
create function public.kz_duel_new(p_friend uuid, p_game text, p_difficulty int, p_puzzle text, p_mode text default 'live', p_format text default 'points', p_games jsonb default null, p_total int default null, p_again uuid default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v uuid := krazy.me();
  d krazy.duels;
  list text[] := (select array_agg(g order by i) from jsonb_array_elements_text(p_games) with ordinality t(g, i));
  n int := coalesce(p_total, cardinality(list), 1);
begin
  -- Only the current app makes rooms; an older one is asked to update.
  if list is null or p_mode <> 'live' or p_format <> 'best' then raise exception 'update_app'; end if;
  if not krazy.are_friends(v, p_friend) then raise exception 'not_friends'; end if;
  if n not in (1, 3, 5) or cardinality(list) not in (n, n + 2) then raise exception 'bad_match'; end if;
  if exists (select 1 from unnest(list) g where g !~ '^[a-z-]{2,40}$') then raise exception 'bad_game'; end if;
  if p_again is not null then
    -- One at a time for the two of them; both asking for another match at once is a yes from both.
    perform 1 from krazy.duels where id = p_again and status = 'done' and v in (host, guest) and p_friend in (host, guest) for update;
    if not found then raise exception 'no_such_duel'; end if;
    update krazy.duels set accepted_at = now() where again_of = p_again and host = p_friend and guest = v and status = 'invited' and accepted_at is null returning * into d;
    if d.id is not null then return krazy.duel_json(d, v, true) || jsonb_build_object('now', now()); end if;
  end if;
  if (select count(*) from krazy.duels where host = v and created_at > now() - interval '1 hour') >= 60 then raise exception 'slow_down'; end if;
  -- One room at a time: a new invitation takes the place of the last.
  update krazy.duels set status = 'cancelled', ended_at = now() where host = v and status = 'invited';
  insert into krazy.duels (host, guest, game_id, difficulty, puzzle, mode, format, total, games, draw, again_of)
    values (v, p_friend, p_game, p_difficulty, p_puzzle, 'live', 'best', n, list, cardinality(list) > n, p_again) returning * into d;
  insert into krazy.duel_players (duel_id, user_id, seen_at) values (d.id, v, now()), (d.id, p_friend, null);
  return krazy.duel_json(d, v, true) || jsonb_build_object('now', now());
end $$;

/** Out of the room after a match: another one offered here is refused, and one offered by me is withdrawn. */
create function public.kz_duel_leave(p_duel uuid) returns void language plpgsql security definer set search_path = '' as $$
declare
  v uuid := krazy.me();
begin
  update krazy.duel_players set left_at = now() where duel_id = p_duel and user_id = v;
  update krazy.duels set status = case when host = v then 'cancelled' else 'declined' end, ended_at = now()
    where again_of = p_duel and v in (host, guest) and status = 'invited' and accepted_at is null;
end $$;

/** A match, for one of its two. Asking for it is also what says "I am in the room". */
create or replace function public.kz_duel(p_duel uuid, p_puzzle boolean default false) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  v uuid := krazy.me();
  d krazy.duels;
begin
  perform krazy.close_late(v);
  select * into d from krazy.duels where id = p_duel and v in (host, guest) for update;
  if d.id is null then raise exception 'no_such_duel'; end if;
  if d.status in ('invited', 'playing', 'done') then
    update krazy.duel_players set seen_at = now() where duel_id = p_duel and user_id = v;
  end if;
  if d.status = 'invited' and d.accepted_at is not null
     and (select count(*) from krazy.duel_players x where x.duel_id = p_duel and x.seen_at > now() - interval '6 seconds') = 2 then
    -- A drawn match: ten seconds to strike a game out, then eight to see the draw and get ready.
    update krazy.duels set status = 'playing', start_at = now() + case when d.draw then interval '18 seconds' else interval '8 seconds' end where id = p_duel returning * into d;
  end if;
  return krazy.duel_json(d, v, p_puzzle) || jsonb_build_object('now', now());
end $$;

/**
 * For the 'push' function only: whom to notify about something `p_from` really did, and once.
 * 'invite': my invitation, to the guest, unless it is another match and they still sit in the room.
 * 'ready': I said yes, to a host who is not in the room. 'friend': my friend request, to the one I asked.
 */
create or replace function public.kz_push_job(p_from uuid, p_kind text, p_id uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  d krazy.duels;
  target uuid;
begin
  if p_kind = 'invite' then
    update krazy.duels x set rung_at = now() where x.id = p_id and x.host = p_from and x.status = 'invited' and x.accepted_at is null and x.rung_at is null
      and not exists (select 1 from krazy.duel_players y where y.duel_id = x.again_of and y.user_id = x.guest and krazy.here(y)) returning * into d;
    target := d.guest;
  elsif p_kind = 'ready' then
    update krazy.duels x set called_at = now() where x.id = p_id and x.guest = p_from and x.status = 'invited' and x.accepted_at is not null and x.called_at is null
      and not exists (select 1 from krazy.duel_players y where y.duel_id in (x.id, x.again_of) and y.user_id = x.host and y.seen_at > now() - interval '6 seconds') returning * into d;
    target := d.host;
  elsif p_kind = 'friend' then
    update krazy.friendships set rung_at = now() where a = least(p_from, p_id) and b = greatest(p_from, p_id) and asked_by = p_from and not accepted and rung_at is null
      returning p_id into target;
  end if;
  if target is null then return null; end if;
  return jsonb_build_object('from', (select username from krazy.profiles where id = p_from), 'total', d.total,
    'subs', coalesce((select jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'keys', jsonb_build_object('p256dh', s.p256dh, 'auth', s.auth))) from krazy.push_subs s where s.user_id = target), '[]'::jsonb));
end $$;

revoke all on all functions in schema krazy from public, anon, authenticated;
revoke all on function public.kz_duel_new(uuid, text, int, text, text, text, jsonb, int, uuid), public.kz_duel_leave(uuid) from public, anon;
grant execute on function public.kz_duel_new(uuid, text, int, text, text, text, jsonb, int, uuid), public.kz_duel_leave(uuid) to authenticated;
