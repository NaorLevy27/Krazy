import { createRng } from '@krazy/game-sdk';
import { describe, expect, it } from 'vitest';
import { WEAR } from './avatar';
import { PULL_PRICE } from './claw';
import { goodRarity, ROOM_GOODS, roomItem, SOLD_GOODS } from './dolls';
import { BOX_COINS, BOX_KIND, BOX_ODDS, counterWear, openBall, openGold, openLoot } from './loot';

describe('what a box holds', () => {
  const rng = createRng('loot'), rand = () => rng.next();
  it('comes by the odds that are written on the machine, and is always exactly one thing', () => {
    const n = 20_000, seen: Record<string, number> = {};
    for (let i = 0; i < n; i++) {
      const l = openLoot(new Set(), new Set(), rand);
      expect([l.wear, l.piece, l.coins || null].filter(Boolean)).toHaveLength(1);
      seen[l.rarity] = (seen[l.rarity] ?? 0) + 1;
      expect(l.wear?.arcade ?? false).toBe(false);
      // What is simple is in the shop, and never here.
      expect(l.wear?.rarity).not.toBe('common');
      if (l.piece) expect(goodRarity(l.piece)).not.toBe('common');
      expect(l.coins > 0).toBe(l.rarity === 'common');
    }
    for (const [r, p] of Object.entries(BOX_ODDS)) expect(Math.abs(((seen[r] ?? 0) / n) * 100 - p)).toBeLessThan(1.5);
    expect(Object.values(BOX_ODDS).reduce((a, b) => a + b)).toBe(100);
    expect(Object.values(BOX_KIND).reduce((a, b) => a + b)).toBe(100);
  });
  it('is never something owned, and with everything owned it is coins, less than a try costs', () => {
    const owned = new Set(WEAR.map((w) => w.id)), things = new Set(ROOM_GOODS.map((g) => roomItem(g.kind, g.id)));
    for (let i = 0; i < 200; i++) expect(openLoot(owned, things, rand).coins).toBeGreaterThan(0);
    expect(Object.entries(BOX_ODDS).reduce((n, [r, p]) => n + (p / 100) * BOX_COINS[r as 'common'], 0)).toBeLessThan(PULL_PRICE);
    expect(openGold(owned, things, rand).coins).toBeGreaterThan(0);
    expect(openGold(new Set(), new Set(), rand).wear?.rarity).toBe('legendary');
    expect(openBall('epic', owned, things, rand)).toMatchObject({ wear: null, coins: BOX_COINS.epic });
  });
  it('the counter has nothing that is only earned, and nothing rare', () => {
    expect(counterWear(new Set()).every((w) => w.rarity === 'common')).toBe(true);
    expect(SOLD_GOODS().length).toBeGreaterThan(5);
    expect(SOLD_GOODS().every((g) => goodRarity(g) === 'common')).toBe(true);
    expect(counterWear(new Set()).some((w) => w.arcade)).toBe(false);
  });
});
