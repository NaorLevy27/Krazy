import { describe, expect, it } from 'vitest';
import { ANSWERS, COUNTRIES, findCountry } from './index';

describe('geo data', () => {
  it('has one entry per country, Hebrew names and shapes for answers', () => {
    expect(new Set(COUNTRIES.map((c) => c.id)).size).toBe(COUNTRIES.length);
    expect(new Set(COUNTRIES.map((c) => c.he)).size).toBe(COUNTRIES.length);
    expect(ANSWERS.length).toBeGreaterThan(150);
    for (const c of ANSWERS) expect(c.shape.startsWith('M'), c.en).toBe(true);
    expect(findCountry('יפן')?.en).toBe('Japan');
  });
});
