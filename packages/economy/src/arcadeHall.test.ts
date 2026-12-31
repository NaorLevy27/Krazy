import { createRng } from '@krazy/game-sdk';
import { describe, expect, it } from 'vitest';
import { ARCADE_PLAYERS, simulateArcade, type ArcadeRun } from './arcadeSim';
import { familiesAt, NEED, needFor, NO_DOUBLES, openBox, poolOf, pull, PULL_PRICE, pullPrice, rarityOf, refillAt, seasonAt, SEASONS, STOCK_BOXES, TIGHT_AFTER, WONDERFUL_IN, type Target } from './claw';
import { capsuleItem, stockOf } from './krazyks';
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
  it('a better grip is never worse, and after three tries with nothing it holds whatever it touches', () => {
    for (const t of Object.keys(NEED) as Target[]) {
      expect(pull(t, 1, 0)).toBe('hold');
      expect(pull(t, NEED[t] - 0.01, 0)).toBe('slip');
      for (let m = 0; m < TIGHT_AFTER; m++) expect(needFor(t, m + 1)).toBeLessThan(needFor(t, m));
      expect(pull(t, 0.05, TIGHT_AFTER)).toBe('hold');
      expect(pull(t, 0, TIGHT_AFTER)).toBe('air');
    }
    expect(pull('legendary', 0.05, 0, true)).toBe('hold');
  });
  it('the stock is the same for everyone, runs out, and is filled every three hours', () => {
    const at = Date.UTC(2027, 0, 5, 9, 10), buy = (...ids: string[]) => ids.map((itemId, i) => ({ itemId, at: at + i }));
    const full = stockOf([], at);
    expect(full.boxes).toBe(STOCK_BOXES);
    expect(stockOf([], at + 3_600_000)).toEqual(full);
    const some = buy('claw:s1:hold', 'krazyk:s1:0', 'claw:s1:slip', 'claw:s1:hold:free', capsuleItem(1), 'claw:s1:hold:night');
    expect(stockOf(some, at).boxes).toBe(STOCK_BOXES - 1);
    expect(stockOf(some, at).capsules.map((c) => c.slot)).toEqual([0, 2]);
    expect(stockOf(some, refillAt(at)).boxes).toBe(STOCK_BOXES);
    expect(refillAt(at) - at).toBeLessThanOrEqual(3 * 3_600_000);
  });
  it('a box never holds a legendary one, the first are never doubles, and a wonderful one comes in time', () => {
    const rng = createRng('box'), pool = poolOf(familiesAt(1, Date.UTC(2027, 0, 1)));
    expect(new Set(pool).size).toBe(28);
    for (let run = 0; run < 200; run++) {
      const mine = new Set<string>();
      let dry = 0;
      for (let n = 0; n < 40; n++) {
        const k = openBox(pool, mine, dry, () => rng.next()), r = rarityOf(Number(k.split(':')[1]));
        expect(pool).toContain(k);
        expect(r).not.toBe('legendary');
        if (mine.size < NO_DOUBLES) expect(mine.has(k)).toBe(false);
        mine.add(k);
        dry = r === 'wonderful' ? 0 : dry + 1;
        expect(dry).toBeLessThan(WONDERFUL_IN);
      }
    }
  });
  it('more join as heat grows, and nobody who was in it leaves but the guests of the season', () => {
    const at = Date.UTC(2027, 0, 1);
    for (const l of [18, 60]) expect(familiesAt(l, at)).toEqual(expect.arrayContaining([...familiesAt(l - 1, at)])), expect(familiesAt(l, at).length).toBeGreaterThan(familiesAt(l - 1, at).length);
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
  const shelf = poolOf(familiesAt(250, Date.UTC(2026, 11, 29))).length;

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
    expect(mean(active, (r) => r.dolls)).toBeLessThan(shelf * 0.95);
    expect(mean(active, (r) => r.left / r.earned)).toBeLessThan(0.15);
    for (const i of [0, 1, 2]) expect(mean(runs(i), (r) => (r.spent.packs + r.spent.shop + r.spent.shine) / r.earned)).toBeGreaterThan(0.25);
  });
  it('the founder’s fifty thousand don’t finish the game for a regular player', () => {
    expect(mean(runs(1, 30, 53_000), (r) => r.dolls)).toBeLessThan(shelf * 0.9);
  });
});

describe('what a try costs', () => {
  it('half after a slip, and never more than a short game or two bring', () => {
    expect(pullPrice(0)).toBe(PULL_PRICE);
    expect(pullPrice(1)).toBe(PULL_PRICE / 2);
    expect(pullPrice(3)).toBe(PULL_PRICE / 2);
    expect(PULL_PRICE).toBeLessThanOrEqual(800);
  });
});
