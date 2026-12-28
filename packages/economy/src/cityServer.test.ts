// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readdirSync, readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { CITY, type CityKind, type CityTarget } from './cityConfig';
import { collect, newCity, nextLevel, settle, start, tradeOf, waiting, type CityState } from './cityEngine';

/*
 * The real migrations on a Postgres inside the test, asked the way the app asks. Time passes
 * by moving everything the city wrote into the past.
 */
const DIR = new URL('../../../supabase/migrations/', import.meta.url);
const HOUR = 3_600_000;
let db: PGlite;

interface Reply extends CityState {
  readonly now: number;
  readonly stars: number;
  readonly refused?: string;
  readonly hauls?: { kind: string; amount: number; percent: number; partly: boolean }[];
  readonly gift?: { wood: number; stone: number; slice: number | null };
  readonly purchases: { id: string; itemId: string; price: number }[];
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth; create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
    grant usage on schema auth to public; grant execute on function auth.uid() to public;`);
  for (const f of readdirSync(DIR).sort()) await db.exec(readFileSync(new URL(f, DIR), 'utf8'));
}, 60_000);

class Player {
  readonly id = randomUUID();
  async join(name = `p${this.id.slice(0, 8)}`) {
    await db.query('insert into auth.users values ($1)', [this.id]);
    await db.query('select public.kz_new_profile($1, $2)', [this.id, name]);
    return this;
  }
  /** One call, as this player and with no more rights than the app has. */
  async ask<T = Reply>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
    const keys = Object.keys(args);
    return db.transaction(async (tx) => {
      await tx.query("select set_config('request.uid', $1, true)", [this.id]);
      await tx.exec('set local role authenticated');
      const r = await tx.query<{ v: T }>(`select public.${fn}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')}) v`, Object.values(args).map((v) => (v !== null && typeof v === 'object' ? JSON.stringify(v) : v)));
      return r.rows[0]!.v;
    });
  }
  /** Games won: `n` results of fifteen stars each. */
  async win(n: number, tag = 'g') {
    await this.ask('kz_push', { p_items: Array.from({ length: n }, (_, i) => ({ kind: 'result', key: `free:${tag}${i}`, value: { seed: `free:${tag}${i}`, gameId: 'sudoku', stars: 15, result: { solved: true } }, at: 1 })) });
  }
  async pass(hours: number) {
    const by = `interval '${Math.round(hours * 3600)} seconds'`;
    await db.exec(`update krazy.city_buildings set since = since - ${by} where user_id = '${this.id}';
      update krazy.city_jobs set start_at = start_at - ${by}, end_at = end_at - ${by} where user_id = '${this.id}';
      update krazy.city_gifts set day = day - ${Math.floor(hours / 24)} where user_id = '${this.id}'`);
  }
  async give(wood: number, stone: number) {
    await db.query('update krazy.cities set wood = $2, stone = $3 where user_id = $1', [this.id, wood, stone]);
  }
  build = (target: CityTarget, level: number) => this.ask('kz_city_start', { p_target: target, p_level: level });
  collect = (kind: string | null = null) => this.ask('kz_city_collect', { p_kind: kind });
}
const player = () => new Player().join();

describe('the city on the server', () => {
  it('holds the same numbers as the app', async () => {
    const r = await db.query<{ d: unknown }>('select krazy.city_cfg() d');
    expect(r.rows[0]!.d).toEqual(JSON.parse(JSON.stringify(CITY)));
  });

  it('walks a new player from the first game to a second district', async () => {
    const p = await player();
    expect(await p.ask('kz_city')).toMatchObject({ stars: 0, ...CITY.start, land: 0, buildings: { hall: { level: 1 } }, jobs: [] });
    expect((await p.build('mill', 1)).refused).toBe('stars');
    await p.win(6);
    let c = await p.build('mill', 1);
    expect(c).toMatchObject({ stars: 88, stone: 600, jobs: [{ target: 'mill', level: 1 }] });
    // Five seconds, not a minute.
    expect(c.jobs[0]!.end - c.jobs[0]!.start).toBe(5000);
    await p.pass(1 + 5 / 3600);
    c = await p.collect('mill');
    expect(c.hauls).toEqual([{ kind: 'mill', resource: 'wood', amount: 200, percent: 0, partly: false }]);
    await p.pass(24);
    c = await p.collect('mill');
    // A thousand wait there; the town hall alone has room for 50 of them, and the rest stays.
    expect(c.hauls![0]).toMatchObject({ amount: 50, percent: 0, partly: true });
    for (const [t, l] of [['quarry', 1], ['warehouse', 1], ['house', 1], ['mill', 2], ['quarry', 2]] as const) {
      expect((await p.build(t, l)).refused, `${t}:${l}`).toBeUndefined();
      await p.pass(6);
      await p.collect();
    }
    expect((await p.build('hall', 2)).refused).toBeUndefined();
    expect((await p.build('land', 1)).refused).toBe('hall');
    await p.pass(24);
    c = await p.collect();
    c = await p.build('land', 1);
    expect(c.refused).toBeUndefined();
    await p.pass(2);
    c = await p.ask('kz_city');
    expect(c.land).toBe(1);
    // The district reaches the phone as the land the map already knows.
    expect(c.purchases).toEqual(expect.arrayContaining([expect.objectContaining({ id: 'land:1', price: 0 }), expect.objectContaining({ id: 'city:mill', itemId: 'mill', price: 2 })]));
  });

  it('builds, collects and pays once, however many times it is asked', async () => {
    const p = await player();
    await p.win(10);
    const twice = await Promise.all([p.build('mill', 1), p.build('mill', 1), p.build('mill', 1)]);
    expect(twice.filter((r) => !r.refused)).toHaveLength(1);
    expect((await p.ask('kz_city')).stars).toBe(148);
    await p.pass(10);
    expect((await p.build('mill', 1)).refused).toBe('stale');
    const hauls = (await Promise.all([p.collect(), p.collect(), p.collect('mill')])).flatMap((r) => r.hauls!);
    expect(hauls).toHaveLength(1);
    expect((await p.ask('kz_city')).wood).toBe(CITY.start.wood + hauls[0]!.amount);
  });

  it('refuses what is locked, unaffordable, unknown or without a free worker, and changes nothing', async () => {
    const p = await player();
    await p.win(10);
    const before = await p.ask('kz_city');
    expect((await p.build('museum', 1)).refused).toBe('hall');
    expect((await p.build('hall', 2)).refused).toBe('needs');
    expect((await p.build('castle' as CityTarget, 1)).refused).toBe('unknown');
    expect((await p.build('mill', 5)).refused).toBe('stale');
    expect((await p.build('mill', -1)).refused).toBe('stale');
    await p.give(5, 5);
    expect((await p.build('mill', 1)).refused).toBe('stone');
    await p.give(500, 500);
    await p.build('mill', 1);
    expect((await p.build('quarry', 1)).refused).toBe('worker');
    const after = await p.ask('kz_city');
    expect([after.stars, after.stone]).toEqual([before.stars - 2, 350]);
  });

  it('a long absence loses nothing and makes no more than a full building', async () => {
    const p = await player();
    await p.win(5);
    await p.build('mill', 1);
    await p.pass(24 * 365);
    const c = await p.collect();
    // A full mill is a thousand; the town hall has room for 250, and 750 still wait.
    expect(c.hauls![0]!.amount).toBe(250);
    expect(c.wood).toBe(1000);
    expect(Math.round(c.buildings.mill!.stored)).toBe(750);
  });

  it('takes no word from a phone about balances, prices or time', async () => {
    const p = await player();
    await p.win(2);
    await p.ask('kz_city');
    await p.ask('kz_push', {
      p_items: [
        { kind: 'purchase', key: 'city:hall', value: { id: 'city:hall', itemId: 'hall', price: -500 }, at: 9e15 },
        { kind: 'purchase', key: 'land:1', value: { id: 'land:1', itemId: 'land:1', price: 0 }, at: 9e15 },
        { kind: 'purchase', key: 'tree:x', value: { id: 'tree:x', itemId: 'tree', price: -900 }, at: 9e15 },
        { kind: 'result', key: 'free:cheat', value: { seed: 'free:cheat', gameId: 'sudoku', stars: 99999, result: { solved: true } }, at: 1 },
      ],
    });
    expect(await p.ask('kz_city')).toMatchObject({ stars: 45, land: 0 });
    // And no way in around the functions.
    await expect(
      db.transaction(async (tx) => {
        await tx.exec('set local role authenticated');
        await tx.query('select * from krazy.cities');
      }),
    ).rejects.toThrow(/permission denied/);
    await expect(p.ask('kz_push_city_job', { p_secret: 'x' })).rejects.toThrow(/permission denied/);
  });

  it('starts everyone from an empty street, gives the stars back and puts the old city aside', async () => {
    const p = await player();
    await p.win(10);
    const old = [['land:1', 0], ['cafe:abc', 0], ['invest:j-house:a', 20], ['built:j-house', 0], ['up:cafe:abc:2', 7], ['wear:crown', 30], ['furn:sofa', 12]] as const;
    for (const [id, price] of old) await db.query("insert into krazy.saves (user_id, kind, key, value, at) values ($1, 'purchase', $2, $3, 1)", [p.id, id, JSON.stringify({ id, itemId: id, price, at: 1 })]);
    await p.ask('kz_push', { p_items: [{ kind: 'doc', key: 'layout', value: [{ id: 'cafe:abc' }], at: 1 }] });
    expect(await p.ask('kz_city')).toMatchObject({ stars: 150 - 42, land: 0, buildings: { hall: { level: 1 } } });
    const kept = await db.query<{ key: string }>('select key from krazy.city_before where user_id = $1 order by key', [p.id]);
    expect(kept.rows.map((r) => r.key)).toEqual(['built:j-house', 'cafe:abc', 'invest:j-house:a', 'land:1', 'layout', 'up:cafe:abc:2']);
    // Once: what is bought afterwards stays.
    await p.ask('kz_push', { p_items: [{ kind: 'purchase', key: 'tree:x', value: { id: 'tree:x', itemId: 'tree', price: 6, at: 2 }, at: 2 }] });
    expect((await p.ask('kz_city')).stars).toBe(102);
  });

  it('moves the cities that already stand to the new pace, and nobody loses', async () => {
    const old = new PGlite();
    const files = readdirSync(DIR).sort();
    const cut = files.findIndex((f) => f.endsWith('_pace.sql'));
    await old.exec(`create role anon; create role authenticated; create role service_role; create schema auth; create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;`);
    for (const f of files.slice(0, cut)) await old.exec(readFileSync(new URL(f, DIR), 'utf8'));
    const u = randomUUID();
    await old.exec(`insert into auth.users values ('${u}'); insert into krazy.profiles (id, username, username_key) values ('${u}', 'oldtown', 'oldtown');
      insert into krazy.cities (user_id, wood, stone) values ('${u}', 90, 12);
      insert into krazy.city_buildings (user_id, kind, level, stored, since) values ('${u}', 'hall', 2, 0, now()), ('${u}', 'mill', 2, 180, now()), ('${u}', 'quarry', 1, 3, now()), ('${u}', 'warehouse', 1, 0, now()), ('${u}', 'house', 1, 0, now());
      insert into krazy.city_jobs (user_id, target, level, start_at, end_at, done_at) values ('${u}', 'mill', 1, now(), now(), now());
      insert into krazy.city_jobs (user_id, target, level, start_at, end_at) values ('${u}', 'mill', 3, now(), now() + interval '3 hours'), ('${u}', 'house', 2, now(), now() + interval '1 hour');`);
    await old.exec(readFileSync(new URL(files[cut]!, DIR), 'utf8'));
    const b = await old.query<{ kind: string; level: number; stored: string }>('select kind, level, stored from krazy.city_buildings order by kind');
    expect(b.rows.map((r) => [r.kind, r.level, Number(r.stored)])).toEqual([['hall', 2, 0], ['house', 1, 0], ['mill', 3, 3090], ['quarry', 1, 60], ['warehouse', 1, 0]]);
    expect((await old.query('select wood, stone from krazy.cities')).rows).toEqual([{ wood: 1800, stone: 750 }]);
    const j = await old.query('select target, level, extract(epoch from end_at - start_at)::int s from krazy.city_jobs where done_at is null order by target');
    expect(j.rows).toEqual([{ target: 'house', level: 2, s: 300 }, { target: 'mill', level: 5, s: 300 }]);
  }, 60_000);

  it('counts the bonus for a full day of puzzles', async () => {
    const p = await player();
    const day = (d: string, games: string[]) => games.map((g) => ({ kind: 'result', key: `daily:${d}:${g}:2`, value: { gameId: g, stars: 2, result: { solved: true } }, at: 1 }));
    await p.ask('kz_push', { p_items: [...day('2026-12-01', ['a-a', 'b-b', 'c-c']), ...day('2026-12-02', ['a-a', 'b-b']), ...day('2027-01-02', ['a-a', 'b-b', 'c-c']), ...day('2027-01-03', ['a-a', 'b-b', 'crossword'])] });
    expect((await p.ask('kz_city')).stars).toBe(22 + 10);
  });

  it('gives its small gifts once, in wood and stone, and never stars', async () => {
    const p = await player();
    const gift = (kind: string, id: string | null = null) => p.ask('kz_city_gift', { p_kind: kind, p_id: id });
    const w = await gift('wheel');
    expect(w.gift!.slice).toBeGreaterThanOrEqual(0);
    expect(CITY.gifts.wheel[w.gift!.slice!]).toMatchObject({ wood: w.gift!.wood, stone: w.gift!.stone });
    expect((await gift('wheel')).refused).toBe('gift');
    for (const id of ['r1', 'r2', 'r3']) expect((await gift('request', id)).refused).toBeUndefined();
    expect((await gift('request', 'r4')).refused).toBe('gift');
    expect((await gift('collection', 'garden')).gift).toMatchObject({ wood: 1600 });
    expect((await gift('collection', 'garden')).refused).toBe('gift');
    expect((await gift('collection', 'made-up')).refused).toBe('gift');
    expect((await gift('birthday')).gift).toMatchObject({ stone: 3000 });
    expect((await gift('birthday')).refused).toBe('gift');
    expect((await gift('stars', 'x')).refused).toBe('gift');
    expect((await p.ask('kz_city')).stars).toBe(0);
  });

  it('shows a city to friends only, and no balances', async () => {
    const [a, b] = [await new Player().join('visitor'), await new Player().join('host')];
    await b.ask('kz_city');
    expect(await a.ask('kz_city_visit', { p_friend: b.id })).toBeNull();
    await a.ask('kz_friend_ask', { p_username: 'host' });
    await b.ask('kz_friend_ask', { p_username: 'visitor' });
    expect(await a.ask('kz_city_visit', { p_friend: b.id })).toEqual({ name: 'host', hall: 1, land: 0, levels: { hall: 1 }, layout: null, week: 0 });
  });

  it('tells a phone once when work is done', async () => {
    const p = await player();
    await p.win(10);
    await p.ask('kz_city');
    await p.give(9000, 9000);
    for (const [k, l] of [['hall', 4], ['mill', 6]] as const) await db.query('insert into krazy.city_buildings (user_id, kind, level, since) values ($1, $2, $3, now()) on conflict (user_id, kind) do update set level = excluded.level', [p.id, k, l]);
    await p.give(20_000, 20_000);
    expect((await p.build('mill', 7)).refused).toBeUndefined();
    await db.query("insert into krazy.push_subs (user_id, endpoint, p256dh, auth) values ($1, $2, repeat('k', 60), 'aaaaaaaaaaaaaaaa')", [p.id, `https://x/${p.id}`]);
    await db.query('insert into krazy.push_keys (pub, priv) select $1, $2 where not exists (select 1 from krazy.push_keys)', ['a', 'b']);
    const tell = async () => (await db.query<{ v: unknown[] }>('select public.kz_push_city_job((select secret from krazy.push_keys)) v')).rows[0]!.v;
    await tell();
    await p.pass(0.6);
    await db.query("update krazy.profiles set seen_at = now() - interval '1 hour' where id = $1", [p.id]);
    expect(await tell()).toMatchObject([{ name: 'המנסרה', level: 7, subs: [{ keys: { p256dh: expect.any(String) } }] }]);
    expect(await tell()).toEqual([]);
  });

  it('agrees with the app on two hundred random steps', async () => {
    const p = await player();
    await p.win(120);
    let r = await p.ask('kz_city');
    let mine: CityState = newCity(r.now);
    let stars = r.stars, now = r.now, seed = 7;
    const roll = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    const kinds = Object.keys(CITY.buildings) as CityKind[];
    let done = 0;
    for (let i = 0; i < 200; i++) {
      const hours = roll(90) / 6;
      await p.pass(hours);
      now += Math.round(hours * 3600) * 1000;
      mine = settle(mine, now);
      const what = roll(10);
      if (what < 5) {
        const t: CityTarget = roll(6) === 0 ? 'land' : (['hall', 'mill', 'quarry', 'warehouse', 'builders', 'workshop', 'market', ...kinds] as CityKind[])[roll(7 + kinds.length)]!;
        const level = nextLevel(mine, t);
        const s = start(mine, t, level, stars, now);
        r = await p.build(t, level);
        expect(r.refused ?? undefined, `step ${i} ${t}:${level}`).toBe(s.refused);
        if (!s.refused) done++;
        [mine, stars] = [s.state, s.stars];
      } else if (what < 9) {
        for (const k of ['mill', 'mill2', 'quarry', 'quarry2'] as const) mine = collect(mine, k, now).state;
        r = await p.collect();
      } else {
        const give = roll(2) ? 'wood' : 'stone';
        const take = give === 'wood' ? 'stone' : 'wood';
        // Days are the calendar's here, so the day's trade is not compared across them.
        mine = { ...mine, traded: r.traded };
        const { get } = tradeOf(mine, give, 400);
        r = await p.ask('kz_city_trade', { p_give: give, p_amount: 400 });
        expect(r.refused === undefined, `step ${i} trade`).toBe(get > 0);
        if (get) mine = { ...mine, [give]: mine[give] - 400, [take]: mine[take] + get };
      }
      expect([r.stars, r.land, r.jobs.length], `step ${i}`).toEqual([stars, mine.land, mine.jobs.length]);
      expect(Math.abs(r.wood - mine.wood) + Math.abs(r.stone - mine.stone), `step ${i}`).toBeLessThanOrEqual(2);
      mine = { ...mine, wood: r.wood, stone: r.stone };
      for (const k of ['mill', 'mill2', 'quarry', 'quarry2'] as const) expect(Math.abs(waiting(r, k, r.now) - waiting(mine, k, now))).toBeLessThan(2);
    }
    expect(done).toBeGreaterThan(12);
    expect(HOUR).toBe(3_600_000);
  }, 60_000);
});
