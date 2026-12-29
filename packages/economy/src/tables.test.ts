// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readdirSync, readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';

/* One against one, on the real migrations. */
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
const look = (u: string, id: string, move: unknown = null) => as(u, 'select public.kz_table($1, $2) r', [id, move === null ? null : JSON.stringify(move)]);
const open = async (kind: string, level = 1) => {
  const { id } = await as(A, 'select public.kz_table_new($1, $2, $3) r', [B, kind, level]);
  await as(B, 'select public.kz_duel_answer($1, true) r', [id]);
  await look(A, id);
  await look(B, id);
  // Past the count to the start.
  await db.query("update krazy.duels set start_at = now() - interval '1 second' where id = $1", [id]);
  return id as string;
};
const secret = async (id: string) => (await db.query<{ secret: Any }>('select secret from krazy.tables where duel_id = $1', [id])).rows[0]!.secret;
const late = (id: string) => db.query("update krazy.tables set state = state || '{\"until\": 1}' where duel_id = $1", [id]);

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

describe('memory in turns', () => {
  it('shows only what was turned, passes the turn on a miss, keeps it on a match, and names the winner', async () => {
    const id = await open('pairs');
    const cards: string[] = await secret(id);
    let v = await look(A, id);
    expect(v.table.n).toBe(16);
    expect(v.table.faces).toEqual({});
    expect(JSON.stringify(v)).not.toContain(cards[0]);
    const first = v.table.turn as string, second = first === A ? B : A;
    // Not your turn: nothing happens.
    expect((await look(second, id, { flip: 0 })).table.open).toEqual([]);
    const miss = cards.findIndex((c) => c !== cards[0]);
    v = await look(first, id, { flip: 0 });
    expect(v.table.faces).toEqual({ 0: cards[0] });
    v = await look(first, id, { flip: miss });
    expect(v.table.last).toMatchObject({ hit: false, by: first, faces: [cards[0], cards[miss]] });
    expect(v.table.turn).toBe(second);
    expect(v.table.faces).toEqual({});
    // The other takes everything.
    for (let i = 0; i < cards.length; i++) {
      const j = cards.indexOf(cards[i]!, i + 1);
      if (j < 0) continue;
      await look(second, id, { flip: i });
      v = await look(second, id, { flip: j });
      expect(v.table.turn).toBe(second);
    }
    expect(v).toMatchObject({ status: 'done', winner: second });
    expect(v.players[second].score).toBe(100);
    expect(v.players[first].score).toBe(50);
  });
  it('a turn that takes too long goes to the other side', async () => {
    const id = await open('pairs');
    const { turn } = (await look(A, id)).table;
    await late(id);
    expect((await look(A, id)).table.turn).not.toBe(turn);
  });
});

describe('ארץ עיר', () => {
  it('hides answers until both are in, then scores alone 15, different 10, same 5, struck out 0', async () => {
    const id = await open('places');
    await db.query("update krazy.tables set state = state || '{\"letter\": \"ב\"}' where duel_id = $1", [id]);
    let v = await look(A, id, { answers: { land: 'ברזיל', city: 'ברלין', animal: 'ברווז', plant: 'בננה', thing: 'שולחן', name: 'בני', hack: 'x' }, stop: true });
    expect(v.table.theirs).toBeNull();
    expect(v.table.mine.hack).toBeUndefined();
    expect(v.table.until - Date.now()).toBeLessThan(11_000);
    expect((await look(B, id)).table.theirs).toBeNull();
    v = await look(B, id, { answers: { land: 'ברזיל ', city: 'בוסטון', animal: 'בלה', name: 'ב' }, stop: true });
    expect(v.table.phase).toBe('check');
    expect(v.table.theirs.city).toBe('ברלין');
    await look(A, id, { reject: ['animal'], ready: true });
    v = await look(B, id, { reject: [], ready: true });
    expect(v.table.log[0].points[A]).toEqual({ land: 5, city: 10, animal: 15, plant: 15, thing: 0, name: 15 });
    expect(v.table.log[0].points[B]).toEqual({ land: 5, city: 10, animal: 0, plant: 0, thing: 0, name: 0 });
    expect(v.table.totals).toEqual({ [A]: 60, [B]: 15 });
    // Two more rounds, by the clock alone.
    for (let i = 0; i < 2; i++) {
      await late(id), (v = await look(A, id)), expect(v.table.phase).toBe('write'), expect(v.table.round).toBe(i + 1);
      await late(id), await look(A, id), await late(id), (v = await look(A, id));
    }
    expect(v).toMatchObject({ status: 'done', winner: A });
  });
});

describe('a word for each other', () => {
  it('keeps the word on the server, and the one with fewer misses wins', async () => {
    const id = await open('hangman');
    await expect(look(A, id, { word: 'abc' })).rejects.toThrow('bad_word');
    await look(A, id, { word: 'ים המלח', hint: 'מקום' });
    let v = await look(B, id);
    expect(JSON.stringify(v)).not.toContain('המלח');
    v = await look(B, id, { word: 'כדור' });
    expect(v.table).toMatchObject({ phase: 'guess', word: '__ ____', hint: 'מקום' });
    v = await look(B, id, { letter: 'ם' });
    expect(v.table.word).toBe('_ם _מ__');
    for (const l of 'יבהלח') v = await look(B, id, { letter: l });
    expect(v.table.ended[B].found).toBe(true);
    expect(v.status).toBe('playing');
    for (const l of 'כדו') v = await look(A, id, { letter: l });
    expect(v.table.rival).toMatchObject({ misses: 1 });
    v = await look(A, id, { letter: 'ר' });
    expect(v).toMatchObject({ status: 'done', winner: A });
    expect(v.table.word).toBe('כדור');
  });
  it('eight misses end it, and whoever writes nothing gets a word from the box', async () => {
    const id = await open('hangman');
    await look(A, id, { word: 'גג' });
    await late(id);
    let v = await look(B, id);
    expect(v.table.phase).toBe('guess');
    for (const l of 'אבדהוזחט') v = await look(B, id, { letter: l });
    expect(v.table.ended[B].found).toBe(false);
    expect(v.table.word).toBe('גג');
  });
});

describe('leaving', () => {
  it('whoever quits, or is gone for long, loses', async () => {
    let id = await open('pairs');
    expect(await look(A, id, { quit: true })).toMatchObject({ status: 'done', winner: B });
    id = await open('places');
    await db.query("update krazy.duels set start_at = now() - interval '2 minutes' where id = $1", [id]);
    await db.query("update krazy.duel_players set seen_at = now() - interval '50 seconds' where duel_id = $1 and user_id = $2", [id, B]);
    const v = await look(A, id);
    expect(v).toMatchObject({ status: 'done', winner: A });
    expect(v.players[B]).toMatchObject({ gaveUp: true, score: 0 });
  });
  it('strangers and outsiders are kept out', async () => {
    const id = await open('pairs');
    await expect(look(C, id)).rejects.toThrow('no_such_duel');
    await expect(as(C, 'select public.kz_table_new($1, $2, 1) r', [A, 'pairs'])).rejects.toThrow('not_friends');
    await expect(as(A, 'select to_jsonb(t) r from krazy.tables t limit 1')).rejects.toThrow(/permission denied/);
  });
  it('is in the friends list like any match, and the list says nothing of the board', async () => {
    const s = await as(A, 'select public.kz_social() r');
    expect(s.duels.some((d: Any) => d.gameId === 'table-pairs')).toBe(true);
    expect(s.duels[0].table).toBeUndefined();
  });
});
