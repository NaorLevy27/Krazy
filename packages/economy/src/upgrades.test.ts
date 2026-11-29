import { describe, expect, it } from 'vitest';
import { levelsFrom, upgradeId, upgradePrice, MAX_LEVEL } from './upgrades';
import { itemById, itemsIn, isChapterEarned, CHAPTERS } from './world';
import { inventory } from './city';

describe('upgrades', () => {
  it('prices grow with the level and scale with the building', () => {
    const cafe = itemById('cafe')!;
    const prices = [2, 3, 4, 5].map((l) => upgradePrice(cafe, l));
    expect(prices).toEqual([7, 14, 21, 28]);
    expect(upgradePrice(itemById('lamp')!, 2)).toBe(4);
  });

  it('reads levels from upgrade purchases, ids with colons included', () => {
    const p = 'cafe:abc12';
    const levels = levelsFrom([{ id: upgradeId(p, 2) }, { id: upgradeId(p, 3) }, { id: 'cafe:zz' }, { id: upgradeId(p, 9) }]);
    expect(levels.get(p)).toBe(MAX_LEVEL);
    expect(levels.get('cafe:zz')).toBeUndefined();
  });

  it('keeps upgrades and extras out of storage and out of stage unlocks', () => {
    expect(inventory([{ id: upgradeId('x', 2), itemId: upgradeId('x', 2) }], [])).toEqual([]);
    expect(itemsIn('street').some((i) => i.id === 'bench')).toBe(true);
    const square = CHAPTERS.find((c) => c.id === 'square')!;
    expect(isChapterEarned(square, new Set(['bench', 'bush', 'mailbox']))).toBe(false);
  });
});
