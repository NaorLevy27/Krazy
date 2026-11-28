import { createRng, DIFFICULTIES } from '@krazy/game-sdk';
import { describe, expect, it } from 'vitest';
import { cluesOf, lineSolve, nonogram } from './index';

describe('nonogram', () => {
  it('reads clues from a line', () => {
    expect(cluesOf([1, 1, 0, 1, 0, 0, 1, 1, 1])).toEqual([2, 1, 3]);
    expect(cluesOf([0, 0, 0])).toEqual([0]);
  });

  it.each(DIFFICULTIES)('level %i: line logic alone recovers the image', (d) => {
    for (let i = 0; i < 4; i++) {
      const p = nonogram.generate(createRng(`nono-${d}-${i}`), d);
      expect(lineSolve(p.rows, p.cols, p.rowClues, p.colClues)).toEqual([...p.solution]);
    }
  });

  it('turns a wrong shade into a cross and counts it', () => {
    const p = nonogram.generate(createRng('wrong'), 2);
    const empty = p.solution.findIndex((v) => v === 0);
    const s = nonogram.applyMove(p, nonogram.createState(p), { kind: 'set', cell: empty, value: 1 });
    expect(s.cells[empty]).toBe(2);
    expect(s.mistakes).toBe(1);
  });

  it('solves by hints', () => {
    const p = nonogram.generate(createRng('hint'), 3);
    let s = nonogram.createState(p);
    for (let m = nonogram.hint!(p, s); m; m = nonogram.hint!(p, s)) s = nonogram.applyMove(p, s, m);
    expect(nonogram.isSolved(p, s)).toBe(true);
  });
});
