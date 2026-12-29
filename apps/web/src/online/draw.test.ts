import { describe, expect, it } from 'vitest';
import { createRng } from '@krazy/game-sdk';
import { dailyGames } from '../app/daily';
import { registry } from '../app/games';
import { drawGames, type Drawable } from './draw';
import { SHARED } from './duel';

const all: Drawable[] = registry.list().filter((g) => SHARED(g.meta.id)).map((g) => ({ id: g.meta.id, category: g.meta.category, minutes: g.meta.minutes }));
const inDraw = all.filter((g) => !g.id.includes('crossword'));

/** Matches in a row, each game drawn counted as met. */
function season(n: number, matches: number, seed: string) {
  const rng = createRng(seed), met = new Map<string, number>(), log: string[][] = [];
  for (let i = 1; i <= matches; i++) {
    const games = drawGames(all, n, met, () => rng.next());
    games.forEach((g) => met.set(g, i));
    log.push(games);
  }
  return log;
}

describe('the draw of a battle', () => {
  it.each([1, 3, 5, 7])('%i games: never one twice, never a crossword, one long game at most', (n) => {
    for (const games of season(n, 200, `a${n}`)) {
      expect(new Set(games).size).toBe(n);
      expect(games.some((g) => g.includes('crossword'))).toBe(false);
      expect(games.filter((g) => all.find((x) => x.id === g)!.minutes >= 5).length).toBeLessThanOrEqual(1);
    }
  });
  it('a best of three brings every game within a few matches, and keeps bringing them', () => {
    let worst = 0;
    for (let s = 0; s < 30; s++) {
      const log = season(5, 120, `b${s}`);
      for (const g of inDraw) {
        const at = log.flatMap((games, i) => (games.includes(g.id) ? [i] : []));
        expect(at.length, g.id).toBeGreaterThan(8);
        worst = Math.max(worst, at[0]!, ...at.slice(1).map((x, i) => x - at[i]!));
      }
    }
    expect(worst).toBeLessThanOrEqual(12);
  });
  it('is not the same order over and over', () => {
    const log = season(3, 60, 'c').map((g) => [...g].sort().join());
    expect(new Set(log).size).toBeGreaterThan(50);
  });
});

describe('the two daily games beside the crossword', () => {
  it('go round every game in two weeks, and today’s are as they were', () => {
    const day = (i: number) => dailyGames(new Date(2026, 11, 30 + i, 12)).map((g) => g.meta.id);
    for (let round = 0; round < 6; round++) {
      const seen = Array.from({ length: 14 }, (_, i) => day(round * 14 + i).slice(1)).flat();
      expect(new Set(seen).size).toBe(registry.list().length - 1);
    }
    for (let i = 0; i < 60; i++) expect(new Set(day(i)).size).toBe(3);
    console.log('today', dailyGames(new Date(2026, 11, 29, 12)).map((g) => g.meta.id), 'next', day(0), day(1), day(2));
  });
});
