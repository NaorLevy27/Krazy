import { createRng } from '@krazy/game-sdk';
import { describe, expect, it } from 'vitest';
import { ARCADE_PLAYERS, simulateArcade, type ArcadeRun } from './arcadeSim';
import { dealPile, HALLS, holdChance, ON_TARGET, pull, RARITY_ORDER, SET, SURE, untilSure } from './claw';
import { cityStars, coinsForPuzzle, inCoins, refund } from './coins';

describe('coins', () => {
  it('an old record is a hundred a star, a new one says its coins', () => {
    expect(inCoins({ stars: 6 })).toBe(600);
    expect(inCoins({ price: 45 })).toBe(4500);
    expect(inCoins({ coins: 400, price: 0 })).toBe(400);
    expect(coinsForPuzzle(3, 5)).toBe(1500);
  });
  it('the city is paid back in full; clothes and packs stay, so they are not', () => {
    const bought = [{ itemId: 'mill', price: 40 }, { itemId: 'lamp', price: 5 }, { itemId: 'wear:crown', price: 40 }, { itemId: 'pack:gold', price: 110 }, { itemId: 'claw', price: 0, coins: 400 }];
    expect(cityStars(bought)).toBe(45);
    expect(refund(bought, null)).toEqual({ coins: 4500, stock: 0, founder: false });
    expect(refund([{ itemId: 'hall', price: 100 }], { wood: 10, stone: 5, levels: {} })).toEqual({ coins: 10_000, stock: 15, founder: true });
  });
});

describe('the claw', () => {
  it('better aim and more misses never make it worse, and it always holds in the end', () => {
    for (const r of RARITY_ORDER) {
      for (let m = 0; m < SURE[r]; m++) {
        expect(holdChance(r, 1, m)).toBeGreaterThanOrEqual(holdChance(r, 0.5, m));
        expect(holdChance(r, 0.8, m + 1)).toBeGreaterThanOrEqual(holdChance(r, 0.8, m));
      }
      expect(holdChance(r, ON_TARGET, SURE[r] - 1)).toBe(1);
      expect(untilSure(r, SURE[r] - 1)).toBe(1);
    }
  });
  it('beside the doll it closes on air, and a first try of a new player always holds', () => {
    expect(pull('common', 0.1, 99, () => 0)).toBe('air');
    expect(pull('legendary', 0.4, 0, () => 0.999, true)).toBe('hold');
  });
  it('a legendary doll is always in sight', () => {
    const rng = createRng('pile');
    for (let i = 0; i < 100; i++) expect(dealPile(() => rng.next())).toContain(SET.indexOf('legendary'));
  });
});

describe('thirty days in the arcade', () => {
  const mean = (p: (typeof ARCADE_PLAYERS)[number], f: (r: ArcadeRun) => number) => Array.from({ length: 80 }, (_, i) => f(simulateArcade(p, `t${i}`))).reduce((a, b) => a + b, 0) / 80;
  const share = (r: ArcadeRun) => r.left / Object.values(r.earned).reduce((a, b) => a + b, 0);
  const [casual, regular, active] = ARCADE_PLAYERS as readonly [(typeof ARCADE_PLAYERS)[number], (typeof ARCADE_PLAYERS)[number], (typeof ARCADE_PLAYERS)[number]];
  it('coins don’t pile up, and nobody runs out of dolls to chase', () => {
    for (const p of ARCADE_PLAYERS) expect(mean(p, share), p.name).toBeLessThan(0.25);
    const all = HALLS.reduce((n, h) => n + h.machines.length, 0) * SET.length;
    expect(mean(active, (r) => r.dolls)).toBeLessThan(all * 0.95);
    expect(mean(regular, (r) => r.dolls)).toBeLessThan(all * 0.8);
  });
  it('even someone who plays ten times a week fills a good part of a set', () => {
    expect(mean(casual, (r) => r.dolls)).toBeGreaterThan(7);
    expect(mean(casual, (r) => r.caught / r.pulls)).toBeGreaterThan(0.25);
  });
});
