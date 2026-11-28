import { createRng, DIFFICULTIES } from '@krazy/game-sdk';
import { describe, expect, it } from 'vitest';
import { CAPACITY, pourAmount, solve, waterSort } from './index';

describe('water sort', () => {
  it('pours a top run only onto a match or into an empty tube', () => {
    expect(pourAmount([1, 2, 2], [])).toBe(2);
    expect(pourAmount([1, 2, 2], [3])).toBe(0);
    expect(pourAmount([1, 2, 2], [2, 2, 2])).toBe(1);
    expect(pourAmount([], [1])).toBe(0);
  });

  it.each(DIFFICULTIES)('level %i: every generated puzzle is solvable', (d) => {
    const p = waterSort.generate(createRng(`w-${d}`), d);
    expect(p.tubes.flat()).toHaveLength(p.colors * CAPACITY);
    expect(solve(p.tubes)).not.toBeNull();
  });

  it('solves by hints', () => {
    const p = waterSort.generate(createRng('hints'), 3);
    let s = waterSort.createState(p);
    for (let m = waterSort.hint!(p, s), k = 0; m && k < 400; m = waterSort.hint!(p, s), k++) s = waterSort.applyMove(p, s, m);
    expect(waterSort.isSolved(p, s)).toBe(true);
  });
});
