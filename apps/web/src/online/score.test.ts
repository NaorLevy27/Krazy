import { describe, expect, it } from 'vitest';
import type { GameMeta } from '@krazy/game-sdk';
import { pointsOf, prize, roundOf, roundsWon, roundWinner, takes } from './score';

const zip = { id: 'zip', minutes: 2, parMs: { 1: 20_000, 2: 40_000, 3: 60_000, 4: 90_000, 5: 120_000 } } as unknown as GameMeta;
const trivia = { id: 'trivia', minutes: 3 } as unknown as GameMeta;
const total = (r: ReturnType<typeof roundOf>) => pointsOf([r]);

describe('what a round is worth', () => {
  it('a solved round always beats an unsolved one, however slow or close', () => {
    expect(total(roundOf(zip, 3, { solved: true, timeMs: 3_600_000 }, 1))).toBe(100);
    expect(total(roundOf(zip, 3, { solved: false, timeMs: 1 }, 1))).toBe(50);
  });
  it('answers count in proportion, and rushing through wrong ones gives nothing', () => {
    expect(roundOf(trivia, 1, { solved: true, score: 7, timeMs: 9e9 }, 1).base).toBe(70);
    expect(total(roundOf(trivia, 1, { solved: false, score: 0, timeMs: 1 }, 1))).toBe(0);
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
