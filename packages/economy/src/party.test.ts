// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readdirSync, readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';

const DIR = new URL('../../../supabase/migrations/', import.meta.url);
const [A, B, C, D, E] = ['a', 'b', 'c', 'd', 'e'].map((x) => `00000000-0000-4000-8000-00000000000${x}`) as [string, string, string, string, string];
let db: PGlite;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const as = <T = any,>(u: string, sql: string, args: unknown[] = []) =>
  db.transaction(async (tx) => {
    await tx.query("select set_config('request.uid', $1, true)", [u]);
    await tx.exec('set local role authenticated');
    return (await tx.query<{ r: T }>(sql, args)).rows[0]!.r;
  });
const deal = (n: number) => [Array(n).fill('zip'), Array(n).fill(30_000), JSON.stringify(Array(n).fill('board'))];
const find = (u: string, mode: 'quick' | 'ranked') => as(u, 'select public.kz_party_find($1, 2, $2, $3, $4) r', [mode, ...deal(mode === 'ranked' ? 15 : 1)]);
const look = (u: string, id: string) => as(u, 'select public.kz_party($1) r', [id]);
/** Time passes: everything of the party moves back. */
const pass = (id: string, s: number) =>
  db.exec(`update krazy.parties set created_at = created_at - interval '${s} seconds', draw_at = draw_at - interval '${s} seconds', ban_until = ban_until - interval '${s} seconds', start_at = start_at - interval '${s} seconds', end_at = end_at - interval '${s} seconds' where id = '${id}'`);
const report = (u: string, id: string, round: number, base = 100, speed = 30) => as(u, 'select public.kz_party_report($1, $2, 1, $3) r', [id, round, JSON.stringify({ base, speed, ms: 20_000, solved: base === 100 })]);
/** Through the draw, with nobody choosing, until the board is open. */
const open = async (u: string, id: string) => {
  await pass(id, 14);
  await look(u, id);
  await pass(id, 6);
};
const end = (u: string, id: string, r: number, x: object, at = 1) => as(u, 'select public.kz_party_report($1, $2, $3, $4) r', [id, r, at, JSON.stringify({ base: 50, speed: 0, ms: 20_000, solved: false, ...x })]);
const flames = async (u: string) => (await as(u, 'select public.kz_party_news() r')).flames as number;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth; create table auth.users(id uuid primary key); create table auth.sessions(id int, user_id uuid);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
    grant usage on schema auth to public; grant execute on function auth.uid() to public;`);
  for (const f of readdirSync(DIR).sort()) await db.exec(readFileSync(new URL(f, DIR), 'utf8'));
  for (const [i, u] of [A, B, C, D, E].entries()) {
    await db.query('insert into auth.users values ($1)', [u]);
    await db.query('select public.kz_new_profile($1, $2)', [u, 'abcde'[i]!.repeat(3)]);
  }
  await as(A, "select public.kz_friend_ask('bbb') r");
  await as(B, 'select public.kz_friend_set($1, true) r', [A]);
}, 60_000);

describe('a quick match', () => {
  it('waits for a player and never fills with a bot, and the boards do not start alone', async () => {
    const p = await find(A, 'quick');
    expect(p).toMatchObject({ status: 'open', me: 0, total: 1, boards: ['board'] });
    await pass(p.id, 300);
    const on = await look(A, p.id);
    expect(on.status).toBe('open');
    expect(on.seats).toHaveLength(1);
    await as(A, 'select public.kz_party_leave($1) r', [p.id]);
  });
  it('two who look at once meet, and get the same boards', async () => {
    const a = await find(A, 'quick'), b = await find(B, 'quick');
    expect(b.id).toBe(a.id);
    expect(b).toMatchObject({ status: 'playing', me: 1 });
    expect(b.seats.some((s: { bot: boolean }) => s.bot)).toBe(false);
    await expect(look(C, a.id)).rejects.toThrow('no_room');
    await as(A, 'select public.kz_party_leave($1) r', [a.id]);
    await as(B, 'select public.kz_party_leave($1) r', [a.id]);
  });
});

describe('a ranked match', () => {
  const play = async (win: string, lose: string) => {
    const p = await find(win, 'ranked');
    expect((await find(lose, 'ranked')).id).toBe(p.id);
    for (let r = 0; r < 3; r++) {
      await open(win, p.id);
      await report(win, p.id, r);
    }
    return look(win, p.id);
  };
  const leave = async (id: string, ...who: string[]) => {
    for (const u of who) await as(u, 'select public.kz_party_leave($1) r', [id]);
  };
  const wins = async (id: string) => (await db.query('select * from krazy.party_wins($1) order by side', [id])).rows;
  it('gives flames to the winner, takes fewer from the other, and never goes below nothing', async () => {
    const end = await play(A, B);
    expect(end.status).toBe('done');
    expect(end.seats[0]).toMatchObject({ flamesWas: 0, flames: 20 });
    expect([await flames(A), await flames(B)]).toEqual([20, 0]);
    await play(B, A);
    expect([await flames(A), await flames(B)]).toEqual([8, 20]);
  });
  it('whoever solves first takes the round there and then, and the other keeps what was done', async () => {
    const p = await find(A, 'ranked');
    await find(B, 'ranked');
    await open(A, p.id);
    await end(B, p.id, 0, { open: true, acc: 0.8 }, 0.67);
    const on = await end(A, p.id, 0, { solved: true, acc: 0.6, ms: 30_000 });
    expect(on).toMatchObject({ status: 'playing', round: 1 });
    expect(on.seats[1].rounds).toMatchObject([{ solved: false, cut: true, at: 0.67, acc: 0.8 }]);
    expect(on.seats[1].rounds[0]).not.toHaveProperty('score');
    // What comes late changes nothing.
    expect((await end(B, p.id, 0, { solved: true, ms: 1_000 })).seats[1].rounds).toHaveLength(1);
    expect(await wins(p.id)).toEqual([{ side: 0, wins: 1 }]);
    await leave(p.id, A, B);
  });
  it('when nobody solves it: further on the board, then cleaner, then quicker; and the other has 45 seconds at most', async () => {
    const p = await find(C, 'ranked'), round = async (r: number, c: [number, object], d: [number, object]) => {
      await open(C, p.id);
      const wait = await end(C, p.id, r, c[1], c[0]);
      expect(wait.round).toBe(r);
      expect(Date.parse(wait.endAt) - Date.parse(wait.now)).toBeLessThanOrEqual(45_000);
      await end(D, p.id, r, d[1], d[0]);
    };
    await find(D, 'ranked');
    await round(0, [0.5, { acc: 1, base: 90 }], [0.6, { acc: 0.2, base: 1 }]);
    expect(await wins(p.id)).toEqual([{ side: 1, wins: 1 }]);
    await round(1, [0.5, { acc: 0.9, ms: 40_000 }], [0.5, { acc: 0.8, ms: 9_000 }]);
    await round(2, [0.5, { acc: 0.9, ms: 8_000 }], [0.5, { acc: 0.9, ms: 9_000 }]);
    expect(await wins(p.id)).toEqual([{ side: 0, wins: 2 }, { side: 1, wins: 1 }]);
    await round(3, [0, {}], [0, {}]);
    expect(await wins(p.id)).toEqual([{ side: 0, wins: 2 }, { side: 1, wins: 1 }]);
    await leave(p.id, C, D);
  });
  it('in a game of right answers the score itself counts, and only an equal one goes by time', async () => {
    const p = await find(C, 'ranked'), set = () => db.query("update krazy.parties set games = array_fill('magnitudle'::text, array[round + 1]) where id = $1", [p.id]);
    await find(D, 'ranked');
    await open(C, p.id);
    await set();
    expect((await end(C, p.id, 0, { solved: true, score: 497, base: 98, ms: 9_000 })).round).toBe(0);
    expect((await end(D, p.id, 0, { solved: true, score: 500, base: 98, ms: 60_000 })).round).toBe(1);
    expect(await wins(p.id)).toEqual([{ side: 1, wins: 1 }]);
    await open(C, p.id);
    await set();
    await end(C, p.id, 1, { solved: true, score: 500, ms: 23_396 });
    await end(D, p.id, 1, { solved: true, score: 500, ms: 23_552 });
    expect(await wins(p.id)).toEqual([{ side: 0, wins: 1 }, { side: 1, wins: 1 }]);
    await leave(p.id, C, D);
  });
  it('whoever drops off loses the round and not the match, and nobody plays instead', async () => {
    const p = await find(C, 'ranked');
    await find(D, 'ranked');
    await open(C, p.id);
    await db.query("update krazy.party_seats set seen_at = now() - interval '30 seconds' where party = $1 and user_id = $2", [p.id, D]);
    expect((await look(C, p.id)).round).toBe(0); // The round has only just begun.
    await pass(p.id, 10);
    const on = await look(C, p.id);
    expect(on).toMatchObject({ status: 'playing', round: 1 });
    expect(on.seats.map((s: { bot: boolean }) => s.bot)).toEqual([false, false]);
    expect(await wins(p.id)).toEqual([{ side: 0, wins: 1 }]);
    await look(D, p.id); // Back, and in the next one.
    await open(C, p.id);
    await end(D, p.id, 1, { solved: true });
    expect(await wins(p.id)).toEqual([{ side: 0, wins: 1 }, { side: 1, wins: 1 }]);
    await leave(p.id, C, D);
  });
  it('tells whoever waits how many are in the queue, and an app from before has to be updated', async () => {
    const a = await find(C, 'ranked');
    expect(a.queue).toEqual([1, 1]);
    await expect(as(D, 'select public.kz_party_find($1, 2, $2, $3, $4) r', ['ranked', ...deal(5)])).rejects.toThrow('old_app');
    await leave(a.id, C);
  });
  it('draws three before every round, each throws one out, and what is left is played', async () => {
    const names = Array.from({ length: 15 }, (_, i) => `game-${'abcdefghijklmno'[i]}`), ask = (u: string) => as(u, 'select public.kz_party_find($1, 2, $2, $3, $4) r', ['ranked', names, Array(15).fill(30_000), JSON.stringify(names.map((n) => `board ${n}`))]);
    const ban = (u: string, id: string, r: number, k: number) => as(u, 'select public.kz_party_ban($1, $2, $3) r', [id, r, k]);
    const ahead = (id: string, s: number) => db.exec(`update krazy.parties set draw_at = draw_at - interval '${s} seconds', ban_until = ban_until - interval '${s} seconds', start_at = start_at - interval '${s} seconds', end_at = end_at - interval '${s} seconds' where id = '${id}'`);
    const c = await ask(C);
    const p = await ask(D);
    expect(p).toMatchObject({ id: c.id, status: 'playing', total: 5, games: [], bans: true, draw: null });
    await ban(C, p.id, 0, 1); // Too early: nothing has been drawn.
    await ahead(p.id, 7);
    const on = await look(C, p.id);
    expect(on.draw).toEqual(names.slice(0, 3));
    expect(on.seats[0].banned).toBe(false);
    await ban(C, p.id, 0, 0);
    await ban(C, p.id, 0, 2); // Once.
    const seen = await look(D, p.id);
    expect(seen.seats[0]).toMatchObject({ banned: true, ban: 0 });
    expect(seen.games).toEqual([]);
    const set = await ban(D, p.id, 0, 2);
    expect(set.games).toEqual([names[1]]);
    expect(set.seats[0].ban).toBe(0);
    expect((await as(D, 'select public.kz_party($1, true) r', [p.id])).boards).toEqual([`board ${names[1]}`]);
    await ahead(p.id, 6);
    const won = await report(C, p.id, 0);
    expect(won).toMatchObject({ round: 1, draw: null });
    // Both are done looking: the draw comes at once. Nobody throws anything out: luck does.
    await as(C, 'select public.kz_party_next($1, 1) r', [p.id]);
    const soon = await as(D, 'select public.kz_party_next($1, 1) r', [p.id]);
    expect(Date.parse(soon.drawAt) - Date.parse(soon.now)).toBeLessThan(1_100);
    await ahead(p.id, 15);
    const lucky = await look(C, p.id);
    expect(lucky.games).toHaveLength(2);
    expect(names.slice(3, 6)).toContain(lucky.games[1]);
    for (let r = 1; r < 3; r++) {
      await ahead(p.id, 6);
      await report(C, p.id, r);
      await ahead(p.id, 28);
      await look(C, p.id);
    }
    expect(await look(C, p.id)).toMatchObject({ status: 'done', round: 2 });
    await expect(ban(E, p.id, 0, 0)).rejects.toThrow('no_room');
  });
  it('whoever walks out loses, a bot plays on, and the other can finish', async () => {
    const before = await flames(C), p = await find(C, 'ranked');
    await find(D, 'ranked');
    await open(C, p.id);
    await as(D, 'select public.kz_party_leave($1) r', [p.id]);
    for (let r = 0; r < 3; r++) {
      await report(C, p.id, r, 0, 0);
      await pass(p.id, 200);
      await look(C, p.id);
      await pass(p.id, 16);
    }
    expect((await look(C, p.id)).status).toBe('done');
    expect(await flames(C)).toBeGreaterThan(before);
  });
  it('far apart in flames do not meet, until the wait is long', async () => {
    await db.query('update krazy.flames set flames = 900 where user_id = $1', [A]);
    const a = await find(A, 'ranked'), c = await find(C, 'ranked');
    expect(c.id).not.toBe(a.id);
    await as(C, 'select public.kz_party_leave($1) r', [c.id]);
    await pass(a.id, 60);
    await look(A, a.id);
    expect((await look(A, a.id)).status).toBe('open');
    expect((await find(C, 'ranked')).id).toBe(a.id);
    await as(A, 'select public.kz_party_leave($1) r', [a.id]);
  });
  it('a new season brings the rating half way down once, and remembers the highest', async () => {
    await db.query("update krazy.flames set flames = 500, peak = 640, season = '2020-01', last_season = null where user_id = $1", [A]);
    const news = await as(A, 'select public.kz_party_news() r');
    expect(news.flames).toBe(300);
    expect(news.season).toMatchObject({ peak: 300, last: '2020-01', lastPeak: 640 });
    expect(await flames(A)).toBe(300);
    await db.query("update krazy.flames set flames = 60, peak = 60, season = '2020-01' where user_id = $1", [B]);
    expect(await flames(B)).toBe(60);
  });
});

describe('a room', () => {
  const start = (u: string, id: string, n: number) => as(u, 'select public.kz_party_start($1, $2, $3, $4, 2) r', [id, ...deal(n)]);
  const ban = (u: string, id: string, round: number, pick: number) => as(u, 'select public.kz_party_ban($1, $2, $3) r', [id, round, pick]);
  it('a code lets up to four in, two teams are even, and whoever solves first takes the round for the team', async () => {
    const p = await as(A, 'select public.kz_party_new(2, 3, true) r');
    expect(p.code).toMatch(/^[A-Z2-9]{5}$/);
    for (const u of [B, C, D]) await as(u, 'select public.kz_party_join($1) r', [p.code.toLowerCase()]);
    await expect(as(E, 'select public.kz_party_join($1) r', [p.code])).rejects.toThrow('room_full');
    await expect(as(E, "select public.kz_party_join('ZZZZZ') r")).rejects.toThrow('no_room');
    await as(B, 'select public.kz_party_set($1, $2) r', [p.id, JSON.stringify({ team: 0, level: 5 })]);
    expect((await look(A, p.id)).level).toBe(2); // only the host sets that
    await expect(start(B, p.id, 9)).rejects.toThrow('not_host');
    await expect(as(A, 'select public.kz_party_start($1, $2, $3, $4) r', [p.id, ...deal(3)])).rejects.toThrow('old_app');
    const on = await start(A, p.id, 9);
    expect(on.seats.map((s: { team: number }) => s.team).sort()).toEqual([0, 0, 1, 1]);
    await expect(as(E, 'select public.kz_party_join($1) r', [p.code])).rejects.toThrow('room_started');
    const team = on.seats[2].team as number;
    for (let r = 0; r < 2; r++) {
      await open(A, p.id);
      const after = await report(C, p.id, r);
      // Over for all four there and then.
      expect(after.seats.every((s: { rounds: unknown[] }) => s.rounds.length === r + 1)).toBe(true);
    }
    const end = await look(D, p.id);
    expect(end).toMatchObject({ status: 'done', round: 1 });
    expect((await db.query<{ side: number; wins: number }>('select * from krazy.party_wins($1)', [p.id])).rows).toEqual([{ side: team, wins: 2 }]);
    const next = await as(A, 'select public.kz_party_again($1) r', [p.id]);
    expect((await as(B, 'select public.kz_party_again($1) r', [p.id])).id).toBe(next.id);
    expect((await look(C, p.id)).next).toBe(next.id);
  });
  it('among four the card that fewest threw out is played, also when every card was thrown out', async () => {
    const p = await as(A, 'select public.kz_party_new(2, 3, false) r');
    for (const u of [B, C, D]) await as(u, 'select public.kz_party_join($1) r', [p.code]);
    await as(A, 'select public.kz_party_start($1, $2, $3, $4, 2) r', [p.id, ['zip', 'flow', 'pairs', ...Array(6).fill('zip')], Array(9).fill(30_000), JSON.stringify(Array(9).fill('b'))]);
    await pass(p.id, 6);
    await ban(A, p.id, 0, 0), await ban(B, p.id, 0, 0), await ban(C, p.id, 0, 1);
    expect((await ban(D, p.id, 0, 1)).games).toEqual(['pairs']);
    await pass(p.id, 6);
    await report(B, p.id, 0);
    await pass(p.id, 6);
    await ban(A, p.id, 1, 0), await ban(B, p.id, 1, 1), await ban(C, p.id, 1, 2);
    expect((await ban(D, p.id, 1, 2)).games).toHaveLength(2);
    await pass(p.id, 6);
    await report(B, p.id, 1);
    // Two of three, and nobody can catch up.
    expect(await look(A, p.id)).toMatchObject({ status: 'done', round: 1 });
  });
  it('games that were picked come as they are, with nothing to throw out; a long one needs everyone and has a longer clock', async () => {
    const p = await as(A, 'select public.kz_party_new(2, 1, false) r');
    await as(B, 'select public.kz_party_join($1) r', [p.code]);
    await as(A, 'select public.kz_party_set($1, $2) r', [p.id, JSON.stringify({ pick: ['sudoku'], long: true })]);
    await expect(start(A, p.id, 1)).rejects.toThrow('not_agreed');
    await as(B, 'select public.kz_party_set($1, $2) r', [p.id, JSON.stringify({ ok: true })]);
    const long = (good: number) => as(A, 'select public.kz_party_start($1, $2, $3, $4, 2) r', [p.id, ['sudoku'], [good], '["b"]']);
    expect((await long(500_000)).status).toBe('playing');
    await pass(p.id, 6);
    const on = await look(B, p.id);
    expect(on.games).toEqual(['sudoku']);
    expect(on.draw).toEqual(['sudoku']);
    expect(Date.parse(on.endAt) - Date.parse(on.startAt)).toBe(1_000_000);
  });
  it('a friend is called to a match for two; one goes out and the other has won; and it counts between them', async () => {
    const between = async () => { const f = (await as(A, 'select public.kz_social(false) r').catch(() => as(A, 'select public.kz_social() r'))).friends[0]; return [f.wins, f.losses]; };
    const was = await between();
    await expect(as(A, 'select public.kz_party_duo($1, 2, 5) r', [C])).rejects.toThrow('not_friends');
    const p = await as(A, 'select public.kz_party_duo($1, 2, 5) r', [B]);
    expect(p).toMatchObject({ duo: true, total: 5 });
    await expect(start(A, p.id, 15)).rejects.toThrow('alone');
    expect((await as(B, 'select public.kz_party_news() r')).calls).toMatchObject([{ code: p.code, duo: true, total: 5 }]);
    await as(B, 'select public.kz_party_no($1) r', [p.id]);
    expect((await look(A, p.id)).no).toBe(true);
    await as(B, 'select public.kz_party_join($1) r', [p.code]);
    expect((await look(A, p.id)).no).toBeUndefined();
    await expect(as(D, 'select public.kz_party_join($1) r', [p.code])).rejects.toThrow('room_full');
    await start(A, p.id, 15);
    for (let r = 0; r < 3; r++) await open(A, p.id), await report(A, p.id, r);
    expect(await look(B, p.id)).toMatchObject({ status: 'done', round: 2 });
    expect(await between()).toEqual([was[0] + 1, was[1]]);
    const again = await as(B, 'select public.kz_party_again($1) r', [p.id]);
    expect(again.duo).toBe(true);
    await as(A, 'select public.kz_party_again($1) r', [p.id]);
    await start(B, again.id, 15);
    await as(A, 'select public.kz_party_leave($1) r', [again.id]);
    expect((await look(B, again.id)).status).toBe('done');
    expect(await between()).toEqual([was[0] + 1, was[1] + 1]);
  });
  it('the best of three between friends is over at two', async () => {
    const p = await as(A, 'select public.kz_party_duo($1, 2, 3) r', [B]);
    await as(B, 'select public.kz_party_join($1) r', [p.code]);
    await start(A, p.id, 9);
    for (let r = 0; r < 2; r++) await open(B, p.id), await report(B, p.id, r);
    expect(await look(A, p.id)).toMatchObject({ status: 'done', total: 3, round: 1 });
  });
  it('someone who drops off loses the round and nobody plays instead', async () => {
    const p = await as(A, 'select public.kz_party_new(2, 3, false) r');
    for (const u of [B, C]) await as(u, 'select public.kz_party_join($1) r', [p.code]);
    await start(A, p.id, 9);
    await open(A, p.id);
    await pass(p.id, 10);
    await db.query("update krazy.party_seats set seen_at = now() - interval '40 seconds' where party = $1 and user_id = $2", [p.id, B]);
    const seen = await look(A, p.id);
    expect(seen.seats[1]).toMatchObject({ bot: false });
    expect(seen.seats[1].rounds[0].away).toBe(true);
    await report(C, p.id, 0);
    expect((await look(A, p.id)).round).toBe(1);
    expect((await look(B, p.id)).seats[1].bot).toBe(false);
  });
  it('friends are called to it, strangers are not; and an empty room closes', async () => {
    const p = await as(A, 'select public.kz_party_new(2, 3, false) r');
    await as(A, 'select public.kz_party_call($1, $2) r', [p.id, B]);
    await expect(as(A, 'select public.kz_party_call($1, $2) r', [p.id, C])).rejects.toThrow('not_friends');
    expect((await as(B, 'select public.kz_party_news() r')).calls).toMatchObject([{ code: p.code, name: 'aaa' }]);
    await as(B, 'select public.kz_party_no($1) r', [p.id]);
    expect((await as(B, 'select public.kz_party_news() r')).calls).toEqual([]);
    await as(A, 'select public.kz_party_leave($1) r', [p.id]);
    await expect(as(B, 'select public.kz_party_join($1) r', [p.code])).rejects.toThrow('no_room');
  });
  it('the phones to ring are for the server alone', async () => {
    await expect(as(A, 'select public.kz_push_party($1, $2) r', [A, A])).rejects.toThrow('permission denied');
    await expect(as(A, 'select count(*) r from krazy.flames')).rejects.toThrow('permission denied');
  });
});
