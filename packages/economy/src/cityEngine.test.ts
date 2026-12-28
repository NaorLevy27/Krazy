import { describe, expect, it } from 'vitest';
import { CITY, CITY_KINDS, tierOf, type CityConfig, type CityKind } from './cityConfig';
import { bonusFor, capacityOf, collect, fullIn, haulOf, levelOf, newCity, nextGoal, obstacles, priceOf, rateOf, settle, start, statusOf, storageOf, tradeOf, waiting, workersOf, type CityState } from './cityEngine';
import { hallDays, SIM_PLAYERS, simulate } from './citySim';

const H = 3_600_000;
const withB = (s: CityState, b: Partial<Record<CityKind, number>>, since = 0): CityState => ({ ...s, buildings: { ...s.buildings, ...Object.fromEntries(Object.entries(b).map(([k, level]) => [k, { level, stored: 0, since }])) } });

describe('idle production', () => {
  const s = withB(newCity(0), { mill: 1, quarry: 1 });
  it('makes by the hour and stops when full', () => {
    expect(waiting(s, 'mill', 3 * H)).toBeCloseTo(600);
    expect(waiting(s, 'quarry', 2 * H)).toBeCloseTo(400);
    expect(waiting(s, 'mill', 24 * 365 * H)).toBe(capacityOf(s, 'mill'));
    expect(fullIn(s, 'mill', 2 * H)).toBe(3 * H);
  });
  it('never loses anything to a clock that went back', () => {
    const half = { ...s, buildings: { ...s.buildings, mill: { level: 1, stored: 40, since: 10 * H } } };
    expect(waiting(half, 'mill', 0)).toBe(40);
  });
  it('collects what is there, whenever it is', () => {
    expect(collect(s, 'mill', 0.1 * H).haul).toMatchObject({ amount: 20, percent: 0 });
    const full = collect({ ...s, wood: 0 }, 'mill', 40 * H);
    expect(full.haul).toMatchObject({ amount: 1000, percent: 0 });
    expect(collect(full.state, 'mill', 40 * H).haul).toBeNull();
  });
  it('can pay a bonus by how full it is, if the table says so', () => {
    const cfg: CityConfig = { ...CITY, bonus: [{ from: 1, percent: 15 }, { from: 0.5, percent: 10 }] };
    expect([bonusFor(49, 100, cfg), bonusFor(50, 100, cfg), bonusFor(100, 100, cfg)]).toEqual([0, 10, 15]);
    expect(bonusFor(100, 100)).toBe(0);
  });
  it('leaves in the building what the warehouse has no room for', () => {
    const tight = { ...s, wood: storageOf(s) - 23 };
    const r = collect(tight, 'mill', 40 * H);
    expect(r.haul).toMatchObject({ amount: 23, partly: true });
    expect(r.state.wood).toBe(storageOf(s));
    expect(r.state.buildings.mill!.stored).toBeCloseTo(1000 - 23);
    expect(collect({ ...r.state }, 'mill', 40 * H).haul).toBeNull();
  });
  it('counts a finished upgrade from the moment it finished', () => {
    const up: CityState = { ...s, jobs: [{ target: 'mill', level: 2, start: 0, end: 2 * H }] };
    // Two hours at 200, two at 400.
    expect(waiting(settle(up, 4 * H), 'mill', 4 * H)).toBeCloseTo(400 + 800);
  });
  it('a tool that speeds everything up counts only from when it stood', () => {
    const up: CityState = { ...s, jobs: [{ target: 'workshop', level: 1, start: 0, end: 2 * H }] };
    expect(waiting(settle(up, 4 * H), 'mill', 4 * H)).toBeCloseTo(400 + 2 * 210);
  });
});

describe('building', () => {
  const rich = (s: CityState): CityState => ({ ...s, wood: 5000, stone: 5000 });
  it('takes the price, a worker and the time', () => {
    const r = start(newCity(0), 'mill', 1, 10, 0);
    expect(r.refused).toBeUndefined();
    expect(r.stars).toBe(10 - CITY.buildings.mill.levels[0]!.stars);
    expect(r.state.stone).toBe(CITY.start.stone - 150);
    expect(levelOf(r.state, 'mill')).toBe(0);
    expect(levelOf(settle(r.state, H), 'mill')).toBe(1);
    // Twice in a row: the first is still going up.
    expect(start(r.state, 'mill', 1, 10, 0).refused).toBe('busy');
    expect(start(settle(r.state, H), 'mill', 1, 10, H).refused).toBe('stale');
    expect(start(rich(r.state), 'quarry', 1, 10, 0).refused).toBe('worker');
  });
  it('refuses what is closed, unaffordable or finished', () => {
    const s = rich(newCity(0));
    expect(start(s, 'workshop', 1, 999, 0).refused).toBe('hall');
    expect(start(s, 'hall', 2, 999, 0).refused).toBe('needs');
    expect(start(s, 'mill', 1, 0, 0).refused).toBe('stars');
    expect(start({ ...s, stone: 0 }, 'mill', 1, 99, 0).refused).toBe('stone');
    expect(start(withB(s, { hall: 5 }), 'hall', 6, 999, 0).refused).toBe('max');
    expect(start(withB(s, { hall: 5 }), 'land', 2, 999, 0).refused).toBe('stale');
  });
  it('says where a building stands', () => {
    const s = rich(newCity(0));
    expect(statusOf(s, 'mill', 99)).toBe('available');
    expect(statusOf(s, 'museum', 99)).toBe('locked');
    expect(statusOf(withB(s, { mill: 1 }), 'mill', 99)).toBe('ready');
    expect(statusOf(withB(s, { mill: 1 }), 'mill', 0)).toBe('active');
  });
  it('trades within the day and the room there is', () => {
    const s = withB({ ...newCity(0), wood: 900, stone: 900 }, { market: 1 });
    expect(tradeOf(s, 'wood', 100)).toEqual({ get: 60, left: 4000 });
    expect(tradeOf(s, 'wood', 901).get).toBe(0);
    expect(tradeOf({ ...s, traded: 3990 }, 'wood', 20).get).toBe(0);
    expect(tradeOf({ ...s, stone: 995 }, 'wood', 50).get).toBe(0);
  });
});

describe('the numbers', () => {
  it('nothing costs more than the city can hold when it is needed', () => {
    for (const k of CITY_KINDS)
      CITY.buildings[k].levels.forEach((l, i) => {
        // The warehouse as high as the hall this level needs allows, itself one level behind.
        const hall = k === 'hall' ? i : Math.max(1, l.hall);
        const store = Math.min(CITY.buildings.warehouse.levels.filter((w) => w.hall <= Math.max(1, hall)).length, k === 'warehouse' ? i : 9);
        const room = CITY.buildings.hall.gives![Math.max(1, hall) - 1]! + (store ? CITY.buildings.warehouse.gives![store - 1]! : 0);
        expect(Math.max(l.wood, l.stone), `${k} ${i + 1}`).toBeLessThanOrEqual(room);
      });
    for (let k = 1; k < 200; k++) {
      const p = priceOf('land', k)!;
      expect(Math.max(p.wood, p.stone)).toBeLessThanOrEqual(CITY.buildings.warehouse.gives![[0, 2, 5, 7, 8][p.hall - 1]!]!);
    }
  });
  it('each level gives more, and no level needs a hall that is not there', () => {
    for (const k of CITY_KINDS) {
      const b = CITY.buildings[k];
      if (b.gives) for (let i = 1; i < b.gives.length; i++) expect(b.gives[i]!).toBeGreaterThan(b.gives[i - 1]!);
      if (b.gives) expect(b.gives).toHaveLength(b.levels.length);
      b.levels.forEach((l) => expect(l.hall).toBeLessThanOrEqual(CITY.buildings.hall.levels.length));
    }
  });
  it('keeps the pace of the first town halls: seconds, then minutes, then hours', () => {
    const { mill, quarry, warehouse, hall } = CITY.buildings;
    expect(mill.levels.map((l) => l.seconds)).toEqual([5, 15, 60, 120, 300, 900, 1800, 3600, 5400, 7200]);
    expect([mill.gives, mill.holds]).toEqual([quarry.gives, quarry.holds]);
    expect(mill.gives!.map((g, i) => mill.holds![i]! / g).slice(0, 3)).toEqual([5, 5, 5]);
    expect(hall.levels.map((l) => l.seconds)).toEqual([0, 10, 1800, 10_800, 21_600]);
    for (const b of [mill, quarry, warehouse]) expect(b.levels[0]!.seconds).toBeLessThanOrEqual(10);
  });
  it('gives every level one of five looks', () => {
    expect([1, 2, 3, 5, 10].map((l) => tierOf('mill', l))).toEqual([1, 1, 2, 3, 5]);
    expect([1, 3, 6, 8, 9].map((l) => tierOf('warehouse', l))).toEqual([1, 2, 3, 4, 5]);
    expect([tierOf('hall', 4), tierOf('house', 5), tierOf('tree', 1)]).toEqual([4, 5, 1]);
  });
  it('the town hall never opens for stars alone', () => {
    CITY.buildings.hall.levels.slice(1).forEach((l) => {
      expect(l.wood).toBeGreaterThan(0);
      expect(Object.keys(l.needs ?? {}).length).toBeGreaterThan(2);
    });
  });
  it('thirty days: the active player leads, the casual one is never stuck, and there is always a goal', () => {
    const [casual, average, active] = SIM_PLAYERS.map((p) => simulate(p)) as [ReturnType<typeof simulate>, ReturnType<typeof simulate>, ReturnType<typeof simulate>];
    for (const r of [casual, average, active]) expect(r.aimless).toBe(0);
    expect(hallDays(casual)[0]!).toBeLessThan(7);
    expect(hallDays(casual)[1]!).toBeLessThan(25);
    expect(casual.longestWait).toBeLessThanOrEqual(6);
    expect(hallDays(average)[2]!).toBeLessThan(14);
    expect(hallDays(active)[3]!).toBeGreaterThan(10);
    expect(hallDays(active)[1]!).toBeLessThan(hallDays(average)[1]!);
    expect(hallDays(average)[1]!).toBeLessThan(hallDays(casual)[1]!);
  });
  it('a long absence costs nothing and pays no more than a full building', () => {
    const s = withB(newCity(0), { mill: 3, quarry: 3, warehouse: 3 });
    const month = haulOf(s, 'mill', 30 * 24 * H)!;
    expect(month).toEqual(haulOf(s, 'mill', 5 * H));
    expect(month.amount).toBe(3000);
  });
  it('always offers a next goal, even with everything built', () => {
    const all = withB(newCity(0), Object.fromEntries(CITY_KINDS.map((k) => [k, CITY.buildings[k].levels.length])) as Record<CityKind, number>);
    expect(nextGoal(all)).toBe('land');
    expect(obstacles({ ...all, wood: 450_000, stone: 450_000 }, 'land', 999)).toEqual([]);
    expect(workersOf(all)).toBe(3);
    expect(rateOf(all, 'mill')).toBeGreaterThan(2800);
  });
});
