/** The seventh of each family is an ordinary epic one now, and may be given like the rest. The legendary one still may not. */
alter table krazy.gifts drop constraint if exists gifts_krazyk_check;
alter table krazy.gifts add constraint gifts_krazyk_check check (krazyk ~ '^[a-z0-9]{2,12}:[0-6]$');

create or replace function public.kz_gift(p_friend uuid, p_krazyk text) returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare v uuid := krazy.me(); have int; fresh int; g uuid;
begin
  if not krazy.are_friends(v, p_friend) then raise exception 'not_friends'; end if;
  if coalesce(p_krazyk, '') !~ '^[a-z0-9]{2,12}:[0-6]$' then raise exception 'bad_krazyk'; end if;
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
