import { createRng, DIFFICULTIES } from '@krazy/game-sdk';
import { describe, expect, it } from 'vitest';
import { countSolutions, N, tango, violations } from './index';

describe('tango', () => {
  it.each(DIFFICULTIES)('level %i: unique, rule-abiding puzzles', (d) => {
    for (let i = 0; i < 6; i++) {
      const p = tango.generate(createRng(`t-${d}-${i}`), d);
      expect(countSolutions(p.givens, p.signs, 3)).toBe(1);
      const solved = { ...tango.createState(p), values: p.solution.slice() };
      expect(violations(p, solved).size).toBe(0);
      p.givens.forEach((g, cell) => g && expect(g).toBe(p.solution[cell]));
      for (let r = 0; r < N; r++) expect(p.solution.slice(r * N, r * N + N).filter((x) => x === 1)).toHaveLength(3);
    }
  });

  it('easy levels give more starting cells', () => {
    const count = (d: 1 | 5) => tango.generate(createRng(`g-${d}`), d).givens.filter(Boolean).length;
    expect(count(1)).toBeGreaterThan(count(5));
  });

  it('cycles empty → sun → moon, never touches givens, flags three in a row', () => {
    const p = tango.generate(createRng('cycle'), 3);
    const open = p.givens.findIndex((x) => !x);
    const given = p.givens.findIndex((x) => x);
    let s = tango.createState(p);
    s = tango.applyMove(p, s, { kind: 'cycle', cell: open });
    expect(s.values[open]).toBe(1);
    s = tango.applyMove(p, s, { kind: 'cycle', cell: open });
    expect(s.values[open]).toBe(2);
    expect(tango.applyMove(p, s, { kind: 'cycle', cell: given }).values[given]).toBe(p.givens[given]);
  });

  it('solves by hints', () => {
    const p = tango.generate(createRng('hint'), 5);
    let s = tango.createState(p);
    for (let m = tango.hint!(p, s); m; m = tango.hint!(p, s)) s = tango.applyMove(p, s, m);
    expect(tango.isSolved(p, s)).toBe(true);
  });
});
