// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readdirSync, readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';

const DIR = new URL('../../../supabase/migrations/', import.meta.url);
const [A, B, C] = ['a', 'b', 'c'].map((x) => `00000000-0000-4000-8000-00000000000${x}`) as [string, string, string];
let db: PGlite;
const as = <T,>(u: string, sql: string, args: unknown[] = []) =>
  db.transaction(async (tx) => {
    await tx.query("select set_config('request.uid', $1, true)", [u]);
    await tx.exec('set local role authenticated');
    return (await tx.query<{ r: T }>(sql, args)).rows[0]!.r;
  });
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth; create table auth.users(id uuid primary key); create table auth.sessions(id int, user_id uuid);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
    grant usage on schema auth to public; grant execute on function auth.uid() to public;`);
  for (const f of readdirSync(DIR).sort()) await db.exec(readFileSync(new URL(f, DIR), 'utf8'));
  for (const [u, n] of [[A, 'aaa'], [B, 'bbb'], [C, 'ccc']]) {
    await db.query('insert into auth.users values ($1)', [u]);
    await db.query('select public.kz_new_profile($1, $2)', [u, n]);
  }
  await db.query(`insert into krazy.friendships (a, b, asked_by, accepted_at) values ($1, $2, $1, now())`, [A, B]).catch(async () => {
    await as(A, "select public.kz_friend_ask('bbb') r");
    await as(B, 'select public.kz_friend_set($1, true) r', [A]);
  });
}, 60_000);

describe('a visit', () => {
  it('a friend sees the arcade as its owner last wrote it, and nobody else does', async () => {
    const card = JSON.stringify({ v: 1, name: 'aaa' });
    await as(A, 'select public.kz_push($1) r', [JSON.stringify([{ kind: 'local', key: 'krazy.room.card', value: card, at: 5 }])]);
    expect(await as(B, 'select public.kz_room($1) r', [A])).toBe(card);
    expect(await as(A, 'select public.kz_room($1) r', [B])).toBeNull();
    await expect(as(C, 'select public.kz_room($1) r', [A])).rejects.toThrow('not_friends');
  });
  it('a week is kept when the next one begins, for friends alone', async () => {
    await db.query("update krazy.profiles set week_key = '2026-12-21', week_heat = 400 where id = $1", [A]);
    await db.query("update krazy.profiles set week_key = '2026-12-28', week_heat = 30 where id = $1", [A]);
    await db.query("update krazy.profiles set week_key = '2026-12-21', week_heat = 700 where id = $1", [B]);
    await db.query("update krazy.profiles set week_key = '2026-12-21', week_heat = 900 where id = $1", [C]);
    await db.exec("alter table krazy.weeks disable row level security");
    const rows = await as<{ id: string; week: string; heat: number }[]>(A, 'select public.kz_weeks() r');
    expect(rows).toEqual([{ id: A, week: '2026-12-21', heat: 400 }, { id: B, week: '2026-12-21', heat: 700 }, { id: A, week: '2026-12-28', heat: 30 }]);
    expect((await as<{ id: string }[]>(C, 'select public.kz_weeks() r')).every((r) => r.id === C)).toBe(true);
  });
  it('there is no way left to bet', async () => {
    expect((await db.query("select 1 from pg_proc where proname like 'kz_bet%'")).rows).toEqual([]);
  });
});
