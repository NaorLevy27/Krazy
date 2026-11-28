import { createRng, DIFFICULTIES } from '@krazy/game-sdk';
import { describe, expect, it } from 'vitest';
import { connectedTiles, loops, rotate, N, E, S, W } from './index';

describe('loops', () => {
  it('rotates masks clockwise', () => {
    expect(rotate(N, 1)).toBe(E);
    expect(rotate(N | E, 1)).toBe(E | S);
    expect(rotate(W, 1)).toBe(N);
    expect(rotate(N | S, 2)).toBe(N | S);
  });

  it.each(DIFFICULTIES)('level %i: starts scrambled, has no blank tiles, and the solution connects', (d) => {
    const p = loops.generate(createRng(`l-${d}`), d);
    expect(p.tiles.every((m) => m > 0)).toBe(true);
    const start = loops.createState(p);
    expect(loops.isSolved(p, start)).toBe(false);
    const solved = { ...start, turns: p.tiles.map(() => 0) };
    expect(connectedTiles(p, solved).every(Boolean)).toBe(true);
  });

  it('solves by hints', () => {
    const p = loops.generate(createRng('hints'), 4);
    let s = loops.createState(p);
    for (let m = loops.hint!(p, s), k = 0; m && k < 200; m = loops.hint!(p, s), k++) s = loops.applyMove(p, s, m);
    expect(loops.isSolved(p, s)).toBe(true);
  });
});
