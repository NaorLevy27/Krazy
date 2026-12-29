// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readdirSync, readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';

/* Shelves and gifts between friends, on the real migrations. */
const DIR = new URL('../../../supabase/migrations/', import.meta.url);
const A = '00000000-0000-4000-8000-00000000000a', B = '00000000-0000-4000-8000-00000000000b', C = '00000000-0000-4000-8000-00000000000c';
let db: PGlite;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
const as = (u: string, sql: string, args: unknown[] = []): Promise<Any> =>
  db.transaction(async (tx) => {
    await tx.query("select set_config('request.uid', $1, true)", [u]);
    await tx.exec('set local role authenticated');
    return (await tx.query<{ r: Any }>(sql, args)).rows[0]!.r;
  });
const keep = async (u: string, ...items: string[]) => {
  for (const [i, itemId] of items.entries())
    await db.query("insert into krazy.saves (user_id, kind, key, value, at) values ($1, 'purchase', $2, $3, 1)", [u, `${itemId}:${i}:${Math.random()}`, JSON.stringify({ id: 'x', itemId, price: 0, at: 1000 + i })]);
};
const give = (from: string, to: string, k: string) => as(from, 'select public.kz_gift($1, $2) r', [to, k]);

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
  await db.query('insert into krazy.friendships (a, b, asked_by, accepted) values ($1, $2, $1, true)', [A, B]);
}, 60_000);

describe('a gift', () => {
  it('needs a double, and never leaves the giver without one', async () => {
    await keep(A, 'krazyk:s1:0', 'krazyk:s1:1', 'krazyk:s1:1', 'claw:s1:hold', 'wear:crown');
    await expect(give(A, B, 's1:0')).rejects.toThrow('no_double');
    const id = await give(A, B, 's1:1');
    // The save has not heard of it yet, and still it is not given twice.
    await expect(give(A, B, 's1:1')).rejects.toThrow('no_double');
    await keep(A, `gave:s1:1:${id}`);
    await expect(give(A, B, 's1:1')).rejects.toThrow('no_double');
    await keep(A, 'krazyk:s1:1');
    await give(A, B, 's1:1');
  });
  it('a melted double can’t be given', async () => {
    await keep(A, 'krazyk:s2:2', 'krazyk:s2:2', 'melt:s2:2');
    await expect(give(A, B, 's2:2')).rejects.toThrow('no_double');
  });
  it('goes only between friends, and only a Krazyk', async () => {
    await expect(give(A, C, 's1:1')).rejects.toThrow('not_friends');
    await expect(give(A, B, 's1:7')).rejects.toThrow('bad_krazyk');
    // The seventh is an epic like any other: refused only for want of a double.
    await expect(give(A, B, 's1:6')).rejects.toThrow('no_double');

    await expect(give(A, B, "x'; drop")).rejects.toThrow('bad_krazyk');
  });
  it('is told to both, each from their own side', async () => {
    const mine = await as(A, 'select public.kz_gifts() r'), theirs = await as(B, 'select public.kz_gifts() r');
    expect(mine).toHaveLength(2);
    expect(mine[0]).toMatchObject({ mine: true, krazyk: 's1:1' });
    expect(theirs[0]).toMatchObject({ mine: false, name: 'aaa', id: mine[0].id });
    expect(await as(C, 'select public.kz_gifts() r')).toEqual([]);
  });
  it('the seventh of a family may be given too', async () => {
    await keep(B, 'krazyk:s9:6', 'krazyk:s9:6');
    expect(await give(B, A, 's9:6')).toBeTruthy();
    await expect(give(B, A, 's9:6')).rejects.toThrow('no_double');
  });
  it('ten a day at most', async () => {
    await keep(A, ...Array.from({ length: 14 }, () => 'krazyk:s3:0'));
    for (let i = 0; i < 8; i++) await give(A, B, 's3:0');
    await expect(give(A, B, 's3:0')).rejects.toThrow('too_many_gifts');
  });
});

describe('a friend’s shelf', () => {
  it('shows Krazyks and nothing else, and only to friends', async () => {
    const seen = (await as(B, 'select public.kz_shelf($1) r', [A])) as { itemId: string }[];
    expect(seen.some((x) => x.itemId === 'krazyk:s1:0')).toBe(true);
    expect(seen.some((x) => /claw|wear/.test(x.itemId))).toBe(false);
    await expect(as(C, 'select public.kz_shelf($1) r', [A])).rejects.toThrow('not_friends');
  });
});

describe('the closed city', () => {
  it('is only looked at, and founding one from an old phone leaves the arcade alone', async () => {
    expect(await as(A, 'select public.kz_city_stock() r')).toBeNull();
    const count = async () => (await db.query<{ n: number }>("select count(*)::int n from krazy.saves where user_id = $1 and value ->> 'itemId' ~ '^(krazyk|claw|wear):'", [A])).rows[0]!.n;
    const before = await count();
    await as(A, 'select public.kz_city() r');
    expect(await count()).toBe(before);
    expect(await as(A, 'select public.kz_city_stock() r')).toMatchObject({ levels: { hall: 1 } });
  });
});
