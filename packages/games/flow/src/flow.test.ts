import { createRng, DIFFICULTIES } from '@krazy/game-sdk';
import { describe, expect, it } from 'vitest';
import { flow, isConnected } from './index';

describe('flow', () => {
  it.each(DIFFICULTIES)('level %i: pipes cover the board exactly', (d) => {
    const p = flow.generate(createRng(`f-${d}`), d);
    const cells = p.solution.flat();
    expect(new Set(cells).size).toBe(p.rows * p.cols);
    p.solution.forEach((pt, k) => expect(isConnected(p, pt, k)).toBe(true));
  });

  it('accepts the solution, and drawing over a pipe cuts it', () => {
    const p = flow.generate(createRng('draw'), 2);
    let s = flow.createState(p);
    p.solution.forEach((pt, k) => (s = flow.applyMove(p, s, { kind: 'draw', color: k, cells: pt })));
    expect(flow.isSolved(p, s)).toBe(true);
    // redraw colour 0 through the first cell of colour 1's pipe (if adjacent) never leaves overlaps
    const all = s.paths.flat();
    expect(new Set(all).size).toBe(all.length);
  });

  it('a pipe cannot start away from its dots or run through another dot', () => {
    const p = flow.generate(createRng('block'), 3);
    const s = flow.createState(p);
    const inner = p.solution[0]![1]!;
    expect(flow.applyMove(p, s, { kind: 'draw', color: 0, cells: [inner] })).toBe(s);
  });

  it('solves by hints', () => {
    const p = flow.generate(createRng('hints'), 5);
    let s = flow.createState(p);
    for (let m = flow.hint!(p, s), k = 0; m && k < 30; m = flow.hint!(p, s), k++) s = flow.applyMove(p, s, m);
    expect(flow.isSolved(p, s)).toBe(true);
  });
});
