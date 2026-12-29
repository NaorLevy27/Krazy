import { describe, expect, it } from 'vitest';
import { MASTERY, masteries, masteryOf } from './mastery';

describe('mastery', () => {
  it('climbs with stars, and only of solved puzzles of that game', () => {
    const r = (gameId: string, stars: number, solved = true) => ({ gameId, stars, result: { solved } });
    const m = masteries([r('zip', 15), r('zip', 15), r('zip', 90, false), r('wordle', 3)]);
    expect(m.get('zip')).toMatchObject({ points: 30, rank: 1 });
    expect(m.get('wordle')).toMatchObject({ rank: 0, step: null });
    expect(masteryOf(5_000)).toMatchObject({ rank: MASTERY.length, next: null });
  });
});
