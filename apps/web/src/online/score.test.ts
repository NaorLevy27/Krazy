import { describe, expect, it } from 'vitest';
import type { GameMeta } from '@krazy/game-sdk';
import { firstOf, accuracy, prize, roundOf, roundsWon, roundWinner, takes, wellOf } from './score';

const zip = { id: 'zip', minutes: 2, parMs: { 1: 20_000, 2: 40_000, 3: 60_000, 4: 90_000, 5: 120_000 } } as unknown as GameMeta;
const trivia = { id: 'trivia', minutes: 3 } as unknown as GameMeta;

describe('what a round is worth', () => {
  const zipIn = (timeMs: number, x = {}) => roundOf(zip, 3, { solved: true, timeMs, ...x }, 1), of = (id: string) => ({ ...zip, id }) as GameMeta;
  it('eighty for a clean solve, and up to twenty more for time', () => {
    expect(zipIn(0)).toMatchObject({ base: 100, speed: 20 });
    expect(zipIn(60_000).base).toBe(90);
    expect(zipIn(3_600_000)).toMatchObject({ base: 80, speed: 0 });
  });
  it('slow and right beats fast with many mistakes', () => {
    const slow = roundOf(of('bordle'), 3, { solved: true, timeMs: 200_000, mistakes: 0 }, 1), fast = roundOf(of('bordle'), 3, { solved: true, timeMs: 5_000, mistakes: 4 }, 1);
    expect(roundWinner(slow, fast)).toBe(-1);
    expect(roundOf(trivia, 1, { solved: true, score: 9, timeMs: 9e9 }, 1).base).toBeGreaterThan(roundOf(trivia, 1, { solved: true, score: 6, timeMs: 1 }, 1).base);
  });
  it('how well is as fine as the game: fewer guesses, fewer misses', () => {
    const w = (attempts: number) => accuracy('wordle', { solved: true, attempts });
    expect(w(3)).toBeGreaterThan(w(5));
    expect(accuracy('hangman', { solved: true, mistakes: 2 })).toBe(1);
    expect(accuracy('hangman', { solved: true, mistakes: 4 })).toBeCloseTo(0.8);
    expect(accuracy('sudoku', { solved: true, mistakes: 400 })).toBe(0.5);
  });
  it('part of the way is worth its part, with nothing for time', () => {
    expect(roundOf(zip, 3, { solved: false, timeMs: 1 }, 0.5)).toMatchObject({ base: 40, speed: 0 });
    expect(roundOf(trivia, 1, { solved: false, score: 0, timeMs: 1 }, 1).base).toBe(0);
    expect(wellOf(zipIn(0))).toBe(100);
  });
  it('stars follow the points and double for the winner', () => {
    expect(prize(300, 3, 'won')).toBe(28);
    expect(prize(300, 3, 'lost')).toBe(14);
    expect(prize(10, 1, 'lost')).toBe(1);
    expect(prize(0, 5, 'draw')).toBe(0);
    expect(prize(300, 3, 'lost', 'me')).toBe(0);
    expect(prize(0, 3, 'won', 'rival')).toBe(10);
  });
});

describe('rounds of a best-of match', () => {
  const r = (base: number, ms: number) => ({ base, speed: 0, ms, solved: base === 100 });
  it('solving beats not solving, and between two solvers the shorter time wins', () => {
    expect(roundWinner(r(100, 90_000), r(50, 1_000))).toBe(-1);
    expect(roundWinner(r(100, 20_000), r(100, 19_000))).toBe(1);
    expect(roundWinner(r(70, 5_000), r(90, 60_000))).toBe(1);
  });
  it('nobody takes a round nobody got anywhere in', () => {
    expect(roundWinner(r(0, 1_000), r(0, 2_000))).toBe(0);
  });
  it('counts only the rounds both have played', () => {
    expect(roundsWon([r(100, 1), r(0, 1), r(100, 1)], [r(100, 2), r(100, 9)])).toEqual([1, 1]);
  });
});

describe('a round of several', () => {
  const r = (base: number, ms: number) => ({ base, speed: 0, ms, solved: base === 100 });
  it('goes to whoever got furthest, and among those who solved it to the quickest', () => {
    expect(takes([r(40, 1_000), r(100, 60_000), r(100, 50_000), r(90, 2_000)])).toBe(2);
    expect(takes([r(40, 9_000), r(30, 1_000)])).toBe(0);
  });
  it('goes to nobody when nobody got anywhere, or two did exactly the same', () => {
    expect(takes([r(0, 1), r(0, 2)])).toBeNull();
    expect(takes([r(100, 5), r(100, 5), r(0, 1)])).toBeNull();
  });
});

describe('who takes a round that was drawn', () => {
  const r = (x: object) => ({ base: 50, speed: 0, ms: 20_000, solved: false, at: 0.5, acc: 1, ...x });
  it('a race: solving, then how far, then how clean, then the time', () => {
    expect(firstOf('zip', [r({ base: 99, at: 0.9 }), r({ solved: true, base: 1, ms: 90_000 })])).toEqual({ i: 1, by: 0 });
    expect(firstOf('zip', [r({ at: 0.6, acc: 0.2 }), r({})])).toEqual({ i: 0, by: 1 });
    expect(firstOf('zip', [r({ acc: 0.8, ms: 1 }), r({ acc: 0.9 })])).toEqual({ i: 1, by: 2 });
    expect(firstOf('zip', [r({ ms: 1 }), r({})])).toEqual({ i: 0, by: 3 });
    expect(firstOf('zip', [r({}), r({})])).toBeNull();
    expect(firstOf('zip', [r({ at: 0 }), r({ at: 0, ms: 1 })])).toBeNull();
  });
  it('points: 500 never loses to 493, and an equal number goes by the time', () => {
    expect(firstOf('magnitudle', [r({ solved: true, score: 493, base: 99, ms: 1 }), r({ solved: true, score: 500, base: 90 })])).toEqual({ i: 1, by: 0 });
    expect(firstOf('magnitudle', [r({ score: 500, ms: 23_396 }), r({ score: 500, ms: 23_552 })])).toEqual({ i: 0, by: 3 });
  });
  it('whoever dropped off loses it', () => expect(firstOf('zip', [r({ away: true, at: 0.9 }), r({ walk: true, at: 0 })])).toEqual({ i: 1, by: 0 }));
});
