import { createRng } from '@krazy/game-sdk';
import { describe, expect, it } from 'vitest';
import { current, glance, LIVES } from './index';

describe('glance', () => {
  it('advances on a full pattern, loses a life on a wrong square', () => {
    const p = glance.generate(createRng('g'), 3);
    let s = glance.createState(p);
    for (const c of current(p, s)) s = glance.applyMove(p, s, { kind: 'tap', cell: c });
    expect(s.round).toBe(1);
    const wrong = Array.from({ length: p.size * p.size }, (_, i) => i).find((i) => !current(p, s).includes(i))!;
    s = glance.applyMove(p, s, { kind: 'tap', cell: wrong });
    expect(s.lives).toBe(LIVES - 1);
    expect(s.attempt).toBe(1);
    for (let m = glance.hint!(p, s); m; m = glance.hint!(p, s)) s = glance.applyMove(p, s, m);
    expect(glance.isSolved(p, s)).toBe(true);
  });
});
