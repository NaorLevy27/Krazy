-- A way back in for someone who forgot a password. There is no email here, so it is a code the
-- player keeps: sixty random bits, shown once. Only its hash is stored, and it works one time.
create table krazy.recovery (
  user_id uuid primary key references krazy.profiles (id) on delete cascade,
  hash bytea not null,
  made_at timestamptz not null default now(),
  tries int not null default 0,
  tried_at timestamptz
);
alter table krazy.recovery enable row level security;
revoke all on krazy.recovery from public, anon, authenticated;

create function krazy.recovery_hash(u uuid, code text) returns bytea language sql immutable set search_path = '' as $$
  select sha256(convert_to(u::text || ':' || regexp_replace(upper(code), '[^0-9A-Z]', '', 'g'), 'UTF8'))
$$;

/** Makes a new code, and the one before it stops working. Only right after the password was typed: a phone left open is not enough. */
create function public.kz_recovery_make() returns text language plpgsql volatile security definer set search_path = '' as $$
declare
  v uuid := krazy.me();
  abc constant text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  raw bytea;
  code text := '';
  typed bigint;
begin
  select max((x ->> 'timestamp')::bigint) into typed
    from jsonb_array_elements(coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb -> 'amr', '[]'::jsonb)) x where x ->> 'method' = 'password';
  if typed is null or typed < extract(epoch from now()) - 600 then raise exception 'password_first'; end if;
  -- The random bytes of two uuids, without the ones that say their version.
  raw := decode(replace(gen_random_uuid()::text, '-', ''), 'hex') || decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
  foreach typed in array array[0, 1, 2, 3, 4, 5, 16, 17, 18, 19, 20, 21]::bigint[] loop
    code := code || substr(abc, get_byte(raw, typed::int) % 32 + 1, 1);
  end loop;
  insert into krazy.recovery (user_id, hash) values (v, krazy.recovery_hash(v, code))
    on conflict (user_id) do update set hash = excluded.hash, made_at = now(), tries = 0, tried_at = null;
  return substr(code, 1, 4) || '-' || substr(code, 5, 4) || '-' || substr(code, 9, 4);
end $$;

create function public.kz_recovery_has() returns boolean language plpgsql stable security definer set search_path = '' as $$
begin
  return exists (select 1 from krazy.recovery where user_id = krazy.me());
end $$;

/** For the server function alone: whose code this is. Ten wrong tries an hour for a name, and it says the same for a name that isn't there. */
create function public.kz_recovery_check(p_username text, p_code text) returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare r krazy.recovery;
begin
  select x.* into r from krazy.recovery x join krazy.profiles p on p.id = x.user_id where p.username_key = krazy.name_key(p_username) for update of x;
  if r.user_id is null then return null; end if;
  if r.tried_at < now() - interval '1 hour' then r.tries := 0; end if;
  if r.tries >= 10 then raise exception 'slow_down'; end if;
  if r.hash = krazy.recovery_hash(r.user_id, p_code) then return r.user_id; end if;
  update krazy.recovery set tries = r.tries + 1, tried_at = now() where user_id = r.user_id;
  return null;
end $$;

/** The new password is in: the code is spent, and every phone signs in again. */
create function public.kz_recovery_done(p_user uuid) returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  delete from krazy.recovery where user_id = p_user;
  delete from auth.sessions where user_id = p_user;
end $$;

revoke all on function krazy.recovery_hash(uuid, text), public.kz_recovery_make(), public.kz_recovery_has(), public.kz_recovery_check(text, text), public.kz_recovery_done(uuid) from public, anon, authenticated;
grant execute on function public.kz_recovery_make(), public.kz_recovery_has() to authenticated;
grant execute on function public.kz_recovery_check(text, text), public.kz_recovery_done(uuid) to service_role;
