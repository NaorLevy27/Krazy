import { describe, expect, it } from 'vitest';
import { wearId, WEAR as ALL } from '@krazy/economy';
import { isThing, presents } from './giftBox';

describe('the library of gifts', () => {
  const WEAR = ALL[0]!.id;
  it('holds the game’s prizes, the newest first, and nothing that was bought or won, nor the characters that left', () => {
    const list = presents(
      [{ itemId: 'got:s1:2:g1', at: 5 }, { itemId: wearId(WEAR), at: 9 }, { id: 'drop:1:t', itemId: 'won:drop:3', at: 9 }, { itemId: 'krazyk:s1:2', at: 7 }],
      [{ id: 'heat:2', stars: 2, at: 1, reason: 'heat' }, { id: 'mastery:zip:gold', stars: 0, coins: 5, at: 9, reason: 'mastery' }, { id: 'drop:1', stars: 0, coins: 40, at: 9, reason: 'drop' }, { id: 'duel:x', stars: 9, at: 8, reason: 'duel' }],
      100,
    );
    expect(list.map((p) => p.id)).toEqual(['mastery:zip:gold', 'drop:1', 'heat:2']);
    expect(list[1]).toMatchObject({ wear: [WEAR], tickets: 3, coins: 40 });
    expect(list[2]).toMatchObject({ coins: 200 });
    expect(list.filter(isThing)).toHaveLength(1);
  });
});
