import type { Difficulty, GameMeta, GameResult } from '@krazy/game-sdk';

/*
 * How online play is decided, everywhere the same. A round is one whole game, played to its own
 * end, and is worth up to a hundred: eighty for how well and how far, the way the game itself counts
 * it, and up to twenty for time. There is nothing beside that, no bonus and nothing taken off. The
 * higher one takes the round, and whoever took more rounds has won.
 */

export interface Round {
  /** The round's score, 0 to 100. */
  readonly base: number;
  /** The part of it that was for time. */
  readonly speed: number;
  readonly ms: number;
  readonly solved: boolean;
  /** Left before its end. */
  readonly cut?: boolean;
  /** How far on the board, 0 to 1. */
  readonly at?: number;
  /** How clean, 0 to 1. */
  readonly acc?: number;
  /** Points, in a game that counts them. */
  readonly score?: number;
  /** The connection was gone; and the round that the other one got for that. */
  readonly away?: boolean;
  readonly walk?: boolean;
}
export const FULL = 100;
const WELL = 80, FAST = 20;

/** Games whose result is a count of points, and the most there is. */
const MOST: Readonly<Record<string, number>> = { trivia: 10, magnitudle: 500 };
export const countsAnswers = (gameId: string) => gameId in MOST;
export const mostOf = (gameId: string) => MOST[gameId] ?? 0;

/** A good time for a round: the game's own three-star time, else from its usual length. */
export const goodTime = (meta: GameMeta, d: Difficulty) => meta.parMs?.[d] ?? meta.minutes * 60_000 * [0.5, 0.7, 0.9, 1.1, 1.4][d - 1]!;

const clamp = (n: number) => Math.max(0, Math.min(1, n));
/** About how many right steps a game has: a wrong one weighs as one among them. */
const STEPS: Readonly<Record<string, number>> = {
  connections: 4, bordle: 5, worldle: 5, nachshir: 5, 'nachshir-en': 5, glance: 5, places: 6, dartle: 6, hangman: 8, sequence: 8, 'escape-room': 8, pairs: 10, globle: 12, sudoku: 20, nonogram: 20, crossword: 20, 'english-crossword': 20,
};
/** Guesses that are simply how the game is played. */
const FREE: Readonly<Record<string, number>> = { globle: 4, nachshir: 2, 'nachshir-en': 2, hangman: 2, worldle: 1 };
/** Solved in so many guesses. */
const WORDLE: readonly number[] = [1, 1, 0.97, 0.91, 0.84, 0.76];
export type Played = Pick<GameResult, 'solved' | 'score' | 'timeMs'> & Partial<Pick<GameResult, 'mistakes' | 'attempts'>>;
/** How well it was played, 0 to 1: right answers of all of them, or how clean the way there was. Never under a half for whatever was done. */
export function accuracy(gameId: string, r: Omit<Played, 'timeMs'>): number {
  const most = MOST[gameId];
  if (most) return clamp((r.score ?? 0) / most);
  if (gameId === 'wordle') return r.solved ? (WORDLE[(r.attempts ?? 1) - 1] ?? WORDLE.at(-1)!) : 1;
  const steps = STEPS[gameId] ?? 10;
  return Math.max(0.5, steps / (steps + Math.max(0, (r.mistakes ?? 0) - (FREE[gameId] ?? 0))));
}
export function roundOf(meta: GameMeta, d: Difficulty, r: Played, progress: number): Round {
  const ms = Math.round(r.timeMs), whole = r.solved, share = accuracy(meta.id, r) * (whole || countsAnswers(meta.id) ? 1 : clamp(progress));
  // Time counts only for a game that was finished, and by how well: rushing through it gives little.
  const speed = whole ? Math.round(FAST * share * clamp(1 - ms / (2 * goodTime(meta, d)))) : 0;
  return { base: Math.round(WELL * share) + speed, speed, ms, solved: whole, ...wellNow(meta.id, r), at: whole ? 1 : clamp(progress) };
}
/** How clean so far, and the points, of a board that is still open too. */
export const wellNow = (gameId: string, r: Omit<Played, 'timeMs'>): Pick<Round, 'acc' | 'score'> => ({ acc: countsAnswers(gameId) || !(gameId in STEPS) ? 1 : accuracy(gameId, r), ...(countsAnswers(gameId) ? { score: r.score ?? 0 } : {}) });
/**
 * What a round is compared by, the first thing first. In a race: solved, then how far, then how
 * clean, then the time. In a game of points: the points, then the time. Same as krazy.round_rank.
 */
export function rankOf(gameId: string, r: Round): readonly number[] {
  if (r.away) return [-1, 0, 0, 0];
  if (r.walk) return [1, 1, 1, 0];
  return countsAnswers(gameId) ? [r.score ?? 0, 0, 0, -r.ms] : [r.solved ? 1 : 0, r.solved ? 1 : (r.at ?? 0), r.solved ? 1 : (r.acc ?? 0), -r.ms];
}
/** Who took it, by their places in the list, and which of the four it was decided by. Null when nobody did. */
export function firstOf(gameId: string, all: readonly Round[]): { readonly i: number; readonly by: 0 | 1 | 2 | 3 } | null {
  const order = all.map((r, i) => ({ i, k: rankOf(gameId, r) })).sort((a, b) => b.k.map((v, n) => v - a.k[n]!).find((v) => v) ?? 0), [a, b] = order;
  if (!a || !(a.k[0]! > 0 || a.k[1]! > 0)) return null;
  const by = b ? a.k.findIndex((v, n) => v !== b.k[n]) : 0;
  return by < 0 ? null : { i: a.i, by: by as 0 | 1 | 2 | 3 };
}
/** How well a round went, in percent. Rounds from before had no part for time and could pass eighty. */
export const wellOf = (r: Round) => Math.round(clamp((r.base - r.speed) / WELL) * 100);

export const pointsOf = (rounds: readonly Round[]) => rounds.reduce((n, r) => n + Math.min(FULL, r.base), 0);
export const timeOf = (rounds: readonly Round[]) => rounds.reduce((n, r) => n + r.ms, 0);

/** Who took a round: the higher score, and between equal ones the shorter time. -1 the first, 1 the second, 0 neither. */
export function roundWinner(a: Round, b: Round): -1 | 0 | 1 {
  if (a.base !== b.base) return a.base > b.base ? -1 : 1;
  if (a.base === 0 || a.ms === b.ms) return 0;
  return a.ms < b.ms ? -1 : 1;
}

/** Who of several took a round, by their places in the list: null when nobody got anywhere, or two did exactly the same. */
export function takes(all: readonly Round[]): number | null {
  const order = all.map((r, i) => ({ r, i })).sort((a, b) => b.r.base - a.r.base || a.r.ms - b.r.ms), [first, second] = order;
  return !first || first.r.base === 0 || (second && roundWinner(first.r, second.r) === 0) ? null : first.i;
}

/** Rounds taken by each, over those both have played. Same rule as krazy.round_wins on the server. */
export function roundsWon(a: readonly Round[], b: readonly Round[]): readonly [number, number] {
  let mine = 0, theirs = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    const w = roundWinner(a[i]!, b[i]!);
    if (w < 0) mine++;
    if (w > 0) theirs++;
  }
  return [mine, theirs];
}

export type Outcome = 'won' | 'lost' | 'draw';

/** Stars for a match: in proportion to the points, more for harder levels, doubled for the winner. Giving up earns none. */
export function prize(points: number, d: Difficulty, outcome: Outcome, forfeit: 'me' | 'rival' | null = null): number {
  if (forfeit === 'me') return 0;
  // The other side left early: at least a solved round's worth.
  const p = forfeit === 'rival' ? Math.max(points, FULL) : points;
  const own = p > 0 ? Math.max(1, Math.round((Math.min(p, 5 * FULL) / FULL) * 1.5 * d)) : 0;
  return outcome === 'won' ? own * 2 : own;
}
