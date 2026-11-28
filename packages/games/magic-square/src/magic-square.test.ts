import { createRng, DIFFICULTIES } from '@krazy/game-sdk';
import { describe, expect, it } from 'vitest';
import { countSolutions, linearUnique, lines, magicSquare } from './index';

describe('magic square', () => {
  it.each(DIFFICULTIES)('level %i: a real magic square with one answer', (d) => {
    for (let i = 0; i < 3; i++) {
      const p = magicSquare.generate(createRng(`ms-${d}-${i}`), d);
      for (const l of lines(p.n)) expect(l.reduce((a, c) => a + p.solution[c]!, 0)).toBe(p.target);
      expect(new Set(p.solution).size).toBe(p.n * p.n);
      if (p.range) expect(countSolutions(p.n, p.values, p.target, p.givens)).toBe(1);
      else expect(linearUnique(p.n, p.target, p.givens)).toBe(true);
    }
  });

  it('typed numbers stay put, and hints solve it', () => {
    const p = magicSquare.generate(createRng('h'), 3);
    let s = magicSquare.createState(p);
    const open = p.givens.map((v, i) => (v === null ? i : -1)).filter((i) => i >= 0);
    s = magicSquare.applyMove(p, s, { kind: 'place', cell: open[0]!, value: 12 });
    s = magicSquare.applyMove(p, s, { kind: 'place', cell: open[1]!, value: 12 });
    expect(s.cells[open[0]!]).toBe(12);
    expect(magicSquare.isSolved(p, s)).toBe(false);
    for (let m = magicSquare.hint!(p, s); m; m = magicSquare.hint!(p, s)) s = magicSquare.applyMove(p, s, m);
    expect(magicSquare.isSolved(p, s)).toBe(true);
  });
});
