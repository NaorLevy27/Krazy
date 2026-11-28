import { createRng } from '@krazy/game-sdk';
import { describe, expect, it } from 'vitest';
import { magnitudle, points, QUESTIONS, question, ROUND, verdict } from './index';

describe('magnitudle', () => {
  it('every question has a positive answer and a unit', () => {
    for (const [q, a, u] of QUESTIONS) expect(q.endsWith('?') && a > 0 && u.length > 0).toBe(true);
  });

  it('scores by order of magnitude', () => {
    const p = magnitudle.generate(createRng('m'), 3);
    const a = question(p, 0)[1];
    expect(points(p, 0, a)).toBe(100);
    expect(points(p, 0, a * 10)).toBeLessThan(40);
    expect(points(p, 0, a * 1000)).toBe(0);
    expect(verdict(100, 300)).toBe('פי 3 יותר מדי');
  });

  it('a round is five guesses; exact guesses win', () => {
    const p = magnitudle.generate(createRng('m2'), 5);
    let s = magnitudle.createState(p);
    for (let k = 0; k < ROUND; k++) s = magnitudle.applyMove(p, s, { kind: 'guess', value: question(p, k)[1] });
    expect(magnitudle.isOver!(p, s)).toBe(true);
    expect(magnitudle.isSolved(p, s)).toBe(true);
  });
});
