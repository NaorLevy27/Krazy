import type { GameResult } from '@krazy/game-sdk';
import { describe, expect, it } from 'vitest';
import {
  balance,
  canBuy,
  CHAPTERS,
  dailyBonus,
  isChapterEarned,
  isChapterOpen,
  ITEMS,
  itemsIn,
  ratingFor,
  starsEarned,
  totalWorldPrice,
} from './index';

const r = (over: Partial<GameResult> = {}): GameResult => ({ solved: true, timeMs: 60_000, moves: 30, mistakes: 0, hintsUsed: 0, ...over });
const MIN = 60_000;

describe('stars', () => {
  it('rates timed games against par, penalties included', () => {
    expect(ratingFor('first-to-solve', r({ timeMs: 10 * MIN }), 12 * MIN)).toBe(3);
    // 11:48 and two mistakes land past par: two stars.
    expect(ratingFor('first-to-solve', r({ timeMs: 11.8 * MIN, mistakes: 2 }), 12 * MIN)).toBe(2);
    // A hint is paid for by the cap alone: just inside twice the time it is still two stars, not one.
    expect(ratingFor('first-to-solve', r({ timeMs: 20.9 * MIN, hintsUsed: 2 }), 12 * MIN)).toBe(2);
    expect(ratingFor('first-to-solve', r({ timeMs: 30 * MIN }), 12 * MIN)).toBe(1);
    expect(ratingFor('first-to-solve', r({ solved: false }), 12 * MIN)).toBe(0);
  });

  it('rates guessing games by attempts', () => {
    expect(ratingFor('fewest-attempts', r({ attempts: 3 }))).toBe(3);
    expect(ratingFor('fewest-attempts', r({ attempts: 5 }))).toBe(2);
    expect(ratingFor('fewest-attempts', r({ attempts: 6 }))).toBe(1);
  });

  it('caps stars by hints, and never below one', () => {
    expect(ratingFor('first-to-solve', r({ timeMs: MIN, hintsUsed: 1 }), 12 * MIN)).toBe(2);
    expect(ratingFor('first-to-solve', r({ timeMs: MIN, hintsUsed: 3 }), 12 * MIN)).toBe(1);
    expect(ratingFor('first-to-solve', r({ timeMs: MIN, hintsUsed: 5 }), 12 * MIN)).toBe(1);
    expect(ratingFor('fewest-attempts', r({ attempts: 2, hintsUsed: 6 }))).toBe(1);
  });

  it('multiplies by level', () => {
    expect(starsEarned(3, 1)).toBe(3);
    expect(starsEarned(3, 5)).toBe(15);
    expect(starsEarned(2, 3)).toBe(6);
    expect(starsEarned(0, 5)).toBe(0);
  });
});

describe('wallet', () => {
  const recs = [
    { seed: 'daily:2026-12-01:sudoku:3', gameId: 'sudoku', solved: true, stars: 6 },
    { seed: 'daily:2026-12-01:wordle:3', gameId: 'wordle', solved: true, stars: 4 },
    { seed: 'daily:2026-12-02:sudoku:3', gameId: 'sudoku', solved: true, stars: 2 },
    { seed: 'free:sudoku:x', gameId: 'sudoku', solved: true, stars: 3 },
  ];

  it('pays the daily bonus only on days where every daily is solved', () => {
    expect(dailyBonus(recs, 2)).toBe(5);
  });

  it('pays the harder three more, and both when both were done', () => {
    const day = (level: number, games: string[], d = '2027-01-02') => games.map((g) => ({ seed: `daily:${d}:${g}:${level}`, gameId: g, solved: true, stars: 0 })), all = ['a', 'b', 'c'];
    expect(dailyBonus(day(2, all), 3)).toBe(5);
    expect(dailyBonus(day(3, all), 3)).toBe(10);
    expect(dailyBonus([...day(2, all), ...day(3, all)], 3)).toBe(15);
    // Some of each: still a full day. And it never goes down by playing on.
    expect(dailyBonus([...day(2, ['a']), ...day(3, ['b', 'c'])], 3)).toBe(5);
    expect(dailyBonus([...day(2, ['a']), ...day(3, all)], 3)).toBe(10);
    // Days from before keep what they gave.
    expect(dailyBonus(day(3, all, '2026-12-20'), 3)).toBe(5);
  });

  it('balance = earned + bonus − spent', () => {
    expect(balance(recs, [{ itemId: 'tree', price: 6, at: 1 }], 2)).toBe(6 + 4 + 2 + 3 + 5 - 6);
  });
});

describe('world', () => {
  it('has four chapters of five buildings plus the finale', () => {
    for (const c of ['street', 'square', 'garden', 'beach'] as const) expect(ITEMS.filter((i) => i.chapter === c && !i.flat)).toHaveLength(5);
    // Landmarks are the city workers' to build, not the shop's to sell.
    expect(itemsIn('home')).toHaveLength(0);
    expect(itemsIn('square').map((i) => i.id)).not.toContain('library');
    expect(new Set(ITEMS.map((i) => i.id)).size).toBe(ITEMS.length);
  });

  it('opens chapters in order and the finale last', () => {
    const square = CHAPTERS.find((c) => c.id === 'square')!;
    const home = CHAPTERS.find((c) => c.id === 'home')!;
    expect(isChapterOpen(square, new Set(['pink-house', 'tree']))).toBe(false);
    // Earned by building three, then opened by paying for its district.
    expect(isChapterEarned(square, new Set(['pink-house', 'tree', 'lamp']))).toBe(true);
    expect(isChapterOpen(square, new Set(['pink-house', 'tree', 'lamp']))).toBe(false);
    expect(isChapterOpen(square, new Set(['pink-house', 'tree', 'lamp', 'land:1']))).toBe(true);
    // Cities from before districts had a price keep what they built in.
    expect(isChapterOpen(square, new Set(['pink-house', 'tree', 'lamp', 'bakery']))).toBe(true);
    // A landmark built before its district is no way in.
    expect(isChapterOpen(square, new Set(['pink-house', 'tree', 'lamp', 'library']))).toBe(false);
    expect(isChapterOpen(home, new Set(['hill-house']))).toBe(true);
    expect(isChapterOpen(home, new Set(ITEMS.filter((i) => i.chapter !== 'home').map((i) => i.id)))).toBe(false);
  });

  it('checks stars, ownership and locks before buying', () => {
    expect(canBuy('cafe', new Set(), 20)).toEqual({ ok: true });
    expect(canBuy('cafe', new Set(), 10)).toEqual({ ok: false, reason: 'stars', missing: 4 });
    expect(canBuy('cafe', new Set(['cafe']), 99)).toEqual({ ok: true }); // buildings repeat
    expect(canBuy('lighthouse', new Set(['lighthouse', 'pink-house', 'tree', 'lamp', 'bakery', 'fountain', 'library', 'greenhouse', 'pond', 'swing']), 99)).toEqual({ ok: false, reason: 'owned' }); // landmarks don't
    expect(canBuy('mill', new Set(), 99)).toEqual({ ok: false, reason: 'locked' }); // the city's own economy builds it
    expect(canBuy('bakery', new Set(), 99)).toEqual({ ok: false, reason: 'locked' });
  });

  it('costs a few weeks of play, not a few days', () => {
    expect(totalWorldPrice()).toBeGreaterThan(350);
    expect(totalWorldPrice()).toBeLessThan(500);
  });
});
