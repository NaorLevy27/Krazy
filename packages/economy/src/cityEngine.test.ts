import { describe, expect, it } from 'vitest';
import { CITY, CITY_KINDS, type CityKind } from './cityConfig';
import { bonusFor, capacityOf, collect, fullIn, haulOf, levelOf, newCity, nextGoal, obstacles, priceOf, rateOf, settle, start, statusOf, storageOf, tradeOf, waiting, workersOf, type CityState } from './cityEngine';
import { hallDays, SIM_PLAYERS, simulate } from './citySim';

const H = 3_600_000;
const withB = (s: CityState, b: Partial<Record<CityKind, number>>, since = 0): CityState => ({ ...s, buildings: { ...s.buildings, ...Object.fromEntries(Object.entries(b).map(([k, level]) => [k, { level, stored: 0, since }])) } });

describe('idle production', () => {
  const s = withB(newCity(0), { mill: 1, quarry: 1 });
  it('makes by the hour and stops when full', () => {
    expect(waiting(s, 'mill', 3 * H)).toBeCloseTo(30);
    expect(waiting(s, 'quarry', 5 * H)).toBeCloseTo(30);
    expect(waiting(s, 'mill', 24 * 365 * H)).toBe(capacityOf(s, 'mill'));
    expect(fullIn(s, 'mill', 2 * H)).toBe(10 * H);
  });
  it('never loses anything to a clock that went back', () => {
    const half = { ...s, buildings: { ...s.buildings, mill: { level: 1, stored: 40, since: 10 * H } } };
    expect(waiting(half, 'mill', 0)).toBe(40);
  });
  it('pays the bonus once, by how full it is', () => {
    expect([bonusFor(49, 100), bonusFor(50, 100), bonusFor(100, 100)]).toEqual([0, 10, 15]);
    expect(collect(s, 'mill', 3 * H).haul).toMatchObject({ amount: 30, percent: 0 });
    expect(collect(s, 'mill', 6 * H).haul).toMatchObject({ amount: 66, percent: 10 });
    const full = collect(s, 'mill', 40 * H);
    expect(full.haul).toMatchObject({ amount: 138, percent: 15 });
    expect(collect(full.state, 'mill', 40 * H).haul).toBeNull();
  });
  it('leaves in the building what the warehouse has no room for', () => {
    const tight = { ...s, wood: storageOf(s) - 23 };
    const r = collect(tight, 'mill', 40 * H);
    expect(r.haul).toMatchObject({ amount: 23, partly: true });
    expect(r.state.wood).toBe(storageOf(s));
    expect(r.state.buildings.mill!.stored).toBeCloseTo(120 - 20);
    expect(collect({ ...r.state }, 'mill', 40 * H).haul).toBeNull();
  });
  it('counts a finished upgrade from the moment it finished', () => {
    const up: CityState = { ...s, jobs: [{ target: 'mill', level: 2, start: 0, end: 2 * H }] };
    // Two hours at 10, four at 15.
    expect(waiting(settle(up, 6 * H), 'mill', 6 * H)).toBeCloseTo(20 + 60);
  });
  it('a tool that speeds everything up counts only from when it stood', () => {
    const up: CityState = { ...s, jobs: [{ target: 'workshop', level: 1, start: 0, end: 2 * H }] };
    expect(waiting(settle(up, 4 * H), 'mill', 4 * H)).toBeCloseTo(20 + 2 * 10.5);
  });
});

describe('building', () => {
  const rich = (s: CityState): CityState => ({ ...s, wood: 5000, stone: 5000 });
  it('takes the price, a worker and the time', () => {
    const r = start(newCity(0), 'mill', 1, 10, 0);
    expect(r.refused).toBeUndefined();
    expect(r.stars).toBe(10 - CITY.buildings.mill.levels[0]!.stars);
    expect(r.state.wood).toBe(CITY.start.wood - 20);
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
    expect(start({ ...s, wood: 0 }, 'mill', 1, 99, 0).refused).toBe('wood');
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
    const s = withB({ ...newCity(0), wood: 100, stone: 100 }, { market: 1 });
    expect(tradeOf(s, 'wood', 50)).toEqual({ get: 30, left: 80 });
    expect(tradeOf(s, 'wood', 90).get).toBe(0);
    expect(tradeOf({ ...s, traded: 70 }, 'wood', 20).get).toBe(0);
    expect(tradeOf({ ...s, stone: 195 }, 'wood', 50).get).toBe(0);
  });
});

describe('the numbers', () => {
  it('nothing costs more than the city can hold when it is needed', () => {
    for (const k of CITY_KINDS)
      CITY.buildings[k].levels.forEach((l, i) => {
        // The warehouse as high as the hall this level needs allows, itself one level behind.
        const store = Math.min(Math.max(1, l.hall), k === 'warehouse' ? i : 9);
        const room = store ? CITY.buildings.warehouse.gives![store - 1]! : CITY.baseStorage;
        expect(Math.max(l.wood, l.stone), `${k} ${i + 1}`).toBeLessThanOrEqual(room);
      });
    for (let k = 1; k < 200; k++) {
      const p = priceOf('land', k)!;
      expect(Math.max(p.wood, p.stone)).toBeLessThanOrEqual(CITY.buildings.warehouse.gives![Math.min(5, p.hall) - 1]!);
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
  it('the town hall never opens for stars alone', () => {
    CITY.buildings.hall.levels.slice(1).forEach((l) => {
      expect(l.wood).toBeGreaterThan(0);
      expect(l.stone).toBeGreaterThan(0);
      expect(Object.keys(l.needs ?? {}).length).toBeGreaterThan(2);
    });
  });
  it('thirty days: the active player leads, the casual one is never stuck, and there is always a goal', () => {
    const [casual, average, active] = SIM_PLAYERS.map((p) => simulate(p)) as [ReturnType<typeof simulate>, ReturnType<typeof simulate>, ReturnType<typeof simulate>];
    for (const r of [casual, average, active]) expect(r.aimless).toBe(0);
    expect(hallDays(casual)[0]!).toBeLessThan(7);
    expect(hallDays(casual)[1]!).toBeLessThan(24);
    expect(casual.longestWait).toBeLessThanOrEqual(6);
    expect(hallDays(average)[2]!).toBeLessThan(14);
    expect(hallDays(active)[3]!).toBeGreaterThan(14);
    expect(hallDays(active)[1]!).toBeLessThan(hallDays(average)[1]!);
    expect(hallDays(average)[1]!).toBeLessThan(hallDays(casual)[1]!);
  });
  it('a long absence costs nothing and pays no more than a full building', () => {
    const s = withB(newCity(0), { mill: 3, quarry: 3, warehouse: 3 });
    const month = haulOf(s, 'mill', 30 * 24 * H)!;
    expect(month).toEqual(haulOf(s, 'mill', 12 * H));
    expect(month.amount).toBe(Math.floor(22 * 12 * 1.15));
  });
  it('always offers a next goal, even with everything built', () => {
    const all = withB(newCity(0), Object.fromEntries(CITY_KINDS.map((k) => [k, CITY.buildings[k].levels.length])) as Record<CityKind, number>);
    expect(nextGoal(all)).toBe('land');
    expect(obstacles({ ...all, wood: 3200, stone: 3200 }, 'land', 999)).toEqual([]);
    expect(workersOf(all)).toBe(3);
    expect(rateOf(all, 'mill')).toBeGreaterThan(40);
  });
});
