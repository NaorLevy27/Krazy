import { describe, expect, it } from 'vitest';
import type { GameMeta } from '@krazy/game-sdk';
import { counted, holdsOnMistake, partOf, slipsIn, tied, tookIt, worth, pointsOf, prize, roundOf, roundsWon, roundWinner } from './score';

const zip = { id: 'zip', minutes: 2, parMs: { 1: 20_000, 2: 40_000, 3: 60_000, 4: 90_000, 5: 120_000 } } as unknown as GameMeta;
const trivia = { id: 'trivia', minutes: 3 } as unknown as GameMeta;
const total = (r: ReturnType<typeof roundOf>) => pointsOf([r]);

describe('mistakes', () => {
  it('hold the board only where random tries would pay', () => {
    expect(['sudoku', 'connections', 'nonogram'].every(holdsOnMistake)).toBe(true);
    expect(['trivia', 'wordle', 'globle', 'pairs', 'zip'].some(holdsOnMistake)).toBe(false);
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

describe('a match of two, by points', () => {
  const board = (solved: boolean, slips = 0, hints = 0, share = solved ? 1 : 0) => ({ solved, slips, hints, share });
  it('counts the answer, the time left, mistakes and hints', () => {
    expect(counted([board(true)], 1, 0, 90_000)).toMatchObject({ base: 100, speed: 50, less: 0, clean: 10 });
    expect(worth(counted([board(true)], 1, 45_000, 90_000))).toBe(135);
    expect(worth(counted([board(true, 1, 1)], 1, 45_000, 90_000))).toBe(100);
  });
  it('the second to finish can still win, by being exact', () => {
    const quick = counted([board(true, 4)], 1, 20_000, 90_000), exact = counted([board(true)], 1, 60_000, 90_000);
    expect(tookIt(quick, exact)).toBe(1);
  });
  it('time that ran out still pays for how far it got, and nothing for speed', () => {
    expect(counted([board(true), board(false, 0, 0, 0.25)], 3, 90_000, 90_000, true)).toMatchObject({ base: 42, speed: 0, clean: 0, solved: false, cut: true });
    expect(worth(counted([], 1, 90_000, 90_000, true))).toBe(0);
  });
  it('mistakes never cost more than half of what was solved', () => {
    expect(worth(counted([board(true, 30, 9)], 1, 90_000, 90_000))).toBe(50);
  });
  it('first guesses are part of a guessing game, and wrong answers are counted once', () => {
    expect([slipsIn('wordle', { mistakes: 0, attempts: 4 }), slipsIn('wordle', { mistakes: 0, attempts: 6 }), slipsIn('bordle', { mistakes: 2 }), slipsIn('trivia', { mistakes: 5 })]).toEqual([0, 2, 2, 0]);
    expect(partOf(trivia, { solved: true, score: 7, mistakes: 3, hintsUsed: 1 }, 1)).toMatchObject({ share: 0.7, slips: 0, hints: 1 });
  });
  it('even after all the rounds, and only then, there is one more', () => {
    const a = counted([board(true)], 1, 30_000, 90_000), b = counted([board(true, 1)], 1, 30_000, 90_000);
    expect(tied([a, b], [b, a], 2)).toBe(true);
    expect(tied([a], [a], 2)).toBe(false);
    expect(tied([a, a, b], [a, a, a], 2)).toBe(true);
    expect(tied([a, a], [a, b], 2)).toBe(false);
  });
});
