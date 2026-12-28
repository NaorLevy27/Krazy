import { describe, expect, it } from 'vitest';
import type { GameMeta } from '@krazy/game-sdk';
import { pointsOf, prize, roundOf, roundsWon, roundWinner } from './score';

const zip = { id: 'zip', minutes: 2, parMs: { 1: 20_000, 2: 40_000, 3: 60_000, 4: 90_000, 5: 120_000 } } as unknown as GameMeta;
const trivia = { id: 'trivia', minutes: 3 } as unknown as GameMeta;
const total = (r: ReturnType<typeof roundOf>) => pointsOf([r]);

describe('mistakes', () => {
  const meta = { id: 'zip', minutes: 2 } as never;
  it('add five seconds each, and can lose a round that was finished first', () => {
    const quick = roundOf(meta, 2, { solved: true, timeMs: 20_000, mistakes: 3 }, 1);
    const clean = roundOf(meta, 2, { solved: true, timeMs: 30_000, mistakes: 0 }, 1);
    expect(quick.ms).toBe(35_000);
    expect(roundWinner(quick, clean)).toBe(1);
  });
});

describe('match points', () => {
  it('a solved round always beats an unsolved one, however slow or close', () => {
    expect(total(roundOf(zip, 3, { solved: true, timeMs: 3_600_000 }, 1))).toBe(100);
    expect(total(roundOf(zip, 3, { solved: false, timeMs: 1 }, 1))).toBe(50);
  });
  it('faster is worth more, up to 50', () => {
    expect(total(roundOf(zip, 3, { solved: true, timeMs: 0 }, 1))).toBe(150);
    expect(total(roundOf(zip, 3, { solved: true, timeMs: 60_000 }, 1))).toBe(125);
    expect(total(roundOf(zip, 3, { solved: true, timeMs: 200_000 }, 1))).toBe(100);
  });
  it('answers count in proportion, and rushing through wrong ones gives nothing', () => {
    expect(roundOf(trivia, 1, { solved: true, score: 7, timeMs: 9e9 }, 1).base).toBe(70);
    expect(total(roundOf(trivia, 1, { solved: false, score: 0, timeMs: 1 }, 1))).toBe(0);
  });
  it('stars follow the points and double for the winner', () => {
    expect(prize(450, 3, 'won')).toBe(36);
    expect(prize(450, 3, 'lost')).toBe(18);
    expect(prize(10, 1, 'lost')).toBe(1);
    expect(prize(0, 5, 'draw')).toBe(0);
    expect(prize(300, 3, 'lost', 'me')).toBe(0);
    expect(prize(0, 3, 'won', 'rival')).toBe(8);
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
