import type { Difficulty, GameMeta, GameResult } from '@krazy/game-sdk';

/*
 * How online play is decided, everywhere the same. A round is one whole game, played to its own
 * end. Whoever got further takes it; when both solved it, whoever was quicker. Rounds taken are
 * counted, and nothing else: no formula, nothing is ever taken off.
 */

export interface Round {
  /** How far it got: a hundred is all of it. */
  readonly base: number;
  /** From when speed gave points; always nothing now. */
  readonly speed: number;
  readonly ms: number;
  readonly solved: boolean;
  /** Left before its end. */
  readonly cut?: boolean;
}

export const SOLVE = 100;
const PARTIAL = 50;

/** Games whose result is a count of points, and the most there is. */
const MOST: Readonly<Record<string, number>> = { trivia: 10, magnitudle: 500 };
export const countsAnswers = (gameId: string) => gameId in MOST;

/** A good time for a round: the game's own three-star time, else from its usual length. */
export const goodTime = (meta: GameMeta, d: Difficulty) => meta.parMs?.[d] ?? meta.minutes * 60_000 * [0.5, 0.7, 0.9, 1.1, 1.4][d - 1]!;

const clamp = (n: number) => Math.max(0, Math.min(1, n));

export function roundOf(meta: GameMeta, d: Difficulty, r: Pick<GameResult, 'solved' | 'score' | 'timeMs'>, progress: number): Round {
  const most = MOST[meta.id], ms = Math.round(r.timeMs);
  const share = most ? clamp((r.score ?? 0) / most) : r.solved ? 1 : 0;
  return { base: most ? Math.round(SOLVE * share) : r.solved ? SOLVE : Math.round(PARTIAL * clamp(progress)), speed: 0, ms, solved: r.solved };
}

export const pointsOf = (rounds: readonly Round[]) => rounds.reduce((n, r) => n + r.base + r.speed, 0);
export const timeOf = (rounds: readonly Round[]) => rounds.reduce((n, r) => n + r.ms, 0);

/** Who took a round: the better answer, then the shorter time. -1 the first, 1 the second, 0 neither. */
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
  const p = forfeit === 'rival' ? Math.max(points, SOLVE) : points;
  const own = p > 0 ? Math.max(1, Math.round((Math.min(p, 5 * SOLVE) / SOLVE) * 1.5 * d)) : 0;
  return outcome === 'won' ? own * 2 : own;
}
