import { describe, expect, it } from 'vitest';
import { cityLevel, cityXp, xpForLevel } from './progress';

describe('city level', () => {
  it('counts stars put into the city, not palettes or spins', () => {
    expect(cityXp([{ itemId: 'cafe', price: 14 }, { itemId: 'land:1', price: 20 }, { itemId: 'up:cafe:1:2', price: 7 }, { itemId: 'palette:mint', price: 40 }, { itemId: 'spin:free:x', price: 0 }], 2)).toBe(14 + 20 + 7 + 40);
  });

  it('climbs level by level', () => {
    expect(cityLevel(0).level).toBe(1);
    expect(cityLevel(59).level).toBe(1);
    expect(cityLevel(60).level).toBe(2);
    expect(cityLevel(xpForLevel(5)).level).toBe(5);
    const l = cityLevel(120);
    expect(l.progress).toBeCloseTo(0.5);
  });
});
