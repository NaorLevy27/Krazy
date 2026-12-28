-- Krazy's server: accounts, cloud saves, friends and head-to-head duels.
-- Tables live in a schema the API does not expose. The app reaches them only through the
-- functions at the bottom, each of which works for the signed-in player alone.

create schema if not exists krazy;
revoke all on schema krazy from public, anon, authenticated;

create table krazy.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null,
  username_key text not null unique,
  stars integer not null default 0 check (stars >= 0),
  solved integer not null default 0 check (solved >= 0),
  streak integer not null default 0 check (streak >= 0),
  week_key text not null default '',
  week_stars integer not null default 0 check (week_stars >= 0),
  avatar jsonb,
  created_at timestamptz not null default now(),
  seen_at timestamptz not null default now()
);

create sequence krazy.saves_rev;
create table krazy.saves (
  user_id uuid not null references krazy.profiles (id) on delete cascade,
  kind text not null check (kind in ('game', 'result', 'purchase', 'bonus', 'doc', 'local')),
  key text not null check (length(key) between 1 and 200),
  value jsonb,
  at bigint not null,
  rev bigint not null default nextval('krazy.saves_rev'),
  primary key (user_id, kind, key)
);
create index saves_by_rev on krazy.saves (user_id, rev);

create table krazy.friendships (
  a uuid not null references krazy.profiles (id) on delete cascade,
  b uuid not null references krazy.profiles (id) on delete cascade,
  asked_by uuid not null,
  accepted boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (a, b),
  check (a < b)
);
create index friendships_by_b on krazy.friendships (b);

create table krazy.duels (
  id uuid primary key default gen_random_uuid(),
  host uuid not null references krazy.profiles (id) on delete cascade,
  guest uuid not null references krazy.profiles (id) on delete cascade,
  game_id text not null check (game_id ~ '^[a-z-]{2,40}$'),
  difficulty smallint not null check (difficulty between 1 and 5),
  puzzle text not null check (length(puzzle) <= 200000),
  status text not null default 'invited' check (status in ('invited', 'playing', 'done', 'declined', 'cancelled')),
  winner uuid,
  created_at timestamptz not null default now(),
  start_at timestamptz,
  ended_at timestamptz,
  check (host <> guest)
);
create index duels_by_host on krazy.duels (host, created_at desc);
create index duels_by_guest on krazy.duels (guest, created_at desc);

create table krazy.duel_players (
  duel_id uuid not null references krazy.duels (id) on delete cascade,
  user_id uuid not null references krazy.profiles (id) on delete cascade,
  progress real not null default 0 check (progress between 0 and 1),
  finished_at timestamptz,
  solved boolean,
  score integer,
  time_ms integer,
  gave_up boolean not null default false,
  primary key (duel_id, user_id)
);
create index duel_players_by_user on krazy.duel_players (user_id);

create table krazy.signup_log (at timestamptz not null default now(), who text not null);
create index signup_log_at on krazy.signup_log (at);

alter table krazy.profiles enable row level security;
alter table krazy.saves enable row level security;
alter table krazy.friendships enable row level security;
alter table krazy.duels enable row level security;
alter table krazy.duel_players enable row level security;
alter table krazy.signup_log enable row level security;

-- ---------- helpers (not callable from the app) ----------

create function krazy.me() returns uuid language plpgsql stable set search_path = '' as $$
declare v uuid := auth.uid();
begin
  if v is null or not exists (select 1 from krazy.profiles where id = v) then
    raise exception 'signed_out' using errcode = '28000';
  end if;
  return v;
end $$;

/** Usernames that look the same are the same: case, spaces, final letters, quotes and dashes aside. */
create function krazy.name_key(p text) returns text language sql immutable set search_path = '' as $$
  select translate(lower(regexp_replace(normalize(coalesce(p, ''), nfkc), '[\s''"׳״._-]+', '', 'g')), 'ךםןףץ', 'כמנפצ')
$$;

create function krazy.are_friends(x uuid, y uuid) returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from krazy.friendships f where f.a = least(x, y) and f.b = greatest(x, y) and f.accepted)
$$;

create function krazy.person(p krazy.profiles) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'name', p.username, 'stars', p.stars, 'solved', p.solved, 'streak', p.streak,
    'weekKey', p.week_key, 'weekStars', p.week_stars, 'avatar', p.avatar, 'online', p.seen_at > now() - interval '70 seconds')
$$;

create function krazy.duel_json(d krazy.duels, viewer uuid, with_puzzle boolean) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', d.id, 'gameId', d.game_id, 'difficulty', d.difficulty, 'status', d.status, 'winner', d.winner,
    'mine', d.host = viewer, 'createdAt', d.created_at, 'startAt', d.start_at, 'endedAt', d.ended_at,
    'rival', (select jsonb_build_object('id', p.id, 'name', p.username) from krazy.profiles p where p.id = case when d.host = viewer then d.guest else d.host end),
    'players', coalesce((select jsonb_object_agg(x.user_id, jsonb_build_object('progress', x.progress, 'finishedAt', x.finished_at, 'solved', x.solved,
        'score', x.score, 'timeMs', x.time_ms, 'gaveUp', x.gave_up)) from krazy.duel_players x where x.duel_id = d.id), '{}'::jsonb))
    || case when with_puzzle then jsonb_build_object('puzzle', d.puzzle) else '{}'::jsonb end
$$;

/** Ends a duel when it is decided: first to solve; if nobody solved, the higher score or the further along. */
create function krazy.settle(p_duel uuid) returns void language plpgsql set search_path = '' as $$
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
  if x.solved and y.solved then
    win := case when x.finished_at <= y.finished_at then d.host else d.guest end;
  elsif x.solved then win := d.host;
  elsif y.solved then win := d.guest;
  elsif x.gave_up and not y.gave_up then win := d.guest;
  elsif y.gave_up and not x.gave_up then win := d.host;
  elsif x.finished_at is null or y.finished_at is null then return;
  elsif coalesce(x.score, 0) <> coalesce(y.score, 0) then
    win := case when coalesce(x.score, 0) > coalesce(y.score, 0) then d.host else d.guest end;
  elsif abs(x.progress - y.progress) > 0.001 then
    win := case when x.progress > y.progress then d.host else d.guest end;
  end if;
  update krazy.duels set status = 'done', winner = win, ended_at = now() where id = p_duel;
end $$;

-- ---------- what the app may call ----------

/** Creates the profile of a brand-new account. Called by the signup function only. */
create function public.kz_new_profile(p_id uuid, p_username text) returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into krazy.profiles (id, username, username_key) values (p_id, btrim(p_username), krazy.name_key(p_username));
end $$;

/** Is a name free, and is this not a flood of new accounts? Called by the signup function only. */
create function public.kz_signup_check(p_username text, p_who text) returns text language plpgsql security definer set search_path = '' as $$
begin
  delete from krazy.signup_log where at < now() - interval '1 day';
  if (select count(*) from krazy.signup_log where who = p_who and at > now() - interval '1 hour') >= 8
     or (select count(*) from krazy.signup_log where at > now() - interval '1 hour') >= 60 then
    return 'slow_down';
  end if;
  insert into krazy.signup_log (who) values (p_who);
  if exists (select 1 from krazy.profiles where username_key = krazy.name_key(p_username)) then return 'taken'; end if;
  return 'ok';
end $$;

create function public.kz_push(p_items jsonb, p_stats jsonb default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v uuid := krazy.me();
begin
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 400 then raise exception 'too_many'; end if;
  perform pg_advisory_xact_lock(hashtextextended(v::text, 7));
  if (select count(*) from krazy.saves where user_id = v) > 40000 then raise exception 'full'; end if;
  insert into krazy.saves as s (user_id, kind, key, value, at)
    select v, i ->> 'kind', i ->> 'key', i -> 'value', (i ->> 'at')::bigint
    from jsonb_array_elements(p_items) i
    where length(i::text) < 400000
  on conflict (user_id, kind, key) do update set value = excluded.value, at = excluded.at, rev = nextval('krazy.saves_rev')
    where excluded.at > s.at;
  if p_stats is not null then
    update krazy.profiles set
      stars = greatest(0, least(coalesce((p_stats ->> 'stars')::int, stars), 10000000)),
      solved = greatest(0, least(coalesce((p_stats ->> 'solved')::int, solved), 1000000)),
      streak = greatest(0, least(coalesce((p_stats ->> 'streak')::int, streak), 100000)),
      week_key = left(coalesce(p_stats ->> 'weekKey', week_key), 12),
      week_stars = greatest(0, least(coalesce((p_stats ->> 'weekStars')::int, week_stars), 1000000)),
      avatar = case when length((p_stats -> 'avatar')::text) < 2000 then p_stats -> 'avatar' else avatar end,
      seen_at = now()
    where id = v;
  end if;
  return jsonb_build_object('ok', true);
end $$;

create function public.kz_pull(p_since bigint) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v uuid := krazy.me();
begin
  return (
    select jsonb_build_object('items', coalesce(jsonb_agg(jsonb_build_object('kind', t.kind, 'key', t.key, 'value', t.value, 'at', t.at) order by t.rev), '[]'::jsonb),
      'rev', coalesce(max(t.rev), p_since), 'more', count(*) = 300)
    from (select * from krazy.saves where user_id = v and rev > p_since order by rev limit 300) t);
end $$;

/** Everything the friends screen shows, in one call. */
create function public.kz_social() returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v uuid := krazy.me();
begin
  update krazy.profiles set seen_at = now() where id = v;
  update krazy.duels set status = 'cancelled', ended_at = now() where v in (host, guest) and status = 'invited' and created_at < now() - interval '1 hour';
  update krazy.duels set status = 'done', ended_at = now() where v in (host, guest) and status = 'playing' and start_at < now() - interval '3 hours';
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
      from (select * from krazy.duels where v in (host, guest) and (status in ('invited', 'playing') or created_at > now() - interval '14 days') order by created_at desc limit 20) d), '[]'::jsonb),
    'duelWins', (select count(*) from krazy.duels d where d.status = 'done' and d.winner = v));
end $$;

create function public.kz_friend_ask(p_username text) returns text language plpgsql security definer set search_path = '' as $$
declare
  v uuid := krazy.me();
  other uuid;
  f krazy.friendships;
begin
  select id into other from krazy.profiles where username_key = krazy.name_key(p_username);
  if other is null then return 'unknown'; end if;
  if other = v then return 'self'; end if;
  if (select count(*) from krazy.friendships where asked_by = v and not accepted) >= 30 then return 'too_many'; end if;
  insert into krazy.friendships (a, b, asked_by) values (least(v, other), greatest(v, other), v) on conflict do nothing;
  select * into f from krazy.friendships where a = least(v, other) and b = greatest(v, other) for update;
  if f.accepted then return 'friends'; end if;
  if f.asked_by <> v then
    update krazy.friendships set accepted = true where a = f.a and b = f.b;
    return 'friends';
  end if;
  return 'asked';
end $$;

/** Accepts a request, or removes one (or a friendship). Only the one who was asked can accept. */
create function public.kz_friend_set(p_other uuid, p_accept boolean) returns void language plpgsql security definer set search_path = '' as $$
declare
  v uuid := krazy.me();
begin
  if p_accept then
    update krazy.friendships set accepted = true where a = least(v, p_other) and b = greatest(v, p_other) and asked_by <> v;
  else
    delete from krazy.friendships where a = least(v, p_other) and b = greatest(v, p_other);
    update krazy.duels set status = 'cancelled', ended_at = now() where status = 'invited' and v in (host, guest) and p_other in (host, guest);
  end if;
end $$;

create function public.kz_duel_new(p_friend uuid, p_game text, p_difficulty int, p_puzzle text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v uuid := krazy.me();
  d krazy.duels;
begin
  if not krazy.are_friends(v, p_friend) then raise exception 'not_friends'; end if;
  -- One open invitation at a time: a new one takes the place of the last.
  update krazy.duels set status = 'cancelled', ended_at = now() where host = v and status = 'invited';
  if (select count(*) from krazy.duels where host = v and created_at > now() - interval '1 hour') >= 60 then raise exception 'slow_down'; end if;
  insert into krazy.duels (host, guest, game_id, difficulty, puzzle) values (v, p_friend, p_game, p_difficulty, p_puzzle) returning * into d;
  insert into krazy.duel_players (duel_id, user_id) values (d.id, v), (d.id, p_friend);
  return krazy.duel_json(d, v, true) || jsonb_build_object('now', now());
end $$;

create function public.kz_duel_answer(p_duel uuid, p_accept boolean) returns void language plpgsql security definer set search_path = '' as $$
declare
  v uuid := krazy.me();
begin
  if p_accept then
    -- Both screens need a moment to load the board: the race starts together, a few seconds from now.
    update krazy.duels set status = 'playing', start_at = now() + interval '6 seconds' where id = p_duel and guest = v and status = 'invited';
  else
    update krazy.duels set status = case when host = v then 'cancelled' else 'declined' end, ended_at = now() where id = p_duel and v in (host, guest) and status = 'invited';
  end if;
end $$;

create function public.kz_duel(p_duel uuid, p_puzzle boolean default false) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v uuid := krazy.me();
  d krazy.duels;
begin
  select * into d from krazy.duels where id = p_duel and v in (host, guest);
  if d.id is null then raise exception 'no_such_duel'; end if;
  return krazy.duel_json(d, v, p_puzzle) || jsonb_build_object('now', now());
end $$;

/** Reports where this player stands; the server's clock says who was first. */
create function public.kz_duel_report(p_duel uuid, p_progress real, p_finished boolean default false, p_solved boolean default false, p_score int default null, p_time_ms int default null, p_give_up boolean default false)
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
      score = p_score, time_ms = p_time_ms, gave_up = p_give_up
    where duel_id = p_duel and user_id = v and finished_at is null;
    if p_finished or p_give_up then perform krazy.settle(p_duel); end if;
  elsif d.status = 'playing' and p_give_up then
    update krazy.duel_players set finished_at = now(), solved = false, gave_up = true where duel_id = p_duel and user_id = v and finished_at is null;
    perform krazy.settle(p_duel);
  end if;
  return public.kz_duel(p_duel, false);
end $$;

create function public.kz_delete_me() returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from auth.users where id = krazy.me();
end $$;

-- ---------- who may call what ----------

revoke all on all functions in schema krazy from public, anon, authenticated;
revoke all on all tables in schema krazy from public, anon, authenticated;
revoke all on function public.kz_new_profile(uuid, text), public.kz_signup_check(text, text) from public, anon, authenticated;
grant execute on function public.kz_new_profile(uuid, text), public.kz_signup_check(text, text) to service_role;

revoke all on function public.kz_push(jsonb, jsonb), public.kz_pull(bigint), public.kz_social(), public.kz_friend_ask(text), public.kz_friend_set(uuid, boolean),
  public.kz_duel_new(uuid, text, int, text), public.kz_duel_answer(uuid, boolean), public.kz_duel(uuid, boolean),
  public.kz_duel_report(uuid, real, boolean, boolean, int, int, boolean), public.kz_delete_me() from public, anon;
grant execute on function public.kz_push(jsonb, jsonb), public.kz_pull(bigint), public.kz_social(), public.kz_friend_ask(text), public.kz_friend_set(uuid, boolean),
  public.kz_duel_new(uuid, text, int, text), public.kz_duel_answer(uuid, boolean), public.kz_duel(uuid, boolean),
  public.kz_duel_report(uuid, real, boolean, boolean, int, int, boolean), public.kz_delete_me() to authenticated;
