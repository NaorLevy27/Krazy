import { createRng } from '@krazy/game-sdk';
import { describe, expect, it } from 'vitest';
import { ARCADE_PLAYERS, simulateArcade, type ArcadeRun } from './arcadeSim';
import { HALLS, holdChance, NO_DOUBLES, ON_TARGET, openBox, pull, seasonAt, SEASONS, SET, SURE, untilSure, WONDERFUL_IN } from './claw';
import { cityStars, coinsForPuzzle, coinsSpent, inCoins, stockCoins } from './coins';

describe('coins', () => {
  it('an old record is a hundred a star, a new one says its coins', () => {
    expect(inCoins({ stars: 6 })).toBe(600);
    expect(inCoins({ price: 45 })).toBe(4500);
    expect(inCoins({ coins: 400, price: 0 })).toBe(400);
    expect(coinsForPuzzle(3, 5)).toBe(1500);
  });
  it('the city stops counting as spent; clothes, packs and colours still do', () => {
    const bought = [{ itemId: 'mill', price: 40 }, { itemId: 'lamp', price: 5 }, { itemId: 'wear:crown', price: 40 }, { itemId: 'pack:gold:1', price: 110 }, { itemId: 'palette:mint', price: 40 }, { itemId: 'claw:words:hold', price: 0, coins: 400 }];
    expect(cityStars(bought)).toBe(45);
    expect(coinsSpent(bought)).toBe(19_400);
  });
  it('stars left in a project that never opened were never spent, so they don’t come back twice', () => {
    expect(cityStars([{ id: 'invest:tower:1', itemId: 'invest:tower:1', price: 30 }, { id: 'mill', itemId: 'mill', price: 10 }])).toBe(10);
  });
  it('wood and stone, on the shelf and in the walls, are a coin each', () => {
    expect(stockCoins({ wood: 10, stone: 5, levels: {} })).toBe(15);
    expect(stockCoins({ wood: 0, stone: 0, levels: { mill: 3 } })).toBeGreaterThan(stockCoins({ wood: 0, stone: 0, levels: { mill: 2 } }));
  });
});

describe('the claw', () => {
  it('better aim and more misses never make it worse, and it always holds in the end', () => {
    for (const r of ['box', 'gold'] as const) {
      for (let m = 0; m < SURE[r]; m++) {
        expect(holdChance(r, 1, m)).toBeGreaterThanOrEqual(holdChance(r, 0.5, m));
        expect(holdChance(r, 0.8, m + 1)).toBeGreaterThanOrEqual(holdChance(r, 0.8, m));
      }
      expect(holdChance(r, ON_TARGET, SURE[r] - 1)).toBe(1);
      expect(untilSure(r, SURE[r] - 1)).toBe(1);
    }
  });
  it('beside the box it closes on air, and a first try of a new player always holds', () => {
    expect(pull('box', 0.1, 99, () => 0)).toBe('air');
    expect(pull('box', 0.4, 0, () => 0.999, true)).toBe('hold');
  });
  it('a box never holds the legendary, the first ones are never doubles, and a wonderful one comes in time', () => {
    const rng = createRng('box'), best = SET.indexOf('wonderful');
    for (let run = 0; run < 200; run++) {
      const mine = new Set<number>();
      let dry = 0;
      for (let n = 0; n < 40; n++) {
        const i = openBox(mine, dry, () => rng.next());
        expect(i).toBeLessThan(SET.length);
        if (mine.size < NO_DOUBLES) expect(mine.has(i)).toBe(false);
        mine.add(i);
        dry = i === best ? 0 : dry + 1;
        expect(dry).toBeLessThan(WONDERFUL_IN);
      }
    }
  });
  it('the season’s machine changes every six weeks, and comes back half a year later', () => {
    const at = (d: number) => seasonAt(Date.UTC(2026, 11, 29) + d * 86_400_000);
    expect(at(0)).toMatchObject({ id: 'winter', daysLeft: 42 });
    expect(at(41).id).toBe('winter');
    expect(at(42).id).toBe('carnival');
    expect(at(42 * SEASONS.length).id).toBe('winter');
  });
});

describe('a month in the arcade', () => {
  const RUNS = 60;
  const runs = (i: number, days = 30, start = 0) => Array.from({ length: RUNS }, (_, n) => simulateArcade(ARCADE_PLAYERS[i]!, `t${n}`, days, start));
  const mean = (all: readonly ArcadeRun[], f: (r: ArcadeRun) => number) => all.reduce((n, r) => n + f(r), 0) / all.length;
  const median = (all: readonly ArcadeRun[], f: (r: ArcadeRun) => number | null) => all.map((r) => f(r) ?? 999).sort((a, b) => a - b)[Math.floor(all.length / 2)]!;
  const shelf = (HALLS.reduce((n, h) => n + h.machines.length, 0) + 1) * SET.length;

  it('the legendary is a goal of a season: days 20 to 30 for whoever plays daily, and within eight weeks for whoever plays ten a week', () => {
    for (const i of [1, 2]) {
      const day = median(runs(i), (r) => r.legendary);
      expect(day).toBeGreaterThanOrEqual(20);
      expect(day).toBeLessThanOrEqual(30);
    }
    expect(median(runs(0, 56), (r) => r.legendary)).toBeGreaterThan(30);
    expect(median(runs(0, 56), (r) => r.legendary)).toBeLessThanOrEqual(56);
  });
  it('the shelf outlasts the month, and coins have more than one place to go', () => {
    const active = runs(2);
    expect(mean(active, (r) => r.dolls)).toBeLessThan(shelf * 0.9);
    expect(mean(active, (r) => r.left / r.earned)).toBeLessThan(0.15);
    for (const i of [0, 1, 2]) expect(mean(runs(i), (r) => (r.spent.packs + r.spent.shop + r.spent.shine) / r.earned)).toBeGreaterThan(0.25);
  });
  it('the founder’s fifty thousand don’t finish the game for a regular player', () => {
    expect(mean(runs(1, 30, 53_000), (r) => r.dolls)).toBeLessThan(shelf * 0.9);
  });
});
