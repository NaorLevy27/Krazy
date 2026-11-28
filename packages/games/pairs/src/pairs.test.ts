import { createRng, DIFFICULTIES } from '@krazy/game-sdk';
import { describe, expect, it } from 'vitest';
import { pairs } from './index';

describe('pairs', () => {
  it.each(DIFFICULTIES)('level %i: every symbol twice', (d) => {
    const p = pairs.generate(createRng(`p${d}`), d);
    const count = new Map<string, number>();
    p.cards.forEach((c) => count.set(c, (count.get(c) ?? 0) + 1));
    expect([...count.values()].every((n) => n === 2)).toBe(true);
    expect(p.cards).toHaveLength(p.rows * p.cols);
  });

  it('matches, misses, and only counts a miss you could have avoided', () => {
    const p = pairs.generate(createRng('play'), 1);
    const a = 0, twin = p.cards.findIndex((c, i) => i !== a && c === p.cards[a]);
    const other = p.cards.findIndex((c, i) => i !== a && c !== p.cards[a]);
    let s = pairs.createState(p);
    s = pairs.applyMove(p, s, { kind: 'flip', cell: a });
    s = pairs.applyMove(p, s, { kind: 'flip', cell: other });
    expect(s.mistakes).toBe(0);
    s = pairs.applyMove(p, s, { kind: 'flip', cell: a });
    s = pairs.applyMove(p, s, { kind: 'flip', cell: twin });
    expect(s.matched).toEqual([a, twin]);
    for (let m = pairs.hint!(p, s); m; m = pairs.hint!(p, s)) s = pairs.applyMove(p, s, m);
    expect(pairs.isSolved(p, s)).toBe(true);
  });
});
