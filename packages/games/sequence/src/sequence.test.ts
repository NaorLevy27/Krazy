import { createRng } from '@krazy/game-sdk';
import { describe, expect, it } from 'vitest';
import { LIVES, sequence } from './index';

describe('sequence', () => {
  it('grows by one each round and ends after three misses', () => {
    const p = sequence.generate(createRng('s'), 2);
    let s = sequence.createState(p);
    for (let k = 0; k < p.start; k++) s = sequence.applyMove(p, s, { kind: 'press', pad: p.steps[k]! });
    expect(s.length).toBe(p.start + 1);
    for (let k = 0; k < LIVES; k++) s = sequence.applyMove(p, s, { kind: 'press', pad: (p.steps[0]! + 1) % p.pads });
    expect(sequence.isOver!(p, s)).toBe(true);
  });

  it('solves by hints', () => {
    const p = sequence.generate(createRng('h'), 4);
    let s = sequence.createState(p);
    for (let m = sequence.hint!(p, s); m; m = sequence.hint!(p, s)) s = sequence.applyMove(p, s, m);
    expect(sequence.isSolved(p, s)).toBe(true);
  });
});
