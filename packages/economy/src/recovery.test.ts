// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readdirSync, readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';

const DIR = new URL('../../../supabase/migrations/', import.meta.url);
const A = '00000000-0000-4000-8000-00000000000a', B = '00000000-0000-4000-8000-00000000000b';
let db: PGlite;
const ask = <T,>(role: string, u: string, sql: string, args: unknown[] = [], typedAgo = 5) =>
  db.transaction(async (tx) => {
    await tx.query("select set_config('request.uid', $1, true), set_config('request.jwt.claims', $2, true)", [u, JSON.stringify({ amr: [{ method: 'password', timestamp: Math.floor(Date.now() / 1000) - typedAgo }] })]);
    await tx.exec(`set local role ${role}`);
    return (await tx.query<{ r: T }>(sql, args)).rows[0]!.r;
  });
const make = (u: string, ago = 5) => ask<string>('authenticated', u, 'select public.kz_recovery_make() r', [], ago);
const check = (name: string, code: string) => ask<string | null>('service_role', '', 'select public.kz_recovery_check($1, $2) r', [name, code]);
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth; create table auth.users(id uuid primary key); create table auth.sessions(id int, user_id uuid);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
    grant usage on schema auth to public; grant execute on function auth.uid() to public;`);
  for (const f of readdirSync(DIR).sort()) await db.exec(readFileSync(new URL(f, DIR), 'utf8'));
  for (const [u, n] of [[A, 'נאור'], [B, 'bbb']]) {
    await db.query('insert into auth.users values ($1)', [u]);
    await db.query('select public.kz_new_profile($1, $2)', [u, n]);
  }
}, 60_000);

describe('a way back in', () => {
  it('a code opens its own account, however it is typed, and a newer one replaces it', async () => {
    const old = await make(A), code = await make(A);
    expect(code).toMatch(/^[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/);
    expect(await check('נאור', code)).toBe(A);
    expect(await check(' נאור ', code.toLowerCase().replaceAll('-', ' '))).toBe(A);
    expect(await check('נאור', old)).toBeNull();
    expect(await check('bbb', code)).toBeNull();
    expect(await check('nobody', code)).toBeNull();
  });
  it('is not kept as it is, and is made only right after the password was typed', async () => {
    const code = await make(B), kept = await db.query<{ t: string }>("select encode(hash, 'escape') t from krazy.recovery");
    expect(kept.rows.some((r) => r.t.includes(code.slice(0, 4)))).toBe(false);
    await expect(make(B, 3_600)).rejects.toThrow('password_first');
  });
  it('is spent by using it, and signs every phone out', async () => {
    const code = await make(B);
    await db.query('insert into auth.sessions values (1, $1), (2, $2)', [A, B]);
    await ask('service_role', '', 'select public.kz_recovery_done($1) r', [B]);
    expect(await check('bbb', code)).toBeNull();
    expect((await db.query<{ user_id: string }>('select user_id from auth.sessions')).rows).toEqual([{ user_id: A }]);
    expect(await ask('authenticated', B, 'select public.kz_recovery_has() r')).toBe(false);
  });
  it('stops after ten wrong tries, also for the right one', async () => {
    const code = await make(A);
    for (let i = 0; i < 10; i++) expect(await check('נאור', 'AAAA-AAAA-AAAA')).toBeNull();
    await expect(check('נאור', code)).rejects.toThrow('slow_down');
    await db.query("update krazy.recovery set tried_at = now() - interval '61 minutes' where user_id = $1", [A]);
    expect(await check('נאור', code)).toBe(A);
  });
  it('players can’t reach what belongs to the server', async () => {
    await expect(ask('authenticated', A, "select public.kz_recovery_check('bbb', 'x') r")).rejects.toThrow('permission denied');
    await expect(ask('authenticated', A, 'select public.kz_recovery_done($1) r', [B])).rejects.toThrow('permission denied');
    await expect(ask('anon', '', 'select public.kz_recovery_make() r')).rejects.toThrow('permission denied');
  });
});
