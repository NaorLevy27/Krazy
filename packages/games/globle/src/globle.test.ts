import { findCountry } from '@krazy/geo';
import { describe, expect, it } from 'vitest';
import { closenessKm, globle } from './index';

describe('globle', () => {
  it('neighbours are touching and far countries are far', () => {
    const p = { answer: findCountry('צרפת')!.id, difficulty: 1 as const };
    expect(closenessKm(p, findCountry('ספרד')!.id)).toBe(0);
    expect(closenessKm(p, findCountry('יפן')!.id)).toBeGreaterThan(7000);
  });

  it('hints walk towards the answer', () => {
    const p = { answer: findCountry('ברזיל')!.id, difficulty: 1 as const };
    let s = globle.createState(p);
    s = globle.applyMove(p, s, { kind: 'hint' });
    expect(closenessKm(p, s.guesses[0]!)).toBe(0);
  });
});
