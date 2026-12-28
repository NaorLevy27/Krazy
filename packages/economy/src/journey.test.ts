import { describe, expect, it } from 'vitest';
import { spentFor } from './journey';
import { balance } from './wallet';

const p = (id: string, price: number) => ({ id, itemId: id, price, at: 1 });

describe('stars from the old journey', () => {
  it('counts what was built, and gives back what never opened', () => {
    const all = [p('invest:j-house:a', 20), p('built:j-house', 0), p('invest:j-cafe:b', 12), p('tree:x', 6)];
    expect(spentFor(all).map((x) => x.id)).toEqual(['invest:j-house:a', 'built:j-house', 'tree:x']);
    expect(balance([{ seed: 'free:1', gameId: 'sudoku', solved: true, stars: 100 }], all, 3)).toBe(74);
  });
});
