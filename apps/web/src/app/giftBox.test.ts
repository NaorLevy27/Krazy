import { describe, expect, it } from 'vitest';
import { gotItem, wearId, WEAR as ALL } from '@krazy/economy';
import { isThing, presents } from './giftBox';

describe('the library of gifts', () => {
  const WEAR = ALL[0]!.id;
  const key = 's1:2';
  it('holds a friend’s gift and the game’s prizes, the newest first, and nothing that was bought or won', () => {
    const list = presents(
      [{ itemId: gotItem(key, 'g1'), at: 5 }, { itemId: 'gave:' + key + ':g2', at: 6 }, { itemId: wearId(WEAR), at: 9 }, { id: 'drop:1:t', itemId: 'won:drop:3', at: 9 }, { itemId: 'krazyk:' + key, at: 7 }],
      [{ id: 'drop:1', stars: 0, coins: 40, at: 9, reason: 'drop' }, { id: 'mastery:x', stars: 1, at: 9, reason: 'mastery' }, { id: 'heat:2', stars: 2, at: 1, reason: 'heat' }, { id: 'duel:x', stars: 9, at: 8, reason: 'duel' }],
      100,
    );
    expect(list.map((p) => p.id)).toEqual(['drop:1', 'mastery:x', gotItem(key, 'g1'), 'heat:2']);
    expect(list[0]).toMatchObject({ from: 'prize', wear: [WEAR], coins: 115 });
    expect(list[2]).toMatchObject({ from: 'friend', gift: 'g1', krazyks: [key] });
    expect(list[1]!.wear).toEqual([]);
    expect(list[3]).toMatchObject({ coins: 200 });
    expect(list.filter(isThing)).toHaveLength(2);
  });
});
