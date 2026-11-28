import { describe, expect, it } from 'vitest';
import { compareBy, createRng, dailySeed, localDay, type GameResult } from './index';

const base: GameResult = { solved: true, timeMs: 60_000, moves: 40, mistakes: 0, hintsUsed: 0 };

describe('rng', () => {
  it('is deterministic for the same seed', () => {
    const a = createRng('krazy');
    const b = createRng('krazy');
    expect(Array.from({ length: 20 }, () => a.next())).toEqual(Array.from({ length: 20 }, () => b.next()));
  });

  it('differs across seeds', () => {
    expect(createRng('a').next()).not.toEqual(createRng('b').next());
  });

  it('keeps int() inside its bounds', () => {
    const rng = createRng('bounds');
    for (let i = 0; i < 5_000; i++) {
      const v = rng.int(3, 7);
      expect(v).toBeGreaterThanOrEqual(3);
      expect(v).toBeLessThanOrEqual(7);
    }
  });

  it('shuffle is a permutation and leaves the input untouched', () => {
    const input = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    const out = createRng('shuffle').shuffle(input);
    expect([...out].sort()).toEqual(input);
    expect(input).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it('fork does not disturb the parent stream', () => {
    const a = createRng('p');
    const b = createRng('p');
    a.fork('child').next();
    expect(a.next()).toEqual(b.next());
  });
});

describe('seed', () => {
  it('formats the local day', () => {
    expect(localDay(new Date(2026, 11, 28, 23, 59))).toBe('2026-12-28');
  });

  it('gives both players the same daily seed', () => {
    const day = new Date(2026, 11, 28, 9);
    expect(dailySeed('sudoku', 3, day)).toBe(dailySeed('sudoku', 3, new Date(2026, 11, 28, 21)));
  });
});

describe('competition', () => {
  it('first-to-solve: solved beats unsolved, then faster wins', () => {
    const cmp = compareBy['first-to-solve'];
    expect(cmp(base, { ...base, solved: false })).toBe(-1);
    expect(cmp(base, { ...base, timeMs: 50_000 })).toBe(1);
    expect(cmp(base, { ...base, mistakes: 1 })).toBe(-1);
    expect(cmp(base, base)).toBe(0);
  });

  it('first-to-solve: hints cost time, so a clean solve beats a fast hinted one', () => {
    const cmp = compareBy['first-to-solve'];
    const clean = { ...base, timeMs: 7 * 60_000 };
    const hinted = { ...base, timeMs: 4_000, hintsUsed: 47 };
    expect(cmp(clean, hinted)).toBe(-1);
    expect(cmp({ ...base, timeMs: 60_000, mistakes: 1 }, { ...base, timeMs: 75_000 })).toBe(-1);
  });

  it('fewest-moves uses time as tie breaker', () => {
    const cmp = compareBy['fewest-moves'];
    expect(cmp({ ...base, moves: 10, timeMs: 90_000 }, { ...base, moves: 12, timeMs: 10_000 })).toBe(-1);
    expect(cmp({ ...base, timeMs: 1 }, base)).toBe(-1);
  });

  it('high-score prefers more points', () => {
    expect(compareBy['high-score']({ ...base, score: 900 }, { ...base, score: 1200 })).toBe(1);
  });
});
