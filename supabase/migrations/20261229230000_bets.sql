/*
 * A friendly bet of arcade coins on one match. Coins are only ever won in the games. The host adds
 * it to an invitation, and it counts only if the guest says yes to the bet itself, apart from the
 * match. Each phone then writes its own side of it.
 */
create table krazy.bets (
  duel_id uuid primary key references krazy.duels (id) on delete cascade,
  amount int not null check (amount in (200, 500, 1000)),
  taken_at timestamptz
);
alter table krazy.bets enable row level security;
revoke all on krazy.bets from public, anon, authenticated;

create function public.kz_bet(p_duel uuid, p_amount int) returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if p_amount is null or p_amount not in (200, 500, 1000) then raise exception 'bad_bet'; end if;
  perform 1 from krazy.duels d where d.id = p_duel and d.host = krazy.me() and d.status = 'invited' for update;
  if not found then raise exception 'no_duel'; end if;
  insert into krazy.bets (duel_id, amount) values (p_duel, p_amount) on conflict (duel_id) do nothing;
end $$;

create function public.kz_bet_take(p_duel uuid) returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  perform 1 from krazy.duels d where d.id = p_duel and d.guest = krazy.me() and d.status = 'invited' for update;
  if not found then raise exception 'no_duel'; end if;
  update krazy.bets set taken_at = coalesce(taken_at, now()) where duel_id = p_duel;
end $$;

/** My bets of the last weeks: on which match, how much, and whether both said yes. */
create function public.kz_bets() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v uuid := krazy.me();
begin
  return (select coalesce(jsonb_agg(jsonb_build_object('duel', b.duel_id, 'amount', b.amount, 'taken', b.taken_at is not null)), '[]'::jsonb)
    from (select x.* from krazy.bets x join krazy.duels d on d.id = x.duel_id where (d.host = v or d.guest = v) and d.created_at > now() - interval '30 days' order by d.created_at desc limit 60) b);
end $$;

revoke all on function public.kz_bet(uuid, int), public.kz_bet_take(uuid), public.kz_bets() from public, anon;
grant execute on function public.kz_bet(uuid, int), public.kz_bet_take(uuid), public.kz_bets() to authenticated;
