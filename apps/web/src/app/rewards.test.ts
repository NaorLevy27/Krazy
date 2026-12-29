import { describe, expect, it } from 'vitest';
import { registry } from './games';
import { rewardFor } from './rewards';

describe('a rare companion’s hint', () => {
  const game = registry.get('sudoku'), played = (hintsUsed: number) => ({ solved: true, timeMs: 1_000, mistakes: 0, hintsUsed, moves: 1 }) as never;
  it('takes no stars, only the first one, and it is said', () => {
    expect(rewardFor(game, 3, played(1), 'free:x').rating).toBe(2);
    expect(rewardFor(game, 3, played(1), 'free:x', true).rating).toBe(3);
    expect(rewardFor(game, 3, played(1), 'free:x', true).why.join()).toContain('מהמלווה');
    expect(rewardFor(game, 3, played(2), 'free:x', true).rating).toBe(2);
  });
  it('and does not add to the one of the first stages', () => {
    expect(rewardFor(game, 1, played(2), 'stage:sudoku:1', true).rating).toBe(2);
  });
});
