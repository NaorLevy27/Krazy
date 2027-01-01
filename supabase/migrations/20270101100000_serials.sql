-- A number on rare things: the first to get one is number 1. Given once to a player for a thing, and never to another.

create table krazy.serial_counts (item text primary key, last integer not null);
create table krazy.serials (
  user_id uuid not null references krazy.profiles (id) on delete cascade,
  item text not null,
  n integer not null,
  at timestamptz not null default now(),
  primary key (user_id, item)
);
alter table krazy.serial_counts enable row level security;
alter table krazy.serials enable row level security;
revoke all on krazy.serial_counts, krazy.serials from public, anon, authenticated;

/** The numbers of these things for the one who asks; a thing without one gets the next. */
create function public.kz_serials(p_items text[]) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v uuid := krazy.me(); i text; k integer;
begin
  if coalesce(cardinality(p_items), 0) > 200 then raise exception 'too_many'; end if;
  -- One at a time for a player, and always in the same order.
  perform pg_advisory_xact_lock(hashtext('krazy.serials.' || v));
  for i in select distinct x from unnest(p_items) x where x ~ '^(gold|set|secret|league|season):[a-z0-9:-]{1,40}$' order by x loop
    continue when exists (select 1 from krazy.serials where user_id = v and item = i);
    continue when (select count(*) from krazy.serials where user_id = v) >= 600;
    insert into krazy.serial_counts as c (item, last) values (i, 1) on conflict (item) do update set last = c.last + 1 returning last into k;
    insert into krazy.serials (user_id, item, n) values (v, i, k);
  end loop;
  return coalesce((select jsonb_object_agg(item, n) from krazy.serials where user_id = v and item = any (p_items)), '{}'::jsonb);
end $$;
revoke all on function public.kz_serials(text[]) from public, anon;
grant execute on function public.kz_serials(text[]) to authenticated;
