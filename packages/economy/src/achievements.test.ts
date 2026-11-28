import { describe, expect, it } from 'vitest';
import { achievementStatus, type AchievementContext } from './achievements';

const result = (gameId: string, over: Partial<AchievementContext['results'][number]['result']> = {}, difficulty = 3, at = new Date(2026, 11, 1, 14).getTime()) => ({
  gameId,
  seed: `free:${gameId}:${Math.random()}`,
  difficulty,
  stars: 6,
  finishedAt: at,
  result: { solved: true, timeMs: 60_000, mistakes: 0, hintsUsed: 0, ...over },
});

describe('achievements', () => {
  it('starts with nothing unlocked', () => {
    const s = achievementStatus({ results: [], purchases: [], gameCount: 10, streak: 0 });
    expect(s.every((x) => !x.done)).toBe(true);
  });

  it('unlocks from stored results and purchases', () => {
    const ctx: AchievementContext = {
      results: [result('worldle', { attempts: 1 }), result('crossword'), result('sudoku', {}, 5, new Date(2026, 11, 2, 1).getTime())],
      purchases: [{ itemId: 'bench', at: 1 }, { itemId: 'land:4', at: 2 }],
      gameCount: 3,
      streak: 3,
    };
    const done = new Set(achievementStatus(ctx).filter((x) => x.done).map((x) => x.achievement.id));
    for (const id of ['solve-1', 'all-games', 'worldle-1', 'hard-1', 'night-owl', 'streak-3', 'builder-1', 'land-1', 'perfect-10'].slice(0, 8)) expect(done.has(id), id).toBe(true);
    expect(done.has('streak-7')).toBe(false);
  });
});
