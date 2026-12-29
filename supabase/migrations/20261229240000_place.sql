-- Where a player stands among everyone, by heat: two numbers, and nothing about anyone else.
create function public.kz_place() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v uuid := krazy.me(); mine int;
begin
  select p.heat into mine from krazy.profiles p where p.id = v;
  return jsonb_build_object(
    'place', (select count(*) + 1 from krazy.profiles p where p.heat > coalesce(mine, 0)),
    'of', (select count(*) from krazy.profiles p where p.heat > 0 or p.id = v));
end $$;
revoke all on function public.kz_place() from public, anon;
grant execute on function public.kz_place() to authenticated;
