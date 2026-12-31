-- A series by points: nobody stops the other, all the rounds are played, and what was gathered
-- over them decides. How a round is counted is in online/score.ts. Matches from before go on by
-- their own rules.

/** Points of the first n rounds: the answer, the speed and the clean solve, less mistakes and hints. */
create function krazy.series_points(r jsonb, n int) returns int language sql immutable set search_path = '' as $$
  select coalesce(sum(greatest(0, coalesce((x.v ->> 'base')::int, 0) + coalesce((x.v ->> 'speed')::int, 0) + coalesce((x.v ->> 'clean')::int, 0) - coalesce((x.v ->> 'less')::int, 0))), 0)::int
    from jsonb_array_elements(coalesce(r, '[]'::jsonb)) with ordinality x(v, i) where x.i <= n
$$;
revoke all on function krazy.series_points(jsonb, int) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION krazy.settle(p_duel uuid)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  d krazy.duels;
  x krazy.duel_players;
  y krazy.duel_players;
  win uuid;
  w int[];
  n int;
  px int;
  py int;
  ended boolean;
begin
  select * into d from krazy.duels where id = p_duel for update;
  if d.status <> 'playing' then return; end if;
  select * into x from krazy.duel_players where duel_id = p_duel and user_id = d.host;
  select * into y from krazy.duel_players where duel_id = p_duel and user_id = d.guest;
  ended := x.finished_at is not null and y.finished_at is not null;
  if x.gave_up and not y.gave_up then win := d.guest;
  elsif y.gave_up and not x.gave_up then win := d.host;
  elsif d.format = 'points' and d.games is not null then
    -- Every round is played by both, and the points of all of them decide. The same for both: one
    -- short round more; and the same again: the shorter time.
    n := least(krazy.played(x), krazy.played(y));
    if n < d.total then return; end if;
    px := krazy.series_points(x.rounds, n); py := krazy.series_points(y.rounds, n);
    if px <> py then win := case when px > py then d.host else d.guest end;
    elsif n <= d.total then return;
    elsif coalesce(x.time_ms, 0) <> coalesce(y.time_ms, 0) then
      win := case when coalesce(x.time_ms, 2147483647) < coalesce(y.time_ms, 2147483647) then d.host else d.guest end;
    end if;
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
end $function$;

CREATE OR REPLACE FUNCTION public.kz_duel_new(p_friend uuid, p_game text, p_difficulty integer, p_puzzle text, p_mode text DEFAULT 'live'::text, p_format text DEFAULT 'points'::text, p_games jsonb DEFAULT NULL::jsonb, p_total integer DEFAULT NULL::integer, p_again uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v uuid := krazy.me();
  d krazy.duels;
  list text[] := (select array_agg(g order by i) from jsonb_array_elements_text(p_games) with ordinality t(g, i));
  n int := coalesce(p_total, cardinality(list), 1);
begin
  -- Only the current app makes rooms; an older one is asked to update.
  if list is null or p_mode <> 'live' or p_format not in ('best', 'points') then raise exception 'update_app'; end if;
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
    values (v, p_friend, p_game, p_difficulty, p_puzzle, 'live', p_format, n, list, cardinality(list) > n, p_again) returning * into d;
  insert into krazy.duel_players (duel_id, user_id, seen_at) values (d.id, v, now()), (d.id, p_friend, null);
  return krazy.duel_json(d, v, true) || jsonb_build_object('now', now());
end $function$;

CREATE OR REPLACE FUNCTION public.kz_duel_report(p_duel uuid, p_progress real, p_finished boolean DEFAULT false, p_solved boolean DEFAULT false, p_score integer DEFAULT NULL::integer, p_time_ms integer DEFAULT NULL::integer, p_give_up boolean DEFAULT false, p_rounds jsonb DEFAULT NULL::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v uuid := krazy.me();
  d krazy.duels;
begin
  select * into d from krazy.duels where id = p_duel and v in (host, guest) for update;
  if d.id is null then raise exception 'no_such_duel'; end if;
  if jsonb_array_length(p_rounds) > d.total + (d.format = 'points')::integer and d.games is not null then raise exception 'too_many_rounds'; end if;
  if d.status = 'playing' and (now() >= d.start_at or p_give_up) then
    update krazy.duel_players x set
      progress = greatest(0, least(1, p_progress)),
      finished_at = case when (p_finished and not (d.format = 'points' and d.games is not null)) or p_give_up then now() end,
      solved = case when p_finished then p_solved when p_give_up then false end,
      score = coalesce(p_score, score), time_ms = coalesce(p_time_ms, time_ms), gave_up = p_give_up,
      round_at = case when coalesce(jsonb_array_length(p_rounds), 0) > krazy.played(x) then now() else round_at end,
      rounds = case when coalesce(jsonb_array_length(p_rounds), 0) >= krazy.played(x) then coalesce(p_rounds, rounds) else rounds end
    where duel_id = p_duel and user_id = v and finished_at is null;
    if p_finished or p_give_up or p_rounds is not null then perform krazy.settle(p_duel); end if;
  end if;
  return public.kz_duel(p_duel, false);
end $function$;
