-- An invitation to someone who has Krazy open shows there, and their phone stays quiet. The same
-- for "they said yes, and wait in the room". An open app looks every eight seconds, so 'open' is:
-- seen in the last fifteen. Nothing is written down then, so it can be asked again, and the phone
-- rings once the app is put away.
create or replace function public.kz_push_job(p_from uuid, p_kind text, p_id uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  d krazy.duels;
  target uuid;
begin
  if p_kind = 'invite' then
    update krazy.duels x set rung_at = now() where x.id = p_id and x.host = p_from and x.status = 'invited' and x.accepted_at is null and x.rung_at is null
      and not exists (select 1 from krazy.duel_players y where y.duel_id = x.again_of and y.user_id = x.guest and krazy.here(y))
      and not exists (select 1 from krazy.profiles p where p.id = x.guest and p.seen_at > now() - interval '15 seconds') returning * into d;
    target := d.guest;
  elsif p_kind = 'ready' then
    update krazy.duels x set called_at = now() where x.id = p_id and x.guest = p_from and x.status = 'invited' and x.accepted_at is not null and x.called_at is null
      and not exists (select 1 from krazy.duel_players y where y.duel_id in (x.id, x.again_of) and y.user_id = x.host and y.seen_at > now() - interval '6 seconds')
      and not exists (select 1 from krazy.profiles p where p.id = x.host and p.seen_at > now() - interval '15 seconds') returning * into d;
    target := d.host;
  elsif p_kind = 'friend' then
    update krazy.friendships set rung_at = now() where a = least(p_from, p_id) and b = greatest(p_from, p_id) and asked_by = p_from and not accepted and rung_at is null
      returning p_id into target;
  end if;
  if target is null then return null; end if;
  return jsonb_build_object('from', (select username from krazy.profiles where id = p_from), 'total', d.total,
    'subs', coalesce((select jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'keys', jsonb_build_object('p256dh', s.p256dh, 'auth', s.auth))) from krazy.push_subs s where s.user_id = target), '[]'::jsonb));
end $$;
