-- One against one, on one board: memory in turns, ארץ עיר, and a hidden word each sets for the
-- other. A table is a match like any other (invitation, ring, winner), and its board lives here:
-- what a player may not see yet never leaves the server.
create table krazy.tables (
  duel_id uuid primary key references krazy.duels (id) on delete cascade,
  kind text not null check (kind in ('pairs', 'places', 'hangman')),
  -- Null until the match starts.
  state jsonb,
  secret jsonb
);
alter table krazy.tables enable row level security;

/** For comparing words: no spaces, hyphens, geresh or final letters, and doubled ו/י as one. */
create function krazy.clean_word(t text) returns text language sql immutable set search_path = '' as $$
  select replace(replace(translate(regexp_replace(coalesce(t, ''), '[^א-ת]', '', 'g'), 'ךםןףץ', 'כמנפצ'), 'וו', 'ו'), 'יי', 'י')
$$;
create function krazy.at_ms(s int) returns bigint language sql volatile set search_path = '' as $$ select (extract(epoch from clock_timestamp()) * 1000)::bigint + s * 1000 $$;
create function krazy.other(d krazy.duels, v uuid) returns uuid language sql immutable set search_path = '' as $$ select case when d.host = v then d.guest else d.host end $$;

/** A new board. */
create function krazy.table_deal(k text, d krazy.duels, out state jsonb, out secret jsonb) language plpgsql volatile set search_path = '' as $$
declare
  n int := (array[8, 10, 12, 15, 18])[d.difficulty];
  faces text[];
  first uuid := case when random() < 0.5 then d.host else d.guest end;
begin
  if k = 'pairs' then
    select array_agg(f) into faces from (select f from unnest(array['🌸','🌙','⭐','🍓','🍋','🍉','🥑','🍒','🌵','🍄','🐚','🦋','🐢','🦊','🐼','🐙','🎈','🎧','📷','🎨','☕','🍩','🧁','🍕','🌈','🔥','⚓','🚲','🎁','💎','🔑','🧩','🎲','🌻','🐝','🦄']) f order by random() limit n) x;
    secret := (select jsonb_agg(f order by random()) from (select unnest(faces || faces) f) y);
    state := jsonb_build_object('n', n * 2, 'turn', first, 'owners', '{}'::jsonb, 'open', '[]'::jsonb, 'last', null, 'seq', 0, 'until', krazy.at_ms(28));
  elsif k = 'places' then
    secret := (select jsonb_agg(l) from (select l from unnest(string_to_array('א,ב,ג,ד,ה,ח,ט,י,כ,ל,מ,נ,ס,ע,פ,צ,ק,ר,ש,ת', ',')) l order by random() limit 3) x);
    state := jsonb_build_object('round', 0, 'letter', secret ->> 0, 'phase', 'write', 'until', krazy.at_ms((array[123, 108, 93, 78, 63])[d.difficulty]), 'answers', '{}'::jsonb, 'done', '{}'::jsonb,
      'reject', '{}'::jsonb, 'ready', '{}'::jsonb, 'log', '[]'::jsonb, 'totals', jsonb_build_object(d.host, 0, d.guest, 0));
  else
    secret := '{}'::jsonb;
    state := jsonb_build_object('phase', 'write', 'until', krazy.at_ms(63), 'guessed', jsonb_build_object(d.host, '', d.guest, ''), 'ended', '{}'::jsonb, 'hints', '{}'::jsonb);
  end if;
end $$;

create function krazy.table_end(d krazy.duels, win uuid, quit uuid default null) returns void language plpgsql set search_path = '' as $$
begin
  update krazy.duel_players set finished_at = now(), solved = user_id = win, gave_up = user_id is not distinct from quit,
    score = case when user_id is not distinct from quit then 0 when win is null or user_id = win then 100 else 50 end where duel_id = d.id;
  update krazy.duels set status = 'done', winner = win, ended_at = now() where id = d.id;
end $$;

/** Letters of a hidden word that were found, and the misses. */
create function krazy.hang_word(word text, guessed text) returns text language sql immutable set search_path = '' as $$
  select string_agg(case when c !~ '[א-ת]' or position(translate(c, 'ךםןףץ', 'כמנפצ') in guessed) > 0 then c else '_' end, '' order by i) from regexp_split_to_table(word, '') with ordinality t(c, i)
$$;
create function krazy.hang_miss(word text, guessed text) returns int language sql immutable set search_path = '' as $$
  select count(*)::int from regexp_split_to_table(guessed, '') c where c <> '' and position(c in translate(word, 'ךםןףץ', 'כמנפצ')) = 0
$$;

/** ארץ עיר: what each answer is worth. Alone 15, different 10, the same 5; none for a wrong letter or one the other side struck out. */
create function krazy.places_points(s jsonb, me uuid, them uuid) returns jsonb language sql immutable set search_path = '' as $$
  with a as (
    select c, krazy.clean_word(s -> 'answers' -> me::text ->> c) as mine, krazy.clean_word(s -> 'answers' -> them::text ->> c) as theirs,
      coalesce(s -> 'reject' -> me::text ? c, false) as out_mine, coalesce(s -> 'reject' -> them::text ? c, false) as out_theirs
    from unnest(array['land', 'city', 'animal', 'plant', 'thing', 'name']) c
  ), b as (
    select c, mine, theirs, length(mine) > 1 and left(mine, 1) = s ->> 'letter' and not out_mine as ok, length(theirs) > 1 and left(theirs, 1) = s ->> 'letter' and not out_theirs as ok2 from a
  )
  select jsonb_object_agg(c, case when not ok then 0 when not ok2 then 15 when mine = theirs then 5 else 10 end) from b
$$;

/** Moves the board on when time is up, or when both are done with a part of it. */
create function krazy.table_tick(d krazy.duels, t krazy.tables) returns krazy.tables language plpgsql volatile set search_path = '' as $$
declare
  s jsonb := t.state;
  late boolean := krazy.at_ms(0) > (s ->> 'until')::bigint;
  a jsonb; b jsonb; x int; y int; u uuid; w text;
begin
  if t.kind = 'pairs' then
    if late then
      s := s || jsonb_build_object('turn', krazy.other(d, (s ->> 'turn')::uuid), 'open', '[]'::jsonb, 'seq', (s ->> 'seq')::int + 1, 'until', krazy.at_ms(25));
    end if;
  elsif t.kind = 'places' then
    if s ->> 'phase' = 'write' and (krazy.at_ms(-2) > (s ->> 'until')::bigint or (s -> 'done' ? d.host::text and s -> 'done' ? d.guest::text)) then
      s := s || jsonb_build_object('phase', 'check', 'until', krazy.at_ms(60));
    elsif s ->> 'phase' = 'check' and (late or (s -> 'ready' ? d.host::text and s -> 'ready' ? d.guest::text)) then
      a := krazy.places_points(s, d.host, d.guest);
      b := krazy.places_points(s, d.guest, d.host);
      x := (s -> 'totals' ->> d.host::text)::int + (select sum(value::int) from jsonb_each_text(a));
      y := (s -> 'totals' ->> d.guest::text)::int + (select sum(value::int) from jsonb_each_text(b));
      s := s || jsonb_build_object('totals', jsonb_build_object(d.host, x, d.guest, y), 'phase', 'between', 'until', krazy.at_ms(9),
        'log', (s -> 'log') || jsonb_build_object('letter', s ->> 'letter', 'answers', s -> 'answers', 'points', jsonb_build_object(d.host, a, d.guest, b)));
      if (s ->> 'round')::int >= 2 then
        s := s || '{"phase": "done"}';
        perform krazy.table_end(d, case when x > y then d.host when y > x then d.guest end);
      end if;
    elsif s ->> 'phase' = 'between' and late then
      x := (s ->> 'round')::int + 1;
      s := s || jsonb_build_object('round', x, 'letter', t.secret ->> x, 'phase', 'write', 'until', krazy.at_ms((array[120, 105, 90, 75, 60])[d.difficulty]), 'answers', '{}'::jsonb, 'done', '{}'::jsonb, 'reject', '{}'::jsonb, 'ready', '{}'::jsonb);
    end if;
  else
    if s ->> 'phase' = 'write' and (late or (t.secret ? d.host::text and t.secret ? d.guest::text)) then
      -- Whoever wrote nothing in time leaves it to luck.
      foreach u in array array[d.host, d.guest] loop
        if not t.secret ? u::text then
          select x2 into w from unnest(array['שוקולד', 'אבטיח', 'פינגווין', 'מטרייה', 'גיטרה', 'צפרדע', 'רמזור', 'קרוקודיל', 'מקלדת', 'אננס', 'ירושלים', 'טלסקופ']) x2 order by random() limit 1;
          t.secret := t.secret || jsonb_build_object(u, w);
        end if;
      end loop;
      s := s || jsonb_build_object('phase', 'guess', 'began', krazy.at_ms(0), 'until', krazy.at_ms(240));
    end if;
    if s ->> 'phase' = 'guess' and (krazy.at_ms(0) > (s ->> 'until')::bigint or (s -> 'ended' ? d.host::text and s -> 'ended' ? d.guest::text)) then
      -- Found it, then with fewer misses, then sooner.
      a := coalesce(s -> 'ended' -> d.host::text, '{"found": false}'); b := coalesce(s -> 'ended' -> d.guest::text, '{"found": false}');
      x := krazy.hang_miss(t.secret ->> d.guest::text, s -> 'guessed' ->> d.host::text); y := krazy.hang_miss(t.secret ->> d.host::text, s -> 'guessed' ->> d.guest::text);
      s := s || '{"phase": "done"}';
      perform krazy.table_end(d, case
        when (a ->> 'found')::boolean <> (b ->> 'found')::boolean then case when (a ->> 'found')::boolean then d.host else d.guest end
        when not (a ->> 'found')::boolean then null
        when x <> y then case when x < y then d.host else d.guest end
        when (a ->> 'at')::bigint <> (b ->> 'at')::bigint then case when (a ->> 'at')::bigint < (b ->> 'at')::bigint then d.host else d.guest end end);
    end if;
  end if;
  t.state := s;
  return t;
end $$;

/** The board as one player may see it. */
create function krazy.table_json(d krazy.duels, t krazy.tables, v uuid) returns jsonb language plpgsql stable set search_path = '' as $$
declare
  s jsonb := t.state;
  them uuid := krazy.other(d, v);
  open_now boolean;
begin
  if s is null then return jsonb_build_object('kind', t.kind); end if;
  if t.kind = 'pairs' then
    return s || jsonb_build_object('kind', t.kind, 'faces', coalesce((select jsonb_object_agg(i, t.secret -> i::int) from (select jsonb_object_keys(s -> 'owners') i union select jsonb_array_elements_text(s -> 'open')) x), '{}'::jsonb));
  elsif t.kind = 'places' then
    open_now := s ->> 'phase' <> 'write';
    return (s - 'answers') || jsonb_build_object('kind', t.kind, 'mine', coalesce(s -> 'answers' -> v::text, '{}'::jsonb), 'theirs', case when open_now then coalesce(s -> 'answers' -> them::text, '{}'::jsonb) end);
  end if;
  return (s - 'guessed' - 'hints') || jsonb_build_object('kind', t.kind, 'wrote', jsonb_build_object('me', t.secret ? v::text, 'them', t.secret ? them::text), 'given', t.secret ->> v::text)
    || case when s ->> 'phase' = 'write' then '{}'::jsonb else jsonb_build_object('hint', s -> 'hints' ->> them::text, 'guessed', s -> 'guessed' ->> v::text,
      'word', case when s ->> 'phase' = 'done' or s -> 'ended' ? v::text then t.secret ->> them::text else krazy.hang_word(t.secret ->> them::text, s -> 'guessed' ->> v::text) end,
      'misses', krazy.hang_miss(t.secret ->> them::text, s -> 'guessed' ->> v::text),
      'rival', jsonb_build_object('misses', krazy.hang_miss(t.secret ->> v::text, s -> 'guessed' ->> them::text), 'word', krazy.hang_word(t.secret ->> v::text, s -> 'guessed' ->> them::text))) end;
end $$;

create function public.kz_table_new(p_friend uuid, p_kind text, p_level int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v uuid := krazy.me();
  d krazy.duels;
begin
  if not krazy.are_friends(v, p_friend) then raise exception 'not_friends'; end if;
  if (select count(*) from krazy.duels where host = v and created_at > now() - interval '1 hour') >= 60 then raise exception 'slow_down'; end if;
  update krazy.duels set status = 'cancelled', ended_at = now() where host = v and status = 'invited';
  insert into krazy.duels (host, guest, game_id, difficulty, puzzle, mode, format, total) values (v, p_friend, 'table-' || p_kind, p_level, '{}', 'live', 'best', 1) returning * into d;
  insert into krazy.duel_players (duel_id, user_id, seen_at) values (d.id, v, now()), (d.id, p_friend, null);
  insert into krazy.tables (duel_id, kind) values (d.id, p_kind);
  return krazy.duel_json(d, v, false) || jsonb_build_object('now', now());
end $$;

/** Looks at the table, and makes a move when there is one. Both sides ask about once a second. */
create function public.kz_table(p_duel uuid, p_move jsonb default null) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  v uuid := krazy.me();
  d krazy.duels;
  t krazy.tables;
  s jsonb;
  them uuid;
  i int; j int; w text; txt text;
begin
  perform krazy.close_late(v);
  select * into d from krazy.duels where id = p_duel and v in (host, guest) for update;
  if d.id is null then raise exception 'no_such_duel'; end if;
  select * into t from krazy.tables where duel_id = p_duel for update;
  if t.duel_id is null then raise exception 'no_such_duel'; end if;
  them := krazy.other(d, v);
  if d.status in ('invited', 'playing') then update krazy.duel_players set seen_at = now() where duel_id = p_duel and user_id = v; end if;
  if d.status = 'invited' and d.accepted_at is not null and (select count(*) from krazy.duel_players x where x.duel_id = p_duel and x.seen_at > now() - interval '6 seconds') = 2 then
    update krazy.duels set status = 'playing', start_at = now() + interval '3 seconds' where id = p_duel returning * into d;
  end if;
  if d.status = 'playing' then
    if t.state is null then select x.state, x.secret into t.state, t.secret from krazy.table_deal(t.kind, d) x; end if;
    if p_move ->> 'quit' = 'true' then
      perform krazy.table_end(d, them, v);
    elsif d.start_at < now() - interval '20 seconds' and exists (select 1 from krazy.duel_players x where x.duel_id = p_duel and x.user_id = them and coalesce(x.seen_at, d.start_at) < now() - interval '45 seconds') then
      perform krazy.table_end(d, v, them);
    else
      t := krazy.table_tick(d, t);
      s := t.state;
      if p_move is not null and now() >= d.start_at then
        if t.kind = 'pairs' and (s ->> 'turn')::uuid = v and p_move ? 'flip' then
          i := (p_move ->> 'flip')::int;
          if i between 0 and (s ->> 'n')::int - 1 and not s -> 'owners' ? i::text and not s -> 'open' @> to_jsonb(i) then
            if jsonb_array_length(s -> 'open') = 0 then
              s := s || jsonb_build_object('open', jsonb_build_array(i), 'seq', (s ->> 'seq')::int + 1);
            else
              j := (s -> 'open' ->> 0)::int;
              s := s || jsonb_build_object('open', '[]'::jsonb, 'seq', (s ->> 'seq')::int + 1, 'until', krazy.at_ms(25),
                'last', jsonb_build_object('cells', jsonb_build_array(j, i), 'faces', jsonb_build_array(t.secret -> j, t.secret -> i), 'hit', t.secret -> i = t.secret -> j, 'by', v, 'seq', (s ->> 'seq')::int + 1));
              if t.secret -> i = t.secret -> j then
                s := jsonb_set(s, '{owners}', (s -> 'owners') || jsonb_build_object(i, v, j, v));
                if (select count(*) from jsonb_object_keys(s -> 'owners')) = (s ->> 'n')::int then
                  select count(*) filter (where value::uuid = d.host) - count(*) filter (where value::uuid = d.guest) into i from jsonb_each_text(s -> 'owners');
                  perform krazy.table_end(d, case when i > 0 then d.host when i < 0 then d.guest end);
                end if;
              else
                s := s || jsonb_build_object('turn', them);
              end if;
            end if;
          end if;
        elsif t.kind = 'places' then
          if s ->> 'phase' = 'write' and jsonb_typeof(p_move -> 'answers') = 'object' and not s -> 'done' ? v::text then
            s := jsonb_set(s, array['answers', v::text], (select coalesce(jsonb_object_agg(key, left(value, 30)), '{}'::jsonb) from jsonb_each_text(p_move -> 'answers') where key in ('land', 'city', 'animal', 'plant', 'thing', 'name')));
            if p_move ->> 'stop' = 'true' then
              s := jsonb_set(s, array['done', v::text], 'true');
              s := jsonb_set(s, '{until}', to_jsonb(least((s ->> 'until')::bigint, krazy.at_ms(10))));
            end if;
          elsif s ->> 'phase' = 'check' and not s -> 'ready' ? v::text and jsonb_typeof(p_move -> 'reject') = 'array' then
            s := jsonb_set(s, array['reject', them::text], (select coalesce(jsonb_agg(r), '[]'::jsonb) from jsonb_array_elements_text(p_move -> 'reject') r where r in ('land', 'city', 'animal', 'plant', 'thing', 'name')));
            if p_move ->> 'ready' = 'true' then s := jsonb_set(s, array['ready', v::text], 'true'); end if;
          end if;
        elsif t.kind = 'hangman' then
          if s ->> 'phase' = 'write' and p_move ? 'word' and not t.secret ? v::text then
            w := btrim(regexp_replace(p_move ->> 'word', '\s+', ' ', 'g'));
            if w !~ '^[א-ת][א-ת ׳־-]*$' or length(krazy.clean_word(w)) < 2 or length(w) > 18 then raise exception 'bad_word'; end if;
            t.secret := t.secret || jsonb_build_object(v, w);
            s := jsonb_set(s, array['hints', v::text], to_jsonb(left(btrim(coalesce(p_move ->> 'hint', '')), 30)));
          elsif s ->> 'phase' = 'guess' and p_move ? 'letter' and not s -> 'ended' ? v::text then
            w := translate(p_move ->> 'letter', 'ךםןףץ', 'כמנפצ');
            txt := s -> 'guessed' ->> v::text;
            if w ~ '^[א-ת]$' and position(w in txt) = 0 then
              txt := txt || w;
              s := jsonb_set(s, array['guessed', v::text], to_jsonb(txt));
              if position('_' in krazy.hang_word(t.secret ->> them::text, txt)) = 0 then s := jsonb_set(s, array['ended', v::text], jsonb_build_object('found', true, 'at', krazy.at_ms(0)));
              elsif krazy.hang_miss(t.secret ->> them::text, txt) >= 8 then s := jsonb_set(s, array['ended', v::text], jsonb_build_object('found', false, 'at', krazy.at_ms(0))); end if;
            end if;
          end if;
        end if;
        t.state := s;
        select * into d from krazy.duels where id = p_duel;
        if d.status = 'playing' then t := krazy.table_tick(d, t); end if;
      end if;
    end if;
    update krazy.tables set state = t.state, secret = t.secret where duel_id = p_duel;
    select * into d from krazy.duels where id = p_duel;
  end if;
  return krazy.duel_json(d, v, false) || jsonb_build_object('now', clock_timestamp(), 'table', krazy.table_json(d, t, v));
end $$;

revoke all on all functions in schema krazy from public, anon, authenticated;
revoke all on function public.kz_table_new(uuid, text, int), public.kz_table(uuid, jsonb) from public, anon;
grant execute on function public.kz_table_new(uuid, text, int), public.kz_table(uuid, jsonb) to authenticated;
