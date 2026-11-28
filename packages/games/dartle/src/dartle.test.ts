import { createRng, DIFFICULTIES } from '@krazy/game-sdk';
import { describe, expect, it } from 'vitest';
import { CATEGORIES, categoryOf, dartle, remaining, solutions } from './index';

describe('dartle', () => {
  it('no category repeats a name or a value', () => {
    for (const c of CATEGORIES) {
      expect(new Set(c.items.map(([n]) => n)).size).toBe(c.items.length);
      expect(new Set(c.items.map(([, v]) => v)).size).toBe(c.items.length);
    }
  });

  it('every dealt target can be hit', () => {
    for (const d of DIFFICULTIES)
      for (let i = 0; i < 20; i++) {
        const p = dartle.generate(createRng(`d${d}-${i}`), d);
        expect(solutions(categoryOf(p), p.target).length).toBeGreaterThan(0);
      }
  });

  it('a winning throw solves it; an overshoot bounces', () => {
    const p = dartle.generate(createRng('win'), 3);
    let s = dartle.createState(p);
    for (const name of solutions(categoryOf(p), p.target)[0]!) s = dartle.applyMove(p, s, { kind: 'throw', name });
    expect(dartle.isSolved(p, s)).toBe(true);
    const big = categoryOf(p).items.reduce((a, b) => (b[1] > a[1] ? b : a));
    const t = dartle.applyMove(p, dartle.createState(p), { kind: 'throw', name: big[0] });
    if (big[1] > p.target) expect(remaining(p, t).bounced).toEqual([true]);
  });
});
