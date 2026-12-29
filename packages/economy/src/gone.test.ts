// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readdirSync, readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';

const DIR = new URL('../../../supabase/migrations/', import.meta.url);
const A = '00000000-0000-4000-8000-00000000000a', B = '00000000-0000-4000-8000-00000000000b';
let db: PGlite;
const look = (u: string, d: string) =>
  db.transaction(async (tx) => {
    await tx.query("select set_config('request.uid', $1, true)", [u]);
    await tx.exec('set local role authenticated');
    return (await tx.query<{ r: { status: string; winner: string | null; players: Record<string, { gaveUp: boolean }> } }>('select public.kz_duel($1) r', [d])).rows[0]!.r;
  });
/** A match that began a minute and a half ago; how long each has been away, in seconds. */
async function match(away: { a: number; b: number }, more = ''): Promise<string> {
  const id = (await db.query<{ id: string }>("insert into krazy.duels (host, guest, game_id, difficulty, puzzle, status, mode, start_at, accepted_at) values ($1, $2, 'zip', 2, '{}', 'playing', 'live', now() - interval '90 seconds', now() - interval '99 seconds') returning id", [A, B])).rows[0]!.id;
  for (const [u, s] of [[A, away.a], [B, away.b]] as const) await db.query("insert into krazy.duel_players (duel_id, user_id, seen_at) values ($1, $2, now() - make_interval(secs => $3))", [id, u, s]);
  if (more) await db.query(more, [id]);
  return id;
}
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

describe('someone who left in the middle', () => {
  it('gives the match to the one who stayed', async () => {
    const r = await look(A, await match({ a: 1, b: 50 }));
    expect(r).toMatchObject({ status: 'done', winner: A });
    expect(r.players[B]!.gaveUp).toBe(true);
  });
  it('is waited for, for a while', async () => {
    expect((await look(A, await match({ a: 1, b: 40 }))).status).toBe('playing');
  });
  it('when both were away, it is called off for both', async () => {
    const d = await match({ a: 60, b: 70 });
    expect(await look(A, d)).toMatchObject({ status: 'cancelled', winner: null });
    expect((await look(B, d)).status).toBe('cancelled');
  });
  it('one who finished and put the phone away has not left', async () => {
    expect((await look(A, await match({ a: 1, b: 60 }, 'update krazy.duel_players set finished_at = now() where duel_id = $1 and user_id <> \'' + A + "'"))).status).toBe('playing');
  });
});
