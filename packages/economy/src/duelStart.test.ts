// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readdirSync, readFileSync } from 'node:fs';
import { beforeAll, expect, it } from 'vitest';

/* The first round of a match waits for both players, on the real migrations. */
const DIR = new URL('../../../supabase/migrations/', import.meta.url);
const A = '00000000-0000-4000-8000-00000000000a', B = '00000000-0000-4000-8000-00000000000b';
let db: PGlite;
const look = (u: string, id: string) =>
  db.transaction(async (tx) => {
    await tx.query("select set_config('request.uid', $1, true)", [u]);
    await tx.exec('set local role authenticated');
    const d = (await tx.query<{ d: { status: string; startAt: string; now: string } }>('select public.kz_duel($1) d', [id])).rows[0]!.d;
    return { status: d.status, left: Math.round((new Date(d.startAt).getTime() - new Date(d.now).getTime()) / 1000) };
  });
/** A match under way, `left` seconds from its start, both last seen so long ago. */
const match = async (left: number, seenA: number, seenB: number, accepted = 20) => {
  const id = (await db.query<{ id: string }>(`insert into krazy.duels (host, guest, game_id, difficulty, puzzle, status, mode, accepted_at, start_at)
    values ($1, $2, 'mix', 2, '{}', 'playing', 'live', now() - make_interval(secs => $3), now() + make_interval(secs => $4)) returning id`, [A, B, accepted, left])).rows[0]!.id;
  await db.query('insert into krazy.duel_players (duel_id, user_id, seen_at) values ($1, $2, now() - make_interval(secs => $4)), ($1, $3, now() - make_interval(secs => $5))', [id, A, B, seenA, seenB]);
  return id;
};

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

it('starts on time when both are on the screen', async () => {
  const id = await match(2, 1, 1);
  expect(await look(A, id)).toEqual({ status: 'playing', left: 2 });
});
it('waits for whoever has gone quiet, and goes on once they are back', async () => {
  const id = await match(2, 1, 9);
  expect((await look(A, id)).left).toBe(4);
  expect((await look(B, id)).left).toBe(4);
  expect((await look(A, id)).left).toBe(4);
});
it('does not move a start that is still far, nor a round that began', async () => {
  expect((await look(A, await match(7, 1, 9))).left).toBe(7);
  expect((await look(A, await match(-3, 1, 9))).left).toBe(-3);
});
it('is called off when nobody comes for a minute', async () => {
  expect((await look(A, await match(2, 1, 70, 90))).status).toBe('cancelled');
});
