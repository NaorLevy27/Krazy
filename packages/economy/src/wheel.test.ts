import { describe, expect, it } from 'vitest';
import { expectedStars, prizeItem, sliceFor, SPIN_PRICE, WHEEL } from './wheel';
import { inventory } from './city';
import { isChapterEarned, CHAPTERS, ITEMS, PRIZE_ITEMS } from './world';

describe('wheel of fortune', () => {
  it('pays back less than a spin costs, on average', () => {
    expect(expectedStars()).toBeLessThan(SPIN_PRICE);
    expect(expectedStars()).toBeGreaterThan(SPIN_PRICE / 2);
  });

  it('maps every roll to a slice, edges included', () => {
    expect(sliceFor(0)).toBe(0);
    expect(sliceFor(0.999999)).toBe(WHEEL.length - 1);
    const hits = new Set(Array.from({ length: 1000 }, (_, i) => sliceFor(i / 1000)));
    expect(hits.size).toBe(WHEEL.length);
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
