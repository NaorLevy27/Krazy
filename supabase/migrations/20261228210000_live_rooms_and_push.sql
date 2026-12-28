-- Matches are live only. An invitation rings for three minutes; the match starts once both sides
-- are in the room, by the server's clock. A drawn match offers two games too many, and each side
-- may strike one out. A phone that allowed it gets a notification when it is invited.

alter table krazy.duels
  add column accepted_at timestamptz,
  add column draw boolean not null default false,
  add column rung_at timestamptz,
  add column called_at timestamptz;
alter table krazy.duels drop constraint duels_games_check, add constraint duels_games_check check (games is null or cardinality(games) between 1 and 7);
alter table krazy.duel_players add column seen_at timestamptz, add column veto smallint;
alter table krazy.friendships add column rung_at timestamptz;

create table krazy.push_subs (
  endpoint text primary key check (length(endpoint) <= 1000),
  user_id uuid not null references krazy.profiles (id) on delete cascade,
  p256dh text not null check (length(p256dh) between 40 and 200),
  auth text not null check (length(auth) between 10 and 60),
  created_at timestamptz not null default now()
);
create index push_subs_by_user on krazy.push_subs (user_id);
-- The one key pair notifications are signed with. Made by the 'push' function on its first run.
create table krazy.push_keys (one boolean primary key default true check (one), pub text not null, priv text not null);
alter table krazy.push_subs enable row level security;
alter table krazy.push_keys enable row level security;
revoke all on krazy.push_subs, krazy.push_keys from public, anon, authenticated;

create or replace function krazy.duel_json(d krazy.duels, viewer uuid, with_puzzle boolean) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', d.id, 'gameId', d.game_id, 'difficulty', d.difficulty, 'status', d.status, 'winner', d.winner, 'mode', d.mode,
    'format', d.format, 'total', d.total, 'games', d.games, 'draw', d.draw,
    'mine', d.host = viewer, 'createdAt', d.created_at, 'acceptedAt', d.accepted_at, 'startAt', d.start_at, 'endedAt', d.ended_at,
    'rival', (select jsonb_build_object('id', p.id, 'name', p.username, 'avatar', p.avatar) from krazy.profiles p where p.id = case when d.host = viewer then d.guest else d.host end),
    'players', coalesce((select jsonb_object_agg(x.user_id, jsonb_build_object('progress', x.progress, 'finishedAt', x.finished_at, 'solved', x.solved, 'score', x.score,
        'timeMs', x.time_ms, 'gaveUp', x.gave_up, 'rounds', x.rounds, 'roundAt', x.round_at, 'emote', x.emote, 'emoteAt', x.emote_at, 'veto', x.veto,
        'here', coalesce(x.seen_at > now() - interval '8 seconds', false))) from krazy.duel_players x where x.duel_id = d.id), '{}'::jsonb))
    || case when with_puzzle then jsonb_build_object('puzzle', d.puzzle) else '{}'::jsonb end
$$;

/** Closes what was left open: invitations nobody answered, and live matches one side has gone from. */
create or replace function krazy.close_late(v uuid) returns void language plpgsql set search_path = '' as $$
declare
  late record;
begin
  update krazy.duels set status = 'cancelled', ended_at = now()
    where v in (host, guest) and status = 'invited' and coalesce(accepted_at, created_at) < now() - interval '3 minutes';
  for late in
    select d.id, (select y.user_id from krazy.duel_players x join krazy.duel_players y on y.duel_id = x.duel_id and y.user_id <> x.user_id
        where x.duel_id = d.id and y.finished_at is null and krazy.played(x) > krazy.played(y) and x.round_at < now() - interval '90 seconds' limit 1) as gone, d.start_at
      from krazy.duels d where v in (d.host, d.guest) and d.status = 'playing'
  loop
    if late.gone is not null then
      update krazy.duel_players set finished_at = now(), solved = false, gave_up = true where duel_id = late.id and user_id = late.gone;
      perform krazy.settle(late.id);
    elsif late.start_at < now() - interval '1 hour' then
      update krazy.duel_players set finished_at = now(), solved = false where duel_id = late.id and finished_at is null;
      perform krazy.settle(late.id);
    end if;
  end loop;
end $$;

drop function public.kz_duel_new(uuid, text, int, text, text, text, jsonb);
create function public.kz_duel_new(p_friend uuid, p_game text, p_difficulty int, p_puzzle text, p_mode text default 'live', p_format text default 'points', p_games jsonb default null, p_total int default null) returns jsonb language plpgsql security definer set search_path = '' as $$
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
  if (select count(*) from krazy.duels where host = v and created_at > now() - interval '1 hour') >= 60 then raise exception 'slow_down'; end if;
  -- One room at a time: a new invitation takes the place of the last.
  update krazy.duels set status = 'cancelled', ended_at = now() where host = v and status = 'invited';
  insert into krazy.duels (host, guest, game_id, difficulty, puzzle, mode, format, total, games, draw)
    values (v, p_friend, p_game, p_difficulty, p_puzzle, 'live', 'best', n, list, cardinality(list) > n) returning * into d;
  insert into krazy.duel_players (duel_id, user_id, seen_at) values (d.id, v, now()), (d.id, p_friend, null);
  return krazy.duel_json(d, v, true) || jsonb_build_object('now', now());
end $$;

/** Yes: into the room (the start waits for both to be there). No: the invitation is over. */
create or replace function public.kz_duel_answer(p_duel uuid, p_accept boolean) returns void language plpgsql security definer set search_path = '' as $$
declare
  v uuid := krazy.me();
begin
  perform krazy.close_late(v);
  if p_accept then
    update krazy.duels set accepted_at = now() where id = p_duel and guest = v and status = 'invited' and accepted_at is null;
  else
    update krazy.duels set status = case when host = v then 'cancelled' else 'declined' end, ended_at = now()
      where id = p_duel and v in (host, guest) and status = 'invited';
  end if;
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
  if d.status in ('invited', 'playing') then
    update krazy.duel_players set seen_at = now() where duel_id = p_duel and user_id = v;
  end if;
  if d.status = 'invited' and d.accepted_at is not null
     and (select count(*) from krazy.duel_players x where x.duel_id = p_duel and x.seen_at > now() - interval '6 seconds') = 2 then
    -- A drawn match: ten seconds to strike a game out, then eight to see the draw and get ready.
    update krazy.duels set status = 'playing', start_at = now() + case when d.draw then interval '18 seconds' else interval '8 seconds' end where id = p_duel returning * into d;
  end if;
  return krazy.duel_json(d, v, p_puzzle) || jsonb_build_object('now', now());
end $$;

/** Strikes one of the drawn games out, or none (-1), while there is time. */
create function public.kz_duel_veto(p_duel uuid, p_game int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v uuid := krazy.me();
  d krazy.duels;
begin
  select * into d from krazy.duels where id = p_duel and v in (host, guest) for update;
  if d.id is null then raise exception 'no_such_duel'; end if;
  if d.draw and d.status = 'playing' and now() < d.start_at - interval '8 seconds' and p_game between -1 and cardinality(d.games) - 1 then
    update krazy.duel_players set veto = p_game where duel_id = p_duel and user_id = v and veto is null;
    if not exists (select 1 from krazy.duel_players x where x.duel_id = p_duel and x.veto is null) then
      update krazy.duels set start_at = least(start_at, now() + interval '8 seconds') where id = p_duel;
    end if;
  end if;
  return public.kz_duel(p_duel, false);
end $$;

/* ---------- notifications ---------- */

/** This phone, for this player. The same phone under another account moves to it. */
create function public.kz_push_on(p_endpoint text, p_p256dh text, p_auth text) returns void language plpgsql security definer set search_path = '' as $$
declare
  v uuid := krazy.me();
begin
  -- Only the phone makers' own notification servers are ever written to.
  if p_endpoint !~ '^https://([a-z0-9-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)/' then raise exception 'bad_endpoint'; end if;
  insert into krazy.push_subs (endpoint, user_id, p256dh, auth) values (p_endpoint, v, p_p256dh, p_auth)
    on conflict (endpoint) do update set user_id = v, p256dh = excluded.p256dh, auth = excluded.auth, created_at = now();
  delete from krazy.push_subs where user_id = v and endpoint not in (select endpoint from krazy.push_subs where user_id = v order by created_at desc limit 5);
end $$;

create function public.kz_push_off(p_endpoint text) returns void language sql security definer set search_path = '' as $$
  delete from krazy.push_subs where endpoint = p_endpoint and user_id = krazy.me()
$$;

/** For the 'push' function only: the key pair, kept from the first call on. */
create function public.kz_push_keys(p_pub text, p_priv text) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if p_pub is not null then insert into krazy.push_keys (pub, priv) values (p_pub, p_priv) on conflict do nothing; end if;
  return (select jsonb_build_object('pub', pub, 'priv', priv) from krazy.push_keys);
end $$;

/**
 * For the 'push' function only: whom to notify about something `p_from` really did, and once.
 * 'invite': my invitation, to the guest. 'ready': I said yes, to a host who is not in the room.
 * 'friend': my friend request, to the one I asked.
 */
create function public.kz_push_job(p_from uuid, p_kind text, p_id uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  d krazy.duels;
  target uuid;
begin
  if p_kind = 'invite' then
    update krazy.duels set rung_at = now() where id = p_id and host = p_from and status = 'invited' and rung_at is null returning * into d;
    target := d.guest;
  elsif p_kind = 'ready' then
    update krazy.duels x set called_at = now() where x.id = p_id and x.guest = p_from and x.status = 'invited' and x.accepted_at is not null and x.called_at is null
      and not exists (select 1 from krazy.duel_players y where y.duel_id = x.id and y.user_id = x.host and y.seen_at > now() - interval '6 seconds') returning * into d;
    target := d.host;
  elsif p_kind = 'friend' then
    update krazy.friendships set rung_at = now() where a = least(p_from, p_id) and b = greatest(p_from, p_id) and asked_by = p_from and not accepted and rung_at is null
      returning p_id into target;
  end if;
  if target is null then return null; end if;
  return jsonb_build_object('from', (select username from krazy.profiles where id = p_from), 'total', d.total,
    'subs', coalesce((select jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'keys', jsonb_build_object('p256dh', s.p256dh, 'auth', s.auth))) from krazy.push_subs s where s.user_id = target), '[]'::jsonb));
end $$;

/** For the 'push' function only: a phone that no longer takes notifications. */
create function public.kz_push_gone(p_endpoint text) returns void language sql security definer set search_path = '' as $$
  delete from krazy.push_subs where endpoint = p_endpoint
$$;

revoke all on all functions in schema krazy from public, anon, authenticated;
revoke all on function public.kz_duel_new(uuid, text, int, text, text, text, jsonb, int), public.kz_duel_veto(uuid, int), public.kz_push_on(text, text, text), public.kz_push_off(text) from public, anon;
grant execute on function public.kz_duel_new(uuid, text, int, text, text, text, jsonb, int), public.kz_duel_veto(uuid, int), public.kz_push_on(text, text, text), public.kz_push_off(text) to authenticated;
revoke all on function public.kz_push_keys(text, text), public.kz_push_job(uuid, text, uuid), public.kz_push_gone(text) from public, anon, authenticated;
grant execute on function public.kz_push_keys(text, text), public.kz_push_job(uuid, text, uuid), public.kz_push_gone(text) to service_role;
