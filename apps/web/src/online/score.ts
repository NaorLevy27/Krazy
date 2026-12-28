import type { Difficulty, GameMeta, GameResult } from '@krazy/game-sdk';

/*
 * What a match is played for. Every round gives points, the same way to both sides:
 *   solved        100, and up to 50 more for speed
 *   not solved    up to 50, for how far it got
 *   games of right answers (trivia...)   100 for all of them, in proportion, and speed the same way
 * The higher total wins. Stars follow the points, and the winner's are doubled.
 */

export interface Round {
  /** Points for solving, or for how far it got. */
  readonly base: number;
  /** Points for speed. */
  readonly speed: number;
  /** With the time added for mistakes. */
  readonly ms: number;
  readonly solved: boolean;
  /** Mistakes made, each worth MISS_MS. */
  readonly miss?: number;
  /** Stopped, because the other side finished first. */
  readonly cut?: boolean;
}

/** Added to the time for every mistake, so guessing fast does not beat thinking. */
export const MISS_MS = 5_000;

export const SOLVE = 100;
export const SPEED = 50;
export const ROUND_MAX = SOLVE + SPEED;
const PARTIAL = 50;

/** Games whose result is a count of points, and the most there is. */
const MOST: Readonly<Record<string, number>> = { trivia: 10, magnitudle: 500 };
export const countsAnswers = (gameId: string) => gameId in MOST;

/** A good time for a round: the game's own three-star time, else from its usual length. */
export const goodTime = (meta: GameMeta, d: Difficulty) => meta.parMs?.[d] ?? meta.minutes * 60_000 * [0.5, 0.7, 0.9, 1.1, 1.4][d - 1]!;

const clamp = (n: number) => Math.max(0, Math.min(1, n));

export function roundOf(meta: GameMeta, d: Difficulty, r: Pick<GameResult, 'solved' | 'score' | 'timeMs'> & { readonly mistakes?: number }, progress: number): Round {
  const most = MOST[meta.id], miss = r.mistakes ?? 0, ms = Math.round(r.timeMs) + miss * MISS_MS;
  const share = most ? clamp((r.score ?? 0) / most) : r.solved ? 1 : 0;
  // Full speed points for no time at all, half at the good time, none from twice that on.
  const speed = Math.round(SPEED * share * clamp(1 - ms / (2 * goodTime(meta, d))));
  return { base: most ? Math.round(SOLVE * share) : r.solved ? SOLVE : Math.round(PARTIAL * clamp(progress)), speed, ms, solved: r.solved, ...(miss ? { miss } : {}) };
}

/** A round that needs no waiting for: everything right. The other side can only still win by the shorter time. */
export const isRight = (r: Round) => r.base >= SOLVE;

export const pointsOf = (rounds: readonly Round[]) => rounds.reduce((n, r) => n + r.base + r.speed, 0);
export const timeOf = (rounds: readonly Round[]) => rounds.reduce((n, r) => n + r.ms, 0);

/** Who took a round: the better answer, then the shorter time. -1 the first, 1 the second, 0 neither. */
export function roundWinner(a: Round, b: Round): -1 | 0 | 1 {
  if (a.base !== b.base) return a.base > b.base ? -1 : 1;
  if (a.base === 0 || a.ms === b.ms) return 0;
  return a.ms < b.ms ? -1 : 1;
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
  const own = p > 0 ? Math.max(1, Math.round((p / ROUND_MAX) * 2 * d)) : 0;
  return outcome === 'won' ? own * 2 : own;
}
