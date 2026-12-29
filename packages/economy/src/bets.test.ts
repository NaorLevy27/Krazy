// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readdirSync, readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';

const DIR = new URL('../../../supabase/migrations/', import.meta.url);
const A = '00000000-0000-4000-8000-00000000000a', B = '00000000-0000-4000-8000-00000000000b', C = '00000000-0000-4000-8000-00000000000c';
let db: PGlite;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const as = (u: string, sql: string, args: unknown[] = []): Promise<any> =>
  db.transaction(async (tx) => {
    await tx.query("select set_config('request.uid', $1, true)", [u]);
    await tx.exec('set local role authenticated');
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (await tx.query<{ r: any }>(sql, args)).rows[0]!.r;
  });
const match = async (status = 'invited') => (await db.query<{ id: string }>("insert into krazy.duels (host, guest, game_id, difficulty, puzzle, status) values ($1, $2, 'mix', 2, '{}', $3) returning id", [A, B, status])).rows[0]!.id;
const bet = (u: string, d: string, n: number | null = 500) => as(u, 'select public.kz_bet($1, $2) r', [d, n]);
const take = (u: string, d: string) => as(u, 'select public.kz_bet_take($1) r', [d]);
const of = async (u: string, d: string) => ((await as(u, 'select public.kz_bets() r')) as { duel: string }[]).find((x) => x.duel === d);

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth; create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
    grant usage on schema auth to public; grant execute on function auth.uid() to public;`);
  for (const f of readdirSync(DIR).sort()) await db.exec(readFileSync(new URL(f, DIR), 'utf8'));
  for (const [u, n] of [[A, 'aaa'], [B, 'bbb'], [C, 'ccc']]) {
    await db.query('insert into auth.users values ($1)', [u]);
    await db.query('select public.kz_new_profile($1, $2)', [u, n]);
  }
}, 60_000);

describe('a friendly bet', () => {
  it('counts only when the guest said yes to it', async () => {
    const d = await match();
    await bet(A, d);
    expect(await of(B, d)).toMatchObject({ amount: 500, taken: false });
    await expect(take(A, d)).rejects.toThrow('no_duel');
    await take(B, d);
    expect(await of(A, d)).toMatchObject({ amount: 500, taken: true });
  });
  it('is the host’s to offer, once, in fixed sizes, and before the match', async () => {
    const d = await match();
    await expect(bet(B, d)).rejects.toThrow('no_duel');
    await expect(bet(A, d, 5000)).rejects.toThrow('bad_bet');
    await expect(bet(A, d, null)).rejects.toThrow('bad_bet');
    await bet(A, d, 200);
    await bet(A, d, 1000);
    expect(await of(A, d)).toMatchObject({ amount: 200 });
    const late = await match('playing');
    await expect(bet(A, late)).rejects.toThrow('no_duel');
    await db.query("update krazy.duels set status = 'playing' where id = $1", [d]);
    await expect(take(B, d)).rejects.toThrow('no_duel');
  });
  it('nobody else sees it, and the table itself is shut', async () => {
    const d = await match();
    await bet(A, d);
    expect(await of(C, d)).toBeUndefined();
    await expect(as(A, 'select count(*) r from krazy.bets')).rejects.toThrow();
  });
});
