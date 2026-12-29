import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { nextAchievement } from '../app/achievements';
import { achievementStatus } from '@krazy/economy';
import { iso } from './names';

describe('names inside Hebrew sentences', () => {
  it('are isolated, so a Latin name does not turn the line around', () => {
    expect(iso('karin 26')).toBe('\u2068karin 26\u2069');
  });

  it('no battle screen puts a rival’s name in a sentence without it', () => {
    for (const file of ['./DuelStage.tsx', '../screens/Together.tsx']) {
      const text = readFileSync(new URL(file, import.meta.url), 'utf8');
      expect(text.match(/\{(?:d|running)\.rival\.name\}/g) ?? [], file).toEqual([]);
    }
  });
});

describe('the next achievement on the home page', () => {
  const solved = (n: number) => Array.from({ length: n }, (_, i) => ({ gameId: 'zip', seed: `free:zip:${i}`, difficulty: 1, stars: 1, finishedAt: Date.UTC(2026, 0, 1, 12) + i, result: { solved: true, timeMs: 1, mistakes: 0, hintsUsed: 1 } }));
  it('is the one nearest to being reached, and never one already done', () => {
    const next = nextAchievement(achievementStatus({ results: solved(9) as never, purchases: [], gameCount: 27, streak: 1 }));
    expect(next?.achievement.id).toBe('solve-10');
    expect(next?.done).toBe(false);
  });
});
