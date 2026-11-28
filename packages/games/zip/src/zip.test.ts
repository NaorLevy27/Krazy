import { createRng, DIFFICULTIES } from '@krazy/game-sdk';
import { isHamiltonianPath } from '@krazy/grid-kit';
import { describe, expect, it } from 'vitest';
import { zip } from './index';

describe('zip', () => {
  it.each(DIFFICULTIES)('level %i: dots lie on a full path, in order', (d) => {
    const p = zip.generate(createRng(`z-${d}`), d);
    expect(isHamiltonianPath({ rows: p.rows, cols: p.cols }, p.solution)).toBe(true);
    const idx = p.checkpoints.map((c) => p.solution.indexOf(c));
    expect(idx[0]).toBe(0);
    expect(idx[idx.length - 1]).toBe(p.solution.length - 1);
    expect([...idx].sort((a, b) => a - b)).toEqual(idx);
  });

  it('accepts the solution drawn cell by cell', () => {
    const p = zip.generate(createRng('draw'), 3);
    let s = zip.createState(p);
    for (const cell of p.solution) s = zip.applyMove(p, s, { kind: 'to', cell });
    expect(zip.isSolved(p, s)).toBe(true);
  });

  it('starts only at dot 1, refuses dots out of order, and backtracks', () => {
    const p = zip.generate(createRng('rules'), 2);
    let s = zip.createState(p);
    expect(zip.applyMove(p, s, { kind: 'to', cell: p.solution[1]! }).path).toEqual([]);
    s = zip.applyMove(p, s, { kind: 'to', cell: p.solution[0]! });
    s = zip.applyMove(p, s, { kind: 'to', cell: p.solution[1]! });
    s = zip.applyMove(p, s, { kind: 'to', cell: p.solution[2]! });
    s = zip.applyMove(p, s, { kind: 'to', cell: p.solution[1]! });
    expect(s.path).toEqual(p.solution.slice(0, 2));
  });

  it('solves by hints', () => {
    const p = zip.generate(createRng('hints'), 5);
    let s = zip.createState(p);
    for (let m = zip.hint!(p, s), k = 0; m && k < 200; m = zip.hint!(p, s), k++) s = zip.applyMove(p, s, m);
    expect(zip.isSolved(p, s)).toBe(true);
  });
});
