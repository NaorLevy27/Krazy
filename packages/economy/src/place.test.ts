// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const DIR = new URL('../../../supabase/migrations/', import.meta.url);
const id = (c: string) => `00000000-0000-4000-8000-00000000000${c}`;
it('tells a place among everyone, and only that; not to a stranger', async () => {
  const db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth; create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
    grant usage on schema auth to public; grant execute on function auth.uid() to public;`);
  for (const f of readdirSync(DIR).sort()) await db.exec(readFileSync(new URL(f, DIR), 'utf8'));
  for (const [c, heat] of [['a', 500], ['b', 900], ['c', 0]] as const) {
    await db.query('insert into auth.users values ($1)', [id(c)]);
    await db.query('select public.kz_new_profile($1, $2)', [id(c), `user${c}`]);
    await db.query('update krazy.profiles set heat = $2 where id = $1', [id(c), heat]);
  }
  const as = (u: string, role: string) =>
    db.transaction(async (tx) => {
      await tx.query("select set_config('request.uid', $1, true)", [u]);
      await tx.exec(`set local role ${role}`);
      return (await tx.query<{ r: unknown }>('select public.kz_place() r')).rows[0]!.r;
    });
  expect(await as(id('a'), 'authenticated')).toEqual({ place: 2, of: 2 });
  expect(await as(id('b'), 'authenticated')).toEqual({ place: 1, of: 2 });
  expect(await as(id('c'), 'authenticated')).toEqual({ place: 3, of: 3 });
  await expect(as('', 'anon')).rejects.toThrow();
}, 60_000);
