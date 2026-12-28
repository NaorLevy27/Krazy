-- The day's games, every morning at ten by Israel's clock, on phones that take notifications.
alter table krazy.push_subs add column daily boolean not null default true;
alter table krazy.push_keys add column secret text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), add column daily_on date;

/** The morning notification on this phone: on or off. */
create function public.kz_push_daily(p_endpoint text, p_on boolean) returns void language sql security definer set search_path = '' as $$
  update krazy.push_subs set daily = p_on where endpoint = p_endpoint and user_id = krazy.me()
$$;

/** For the 'push' function only: the phones for this morning, once a day and only within the hour of ten. */
create function public.kz_push_daily_job(p_secret text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  local_now timestamp := now() at time zone 'Asia/Jerusalem';
begin
  update krazy.push_keys set daily_on = local_now::date
    where secret = p_secret and extract(hour from local_now) = 10 and daily_on is distinct from local_now::date;
  if not found then return null; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'keys', jsonb_build_object('p256dh', s.p256dh, 'auth', s.auth))) from krazy.push_subs s where s.daily), '[]'::jsonb);
end $$;

revoke all on function public.kz_push_daily(text, boolean), public.kz_push_daily_job(text) from public, anon, authenticated;
grant execute on function public.kz_push_daily(text, boolean) to authenticated;
grant execute on function public.kz_push_daily_job(text) to service_role;

-- Ten in Israel is 07:00 or 08:00 UTC, by the season: both are tried, and the job above takes the right one.
do $outer$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') and exists (select 1 from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_cron;
    create extension if not exists pg_net;
    perform cron.schedule('krazy-daily', '0 7,8 * * *', $job$
      select net.http_post(
        url := 'https://vlgufhbavvqshhejtadc.supabase.co/functions/v1/push',
        headers := '{"Content-Type": "application/json"}'::jsonb,
        body := jsonb_build_object('kind', 'daily', 'secret', k.secret),
        timeout_milliseconds := 20000)
      from krazy.push_keys k
    $job$);
  end if;
end $outer$;
