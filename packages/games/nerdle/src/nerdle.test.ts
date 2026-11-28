import { createRng, DIFFICULTIES } from '@krazy/game-sdk';
import { describe, expect, it } from 'vitest';
import { isValidEquation, nerdle } from './index';

const enter = (p: Parameters<typeof nerdle.applyMove>[0], s: Parameters<typeof nerdle.applyMove>[1], eq: string) => {
  let st = s;
  for (const ch of eq) st = nerdle.applyMove(p, st, { kind: 'type', symbol: ch });
  return nerdle.applyMove(p, st, { kind: 'submit' });
};

describe('nerdle', () => {
  it('checks equations properly', () => {
    expect(isValidEquation('12+35=47')).toBe(true);
    expect(isValidEquation('2*3+4=10')).toBe(true); // precedence: 6+4
    expect(isValidEquation('12+35=48')).toBe(false);
    expect(isValidEquation('01+35=36')).toBe(false); // leading zero
    expect(isValidEquation('7/2+1=4.')).toBe(false);
    expect(isValidEquation('9/2*2=09')).toBe(false);
    expect(isValidEquation('12=12+00')).toBe(false);
  });

  it.each(DIFFICULTIES)('level %i: generates true 8-symbol equations', (d) => {
    for (let i = 0; i < 20; i++) {
      const p = nerdle.generate(createRng(`n-${d}-${i}`), d);
      expect(p.answer).toHaveLength(8);
      expect(isValidEquation(p.answer)).toBe(true);
    }
  });

  it('rejects false equations without spending a guess, and wins on the answer', () => {
    const p = { answer: '12+35=47', maxGuesses: 6, difficulty: 1 as const };
    let s = enter(p, nerdle.createState(p), '12+35=48');
    expect(s.error).toBe('invalid');
    expect(s.guesses).toHaveLength(0);
    s = enter(p, nerdle.createState(p), '21+26=47');
    expect(s.marks[0]![2]).toBe('correct');
    s = enter(p, s, '12+35=47');
    expect(nerdle.isSolved(p, s)).toBe(true);
    expect(nerdle.competition.result(p, s, 1).attempts).toBe(2);
  });
});
