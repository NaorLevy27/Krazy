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
const find = (u: string, mode: 'quick' | 'ranked') => as(u, 'select public.kz_party_find($1, 2, $2, $3, $4) r', [mode, ...deal(mode === 'ranked' ? 5 : 1)]);
const look = (u: string, id: string) => as(u, 'select public.kz_party($1) r', [id]);
/** Time passes: everything of the party moves back. */
const pass = (id: string, s: number) =>
  db.exec(`update krazy.parties set created_at = created_at - interval '${s} seconds', start_at = start_at - interval '${s} seconds', end_at = end_at - interval '${s} seconds' where id = '${id}'`);
const report = (u: string, id: string, round: number, base = 100, speed = 30) => as(u, 'select public.kz_party_report($1, $2, 1, $3) r', [id, round, JSON.stringify({ base, speed, ms: 20_000, solved: base === 100 })]);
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
      await pass(p.id, 16);
      await report(win, p.id, r);
      await report(lose, p.id, r, 20, 0);
    }
    return look(win, p.id);
  };
  it('gives flames to the winner, takes fewer from the other, and never goes below nothing', async () => {
    const end = await play(A, B);
    expect(end.status).toBe('done');
    expect(end.seats[0]).toMatchObject({ flamesWas: 0, flames: 20 });
    expect([await flames(A), await flames(B)]).toEqual([20, 0]);
    await play(B, A);
    expect([await flames(A), await flames(B)]).toEqual([8, 20]);
  });
  it('is the best of five, and whoever solves first takes the round there and then', async () => {
    const p = await find(A, 'ranked');
    await find(B, 'ranked');
    const both = async (r: number, a: number, b: number, msA: number, msB: number) => {
      await pass(p.id, 16);
      for (const [u, base, ms] of [[A, a, msA], [B, b, msB]] as const) await as(u, 'select public.kz_party_report($1, $2, 1, $3) r', [p.id, r, JSON.stringify({ base, speed: 0, ms, solved: base === 100 })]);
      return look(A, p.id);
    };
    // A solves: the next round is on without a word from B, and what comes late changes nothing.
    const on = await both(0, 100, 100, 30_000, 20_000);
    expect(on).toMatchObject({ status: 'playing', round: 1 });
    expect(on.seats[1].rounds).toMatchObject([{ solved: false, cut: true }]);
    await both(1, 40, 100, 1_000, 90_000); // B, after A got stuck
    await both(2, 100, 60, 90_000, 1_000); // A
    expect((await db.query('select * from krazy.party_wins($1) order by side', [p.id])).rows).toEqual([{ side: 0, wins: 2 }, { side: 1, wins: 1 }]);
    await both(3, 0, 10, 1_000, 1_000); // B, neither solved it
    const end = await both(4, 0, 10, 1_000, 1_000);
    expect(end).toMatchObject({ status: 'done', round: 4 });
    expect(end.seats[1].flames).toBeGreaterThan(end.seats[1].flamesWas);
  });
  it('draws three before every round, each throws one out, and what is left is played', async () => {
    const names = Array.from({ length: 15 }, (_, i) => `game-${'abcdefghijklmno'[i]}`), ask = (u: string) => as(u, 'select public.kz_party_find($1, 2, $2, $3, $4) r', ['ranked', names, Array(15).fill(30_000), JSON.stringify(names.map((n) => `board ${n}`))]);
    const ban = (u: string, id: string, r: number, k: number) => as(u, 'select public.kz_party_ban($1, $2, $3) r', [id, r, k]);
    const ahead = (id: string, s: number) => db.exec(`update krazy.parties set draw_at = draw_at - interval '${s} seconds', ban_until = ban_until - interval '${s} seconds', start_at = start_at - interval '${s} seconds', end_at = end_at - interval '${s} seconds' where id = '${id}'`);
    // Someone with the app from before is not put in with one who draws.
    const old = await find(E, 'ranked'), c = await ask(C);
    expect(c.id).not.toBe(old.id);
    await as(E, 'select public.kz_party_leave($1) r', [old.id]);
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
    expect(seen.seats[0]).toMatchObject({ banned: true, ban: null });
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
  it('solving it beats a higher score without solving, and an end without one gives the other 45 seconds', async () => {
    const p = await find(C, 'ranked');
    await find(D, 'ranked');
    await pass(p.id, 16);
    const wait = await as(C, 'select public.kz_party_report($1, 0, 1, $2) r', [p.id, JSON.stringify({ base: 70, speed: 0, ms: 9_000, solved: false })]);
    expect(wait.round).toBe(0);
    expect(Date.parse(wait.endAt) - Date.parse(wait.now)).toBeLessThanOrEqual(45_000);
    await as(D, 'select public.kz_party_report($1, 0, 1, $2) r', [p.id, JSON.stringify({ base: 50, speed: 0, ms: 20_000, solved: true })]);
    expect((await db.query('select * from krazy.party_wins($1)', [p.id])).rows).toEqual([{ side: 1, wins: 1 }]);
    await pass(p.id, 16);
    await as(C, 'select public.kz_party_report($1, 1, 1, $2) r', [p.id, JSON.stringify({ base: 30, speed: 0, ms: 9_000, solved: false })]);
    await pass(p.id, 50);
    await look(D, p.id);
    expect((await look(C, p.id)).round).toBe(2);
    await as(C, 'select public.kz_party_leave($1) r', [p.id]);
    await as(D, 'select public.kz_party_leave($1) r', [p.id]);
  });
  it('in trivia right answers count, so the first to end does not take it', async () => {
    const p = await find(C, 'ranked');
    await find(D, 'ranked');
    await db.query("update krazy.parties set games = array_fill('trivia'::text, array[5]) where id = $1", [p.id]);
    await pass(p.id, 16);
    expect((await report(C, p.id, 0)).round).toBe(0);
    expect((await report(D, p.id, 0, 90)).round).toBe(1);
    await as(C, 'select public.kz_party_leave($1) r', [p.id]);
    await as(D, 'select public.kz_party_leave($1) r', [p.id]);
  });
  it('the next round begins once both said so, and never before the last one is over', async () => {
    const p = await find(C, 'ranked');
    await find(D, 'ranked');
    await pass(p.id, 16);
    await report(C, p.id, 0);
    const on = await report(D, p.id, 0, 20);
    expect(on.round).toBe(1);
    const left = (x: { startAt: string; now: string }) => Date.parse(x.startAt) - Date.parse(x.now);
    expect(left(await as(C, 'select public.kz_party_next($1, 1) r', [p.id]))).toBeGreaterThan(6_000);
    expect(left(await as(D, 'select public.kz_party_next($1, 1) r', [p.id]))).toBeLessThan(2_100);
    await expect(as(E, 'select public.kz_party_next($1, 1) r', [p.id])).rejects.toThrow('no_room');
    await as(C, 'select public.kz_party_leave($1) r', [p.id]);
    await as(D, 'select public.kz_party_leave($1) r', [p.id]);
  });
  it('whoever walks out loses, a bot plays on, and the other can finish', async () => {
    const before = await flames(C), p = await find(C, 'ranked');
    await find(D, 'ranked');
    await pass(p.id, 16);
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
  const start = (u: string, id: string, n: number) => as(u, 'select public.kz_party_start($1, $2, $3, $4) r', [id, ...deal(n)]);
  it('a code lets up to four in, two teams are even, and points add up', async () => {
    const p = await as(A, 'select public.kz_party_new(2, 3, true) r');
    expect(p.code).toMatch(/^[A-Z2-9]{5}$/);
    for (const u of [B, C, D]) await as(u, 'select public.kz_party_join($1) r', [p.code.toLowerCase()]);
    await expect(as(E, 'select public.kz_party_join($1) r', [p.code])).rejects.toThrow('room_full');
    await expect(as(E, "select public.kz_party_join('ZZZZZ') r")).rejects.toThrow('no_room');
    await as(B, 'select public.kz_party_set($1, $2) r', [p.id, JSON.stringify({ team: 0, level: 5 })]);
    const set = await look(A, p.id);
    expect(set.level).toBe(2); // only the host sets that
    await expect(start(B, p.id, 3)).rejects.toThrow('not_host');
    const on = await start(A, p.id, 3);
    expect(on.seats.map((s: { team: number }) => s.team).sort()).toEqual([0, 0, 1, 1]);
    await expect(as(E, 'select public.kz_party_join($1) r', [p.code])).rejects.toThrow('room_started');
    for (let r = 0; r < 3; r++) {
      await pass(p.id, 16);
      for (const u of [A, B, C, D]) await report(u, p.id, r, 100, 10 * r);
    }
    const end = await look(D, p.id);
    expect(end.status).toBe('done');
    expect(end.seats[0].rounds.map((x: { speed: number }) => x.speed)).toEqual([0, 10, 20]);
    // Once more, together: one opens, the rest come in.
    const next = await as(A, 'select public.kz_party_again($1) r', [p.id]);
    expect((await as(B, 'select public.kz_party_again($1) r', [p.id])).id).toBe(next.id);
    expect((await look(C, p.id)).next).toBe(next.id);
  });
  it('a long game starts only when everyone agreed', async () => {
    const p = await as(A, 'select public.kz_party_new(2, 1, false) r');
    await as(B, 'select public.kz_party_join($1) r', [p.code]);
    await as(A, 'select public.kz_party_set($1, $2) r', [p.id, JSON.stringify({ pick: ['sudoku'], long: true })]);
    await expect(start(A, p.id, 1)).rejects.toThrow('not_agreed');
    await as(B, 'select public.kz_party_set($1, $2) r', [p.id, JSON.stringify({ ok: true })]);
    expect((await start(A, p.id, 1)).status).toBe('playing');
  });
  it('someone who drops off is played by a bot, and gets the seat back on return', async () => {
    const p = await as(A, 'select public.kz_party_new(2, 3, false) r');
    await as(B, 'select public.kz_party_join($1) r', [p.code]);
    await start(A, p.id, 3);
    await pass(p.id, 16);
    await db.query("update krazy.party_seats set seen_at = now() - interval '40 seconds' where party = $1 and user_id = $2", [p.id, B]);
    expect((await look(A, p.id)).seats[1].bot).toBe(true);
    await report(A, p.id, 0);
    await pass(p.id, 60);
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
