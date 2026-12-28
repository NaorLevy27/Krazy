import { describe, expect, it } from 'vitest';
import { prizeItem, WHEEL } from './wheel';
import { inventory } from './city';
import { isChapterEarned, CHAPTERS, ITEMS, PRIZE_ITEMS } from './world';

describe('wheel of fortune', () => {
  it('gives a little wood or stone, or a decoration, and never stars', () => {
    const total = WHEEL.reduce((n, w) => n + w.weight, 0);
    const mean = WHEEL.reduce((n, w) => n + (w.wood + w.stone) * w.weight, 0) / total;
    expect(mean).toBeGreaterThan(10);
    // Less than an hour and a half of a grown city's own making.
    expect(mean).toBeLessThan(25);
    for (const w of WHEEL) expect(w).not.toHaveProperty('stars');
    for (const w of WHEEL) expect(w.item || w.wood + w.stone > 0).toBe(true);
  });

  it('gives a decoration she lacks first', () => {
    const owned = new Set(PRIZE_ITEMS.slice(0, 3).map((i) => i.id));
    expect(prizeItem(owned, 0.7)).toBe(PRIZE_ITEMS[3]!.id);
  });

  it('keeps prizes out of the shop list and the stage unlocks', () => {
    for (const p of PRIZE_ITEMS) expect(ITEMS.some((i) => i.id === p.id)).toBe(false);
    const owned = new Set(PRIZE_ITEMS.map((i) => i.id));
    expect(isChapterEarned(CHAPTERS.find((c) => c.id === 'square')!, owned)).toBe(false);
  });

  it('stores won decorations but never spins or land', () => {
    const left = inventory(
      [
        { id: 'a', itemId: 'statue' },
        { id: 'b', itemId: 'spin:x' },
        { id: 'c', itemId: 'land:1' },
      ],
      [],
    );
    expect(left.map((p) => p.id)).toEqual(['a']);
  });
});
