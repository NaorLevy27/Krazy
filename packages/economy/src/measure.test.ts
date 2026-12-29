// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readdirSync, readFileSync } from 'node:fs';
import { beforeAll, expect, it } from 'vitest';

/* What the game measures about itself, on the real migrations. */
const DIR = new URL('../../../supabase/migrations/', import.meta.url);
const A = '00000000-0000-4000-8000-00000000000a', B = '00000000-0000-4000-8000-00000000000b';
const phone = (n: number) => `10000000-0000-4000-8000-00000000000${n}`;
let db: PGlite;
const as = <T,>(role: 'anon' | 'authenticated', uid: string, sql: string, args: unknown[] = []) =>
  db.transaction(async (tx) => {
    await tx.query("select set_config('request.uid', $1, true)", [uid]);
    await tx.exec(`set local role ${role}`);
    return (await tx.query<T>(sql, args)).rows;
  });
const step = (n: number, name: string, veteran = false) => as('anon', '', 'select public.kz_step($1, $2, $3)', [phone(n), name, veteran]);
const report = async () => (await db.query<Record<string, unknown>>('select opened::int, played::int, joined::int, back_next_day::int d2, back_after_a_week::int d7 from krazy.funnel_report')).rows[0];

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

it('counts a newcomer’s way in, once for each step, and leaves out who was here before', async () => {
  await step(1, 'open'), await step(1, 'open'), await step(1, 'play'), await step(1, 'join');
  await step(2, 'open');
  await step(3, 'open', true);
  expect(await report()).toEqual({ opened: 2, played: 1, joined: 1, d2: 0, d7: 0 });
});

it('knows who came back the next day, and after a week', async () => {
  // Both came at the same time, so they stay in one week's row.
  await db.exec("update krazy.funnel set opened_at = opened_at - interval '1 day'");
  await step(1, 'open');
  expect(await report()).toMatchObject({ d2: 1, d7: 0 });
  await db.exec("update krazy.funnel set opened_at = opened_at - interval '6 days'");
  await step(1, 'open');
  expect(await report()).toMatchObject({ opened: 2, d2: 1, d7: 1 });
});

it('refuses an unknown step', async () => {
  await expect(step(4, 'hack')).rejects.toThrow('bad_step');
});

it('adds up clues over players, and drops rows that make no sense', async () => {
  const row = { answer: 'שלומ', clue: 'ברכה', tier: 1, solved: true, hints: 1, mistakes: 0, seconds: 20 };
  await as('authenticated', A, 'select public.kz_clues($1)', [JSON.stringify([row, { ...row, answer: 'DROP' }, { ...row, tier: 9 }])]);
  await as('authenticated', B, 'select public.kz_clues($1)', [JSON.stringify([{ ...row, hints: 0, seconds: 99999 }])]);
  const rows = (await db.query('select * from krazy.clue_stats')).rows;
  expect(rows).toEqual([{ answer: 'שלומ', clue: 'ברכה', tier: 1, seen: 2, solved: 2, hints: 1, mistakes: 0, seconds: 620 }]);
});

it('a report is kept once per player, and stands at the top of the owner’s list', async () => {
  await as('authenticated', A, 'select public.kz_clue_report($1, $2, $3)', ['קר', 'חם מאוד', 'unclear']);
  await as('authenticated', A, 'select public.kz_clue_report($1, $2, $3)', ['קר', 'חם מאוד', 'wrong']);
  await as('authenticated', B, 'select public.kz_clue_report($1, $2, $3)', ['קר', 'חם מאוד', 'wrong']);
  expect((await db.query('select answer, reports::int, reasons from krazy.clue_report limit 1')).rows).toEqual([{ answer: 'קר', reports: 2, reasons: ['wrong'] }]);
});

it('nobody but the owner reads any of it, and a guest only takes steps', async () => {
  for (const t of ['funnel', 'clue_stats', 'clue_reports', 'funnel_report', 'clue_report']) await expect(as('authenticated', A, `select * from krazy.${t}`)).rejects.toThrow(/permission denied/);
  await expect(as('anon', '', "select public.kz_clues('[]')")).rejects.toThrow(/permission denied/);
  await expect(as('anon', '', "select public.kz_clue_report('קר', 'x', 'wrong')")).rejects.toThrow(/permission denied/);
});
