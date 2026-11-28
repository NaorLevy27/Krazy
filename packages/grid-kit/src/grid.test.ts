import { createRng } from '@krazy/game-sdk';
import { describe, expect, it } from 'vitest';
import { around, isHamiltonianPath, neighbors, randomHamiltonianPath } from './index';

describe('grid-kit', () => {
  const g = { rows: 4, cols: 5 };

  it('finds neighbors at edges and corners', () => {
    expect(neighbors(g, 0).sort()).toEqual([1, 5]);
    expect(around(g, 6)).toHaveLength(8);
    expect(around(g, 0)).toHaveLength(3);
  });

  it('builds valid, varied Hamiltonian paths', () => {
    for (const size of [{ rows: 5, cols: 5 }, { rows: 6, cols: 7 }, { rows: 8, cols: 8 }]) {
      const a = randomHamiltonianPath(size, createRng('a'));
      const b = randomHamiltonianPath(size, createRng('b'));
      expect(isHamiltonianPath(size, a)).toBe(true);
      expect(isHamiltonianPath(size, b)).toBe(true);
      expect(a).not.toEqual(b);
    }
  });
});
