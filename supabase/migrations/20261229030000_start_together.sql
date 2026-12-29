-- The first round begins only with both players on the screen. Being there is asking about the
-- match, about once a second; whoever is quiet for three seconds as the count ends is waited for,
-- and after a minute without them the match is called off.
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
  elsif d.status = 'playing' and d.mode = 'live' and now() < d.start_at and now() > d.start_at - interval '3 seconds'
     and exists (select 1 from krazy.duel_players x where x.duel_id = p_duel and x.user_id <> v and coalesce(x.seen_at, '-infinity') < now() - interval '3 seconds') then
    if now() > d.accepted_at + interval '80 seconds' then
      update krazy.duels set status = 'cancelled', ended_at = now() where id = p_duel returning * into d;
    else
      update krazy.duels set start_at = now() + interval '4 seconds' where id = p_duel returning * into d;
    end if;
  end if;
  return krazy.duel_json(d, v, p_puzzle) || jsonb_build_object('now', now());
end $$;
