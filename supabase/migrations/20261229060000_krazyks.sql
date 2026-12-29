-- Krazyks between friends: seeing each other's shelf, and giving a double away. A shelf is read
-- from the player's own save, so there is nothing more to keep in step; a gift is one row that
-- both phones write into their own save once.
create table krazy.gifts (
  id uuid primary key default gen_random_uuid(),
  giver uuid not null references krazy.profiles (id) on delete cascade,
  taker uuid not null references krazy.profiles (id) on delete cascade,
  krazyk text not null check (krazyk ~ '^[a-z0-9]{2,12}:[0-5]$'),
  at timestamptz not null default now()
);
create index gifts_by_giver on krazy.gifts (giver, at);
create index gifts_by_taker on krazy.gifts (taker, at);
alter table krazy.gifts enable row level security;

/** The records that say who is on a shelf. Never coins, tries or tickets. */
create function krazy.shelf(p uuid) returns table (item text, at bigint) language sql stable set search_path = '' as $$
  select s.value ->> 'itemId', floor((s.value ->> 'at')::numeric)::bigint
  from krazy.saves s
  where s.user_id = p and s.kind = 'purchase' and jsonb_typeof(s.value) = 'object' and jsonb_typeof(s.value -> 'at') = 'number'
    and s.value ->> 'itemId' ~ '^(krazyk|brew|prize|melt|gave|got|shine):'
$$;

create function public.kz_shelf(p_friend uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v uuid := krazy.me();
begin
  if not krazy.are_friends(v, p_friend) then raise exception 'not_friends'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('itemId', item, 'at', at)), '[]'::jsonb) from krazy.shelf(p_friend));
end $$;

/** Gives one double. The giver keeps at least one, counting gifts their save has not heard of yet. */
create function public.kz_gift(p_friend uuid, p_krazyk text) returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare v uuid := krazy.me(); have int; fresh int; g uuid;
begin
  if not krazy.are_friends(v, p_friend) then raise exception 'not_friends'; end if;
  if coalesce(p_krazyk, '') !~ '^[a-z0-9]{2,12}:[0-5]$' then raise exception 'bad_krazyk'; end if;
  perform 1 from krazy.profiles where id = v for update;
  if (select count(*) from krazy.gifts where giver = v and at > now() - interval '1 day') >= 10 then raise exception 'too_many_gifts'; end if;
  select coalesce(sum(case when split_part(item, ':', 1) in ('melt', 'gave') then -1 else 1 end), 0) into have
    from (select distinct on (case when item ~ '^(gave|got):' then item else item || at::text || random()::text end) item from krazy.shelf(v)) s
    where split_part(item, ':', 1) <> 'shine' and split_part(item, ':', 2) || ':' || split_part(item, ':', 3) = p_krazyk;
  select count(*) into fresh from krazy.gifts x
    where x.giver = v and x.krazyk = p_krazyk and not exists (select 1 from krazy.shelf(v) s where s.item = 'gave:' || p_krazyk || ':' || x.id);
  if have - fresh < 2 then raise exception 'no_double'; end if;
  insert into krazy.gifts (giver, taker, krazyk) values (v, p_friend, p_krazyk) returning id into g;
  return g;
end $$;

/** The last weeks' gifts, given and got. */
create function public.kz_gifts() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v uuid := krazy.me();
begin
  return (select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'krazyk', g.krazyk, 'from', g.giver, 'name', p.username, 'mine', g.giver = v) order by g.at), '[]'::jsonb)
    from (select * from krazy.gifts where (giver = v or taker = v) and at > now() - interval '60 days' order by at desc limit 200) g
    join krazy.profiles p on p.id = g.giver);
end $$;

revoke all on all functions in schema krazy from public, anon, authenticated;
revoke all on function public.kz_shelf(uuid), public.kz_gift(uuid, text), public.kz_gifts() from public, anon;
grant execute on function public.kz_shelf(uuid), public.kz_gift(uuid, text), public.kz_gifts() to authenticated;
