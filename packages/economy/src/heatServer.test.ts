// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readdirSync, readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';

/* The server's own adding up, on the real migrations. */
const DIR = new URL('../../../supabase/migrations/', import.meta.url);
const A = '00000000-0000-4000-8000-00000000000a', B = '00000000-0000-4000-8000-00000000000b';
let db: PGlite;
const push = (u: string, items: unknown[], stats: unknown = null) =>
  db.transaction(async (tx) => {
    await tx.query("select set_config('request.uid', $1, true)", [u]);
    await tx.exec('set local role authenticated');
    await tx.query('select public.kz_push($1, $2)', [JSON.stringify(items), stats === null ? null : JSON.stringify(stats)]);
  });
const now = Date.now();
const result = (key: string, difficulty: number, solved = true) => ({ kind: 'result', key, at: now, value: { seed: key, gameId: 'zip', difficulty, stars: 3, result: { solved } } });
const heat = (key: string, points: number, at = now, made = now) => ({ kind: 'heat', key, at: made, value: { id: key, points, at, made } });
const read = async (u: string) => (await db.query<{ heat: number; week_heat: number }>('select heat, week_heat from krazy.profiles where id = $1', [u])).rows[0]!;
const week = { weekKey: 'w', weekStart: now - 3 * 86_400_000 };

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth; create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
    grant usage on schema auth to public; grant execute on function auth.uid() to public;`);
  for (const f of readdirSync(DIR).sort()) await db.exec(readFileSync(new URL(f, DIR), 'utf8'));
  for (const [u, n] of [[A, 'aaa'], [B, 'bbb']]) {
    await db.query('insert into auth.users values ($1)', [u]);
    await db.query('select public.kz_new_profile($1, $2)', [u, n]);
  }
}, 60_000);

describe('heat on the server', () => {
  it('adds up events that have a solved game behind them, each up to what it can pay', async () => {
    await push(A, [result('free:zip:1', 3), result('free:zip:2', 5), result('free:zip:3', 5, false), heat('free:zip:1', 30), heat('free:zip:2', 9999), heat('free:zip:3', 50), heat('free:zip:none', 60)], week);
    expect(await read(A)).toEqual({ heat: 138, week_heat: 138 });
  });
  it('keeps the week apart, and never goes down', async () => {
    await push(A, [result('free:zip:4', 1), heat('free:zip:4', 10, now - 20 * 86_400_000)], week);
    expect(await read(A)).toEqual({ heat: 148, week_heat: 138 });
    await push(A, [heat('free:zip:1', 1, now, now + 1)], week);
    expect((await read(A)).heat).toBe(148);
  });
  it('a match counts only when it was theirs, and by how it ended', async () => {
    const d = (await db.query<{ id: string }>(`insert into krazy.duels (host, guest, game_id, difficulty, puzzle, status, winner) values ($1, $2, 'mix', 2, '{}', 'done', $1) returning id`, [A, B])).rows[0]!.id;
    const before = (await read(A)).heat;
    await push(A, [heat(`duel:${d}`, 500), heat('duel:00000000-0000-4000-8000-0000000000ff', 80)], week);
    await push(B, [heat(`duel:${d}`, 500)], week);
    expect((await read(A)).heat).toBe(before - 29 + 80);
    expect((await read(B)).heat).toBe(5);
  });
  it('one day of puzzles has an end', async () => {
    const many = Array.from({ length: 40 }, (_, i) => `stage:zip:${200 + i}`);
    await push(B, [...many.map((k) => result(k, 5)), ...many.map((k) => heat(k, 108))], week);
    expect((await read(B)).heat).toBeLessThanOrEqual(5 + 1400);
  });
  it('a phone from before heat changes nothing in it', async () => {
    const was = await read(B);
    await push(B, [], { stars: 5, weekKey: 'w' });
    expect(await read(B)).toEqual(was);
  });
});
