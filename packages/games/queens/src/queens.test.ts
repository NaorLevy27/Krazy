import { createRng, DIFFICULTIES } from '@krazy/game-sdk';
import { describe, expect, it } from 'vitest';
import { conflicts, countSolutions, queens } from './index';

describe('queens', () => {
  it.each(DIFFICULTIES)('level %i: unique puzzles with full regions', (d) => {
    for (let i = 0; i < 6; i++) {
      const p = queens.generate(createRng(`q-${d}-${i}`), d);
      expect(new Set(p.regions).size).toBe(p.n);
      expect(countSolutions(p.n, p.regions, 3)).toBe(1);
      // the stored solution respects every rule
      const s = { ...queens.createState(p), marks: p.regions.map((_, i) => (p.solution[Math.floor(i / p.n)] === i % p.n ? 2 : 0)) as (0 | 2)[] };
      expect(conflicts(p, s).size).toBe(0);
      expect(queens.isSolved(p, s)).toBe(true);
    }
  });

  it('is deterministic per seed', () => {
    expect(queens.generate(createRng('same'), 3)).toEqual(queens.generate(createRng('same'), 3));
  });

  it('cycles empty → cross → queen and counts wrong queens', () => {
    const p = queens.generate(createRng('cycle'), 1);
    const wrongCell = p.solution[0] === 0 ? 1 : 0;
    let s = queens.createState(p);
    s = queens.applyMove(p, s, { kind: 'cycle', cell: wrongCell });
    expect(s.marks[wrongCell]).toBe(1);
    s = queens.applyMove(p, s, { kind: 'cycle', cell: wrongCell });
    expect(s.marks[wrongCell]).toBe(2);
    expect(s.mistakes).toBe(1);
  });

  it('flags touching queens', () => {
    const p = queens.generate(createRng('touch'), 2);
    let s = queens.createState(p);
    s = queens.applyMove(p, s, { kind: 'set', cell: 0, mark: 2 });
    s = queens.applyMove(p, s, { kind: 'set', cell: p.n + 1, mark: 2 });
    expect(conflicts(p, s).has(0)).toBe(true);
  });

  it('solves by hints', () => {
    const p = queens.generate(createRng('hints'), 4);
    let s = queens.createState(p);
    for (let m = queens.hint!(p, s); m; m = queens.hint!(p, s)) s = queens.applyMove(p, s, m);
    expect(queens.isSolved(p, s)).toBe(true);
    expect(queens.competition.progress(p, s)).toBe(1);
  });
});
