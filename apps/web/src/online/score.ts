import type { Difficulty, GameMeta, GameResult } from '@krazy/game-sdk';

/*
 * What a match is played for. Every round gives points, the same way to both sides:
 *   solved        100, and up to 50 more for speed
 *   not solved    up to 50, for how far it got
 *   games of right answers (trivia...)   100 for all of them, in proportion, and speed the same way
 * The higher total wins. Stars follow the points, and the winner's are doubled.
 *
 * In a match of two also how it was solved counts (see `counted`), and nobody stops the other: a
 * round goes on until both are done or its time is up.
 */

export interface Round {
  /** Points for solving, or for how far it got. */
  readonly base: number;
  /** Points for speed. */
  readonly speed: number;
  readonly ms: number;
  readonly solved: boolean;
  /** Stopped: by the clock, and in older matches because the other side finished first. */
  readonly cut?: boolean;
  /** In a match of two: mistakes and hints, the points they cost together, and the bonus for none. */
  readonly slips?: number;
  readonly hints?: number;
  readonly less?: number;
  readonly clean?: number;
}

/**
 * Games where trying things at random would pay: there a mistake holds the board for a moment.
 * Elsewhere a wrong guess is part of the game (Wordle, countries, pairs), or already costs by
 * itself (a wrong trivia answer), and nothing is added.
 */
const HOLDS: ReadonlySet<string> = new Set(['sudoku', 'nonogram', 'connections', 'escape-room', 'crossword', 'english-crossword']);
export const HOLD_MS = 3_000;
export const holdsOnMistake = (gameId: string) => HOLDS.has(gameId);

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

export function roundOf(meta: GameMeta, d: Difficulty, r: Pick<GameResult, 'solved' | 'score' | 'timeMs'>, progress: number): Round {
  const most = MOST[meta.id], ms = Math.round(r.timeMs);
  const share = most ? clamp((r.score ?? 0) / most) : r.solved ? 1 : 0;
  // Full speed points for no time at all, half at the good time, none from twice that on.
  const speed = Math.round(SPEED * share * clamp(1 - ms / (2 * goodTime(meta, d))));
  return { base: most ? Math.round(SOLVE * share) : r.solved ? SOLVE : Math.round(PARTIAL * clamp(progress)), speed, ms, solved: r.solved };
}

/** A round that needs no waiting for: everything right. It stops the round for both. */
export const isRight = (r: Round) => r.base >= SOLVE;

/** Same as krazy.series_points on the server. */
export const worth = (r: Round) => Math.max(0, r.base + r.speed + (r.clean ?? 0) - (r.less ?? 0));
export const pointsOf = (rounds: readonly Round[]) => rounds.reduce((n, r) => n + worth(r), 0);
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

/* ---------- a match of two ---------- */

export const SLIP = 10;
export const HINT = 15;
export const CLEAN = 10;
/** Guesses that are part of playing: only those after them count as mistakes. */
const FREE: Readonly<Record<string, number>> = { wordle: 3, globle: 4, nachshir: 3, 'nachshir-en': 3, hangman: 2, worldle: 1 };
export const slipsIn = (gameId: string, r: Pick<GameResult, 'mistakes' | 'attempts'>) =>
  // Where right answers are counted, a wrong one has cost its points already.
  countsAnswers(gameId) ? 0 : Math.max(0, (gameId === 'wordle' ? (r.attempts ?? 1) - 1 : r.mistakes) - (FREE[gameId] ?? 0));

/** One board of a round, finished or as it stands. */
export interface Part {
  /** 0 to 1: solved, or the right answers, or how far it got. */
  readonly share: number;
  readonly solved: boolean;
  readonly slips: number;
  readonly hints: number;
}
export function partOf(meta: Pick<GameMeta, 'id'>, r: Pick<GameResult, 'solved' | 'score' | 'mistakes' | 'attempts' | 'hintsUsed'>, progress: number): Part {
  const most = MOST[meta.id];
  return { share: most ? clamp((r.score ?? 0) / most) : r.solved ? 1 : clamp(progress) * (PARTIAL / SOLVE), solved: r.solved, slips: slipsIn(meta.id, r), hints: r.hintsUsed };
}
/**
 * A round of `n` boards: 100 for all of them right, shared between them; up to 50 for the time left
 * on its clock; 10 off a mistake and 15 off a hint, never more than half of what was solved; and 10
 * for a round with neither. A round the clock ended has nothing for speed.
 */
export function counted(parts: readonly Part[], n: number, ms: number, cap: number, cut = false): Round {
  const base = Math.round((SOLVE * parts.reduce((s, p) => s + p.share, 0)) / n), right = parts.length >= n && parts.every((p) => p.solved);
  const slips = parts.reduce((s, p) => s + p.slips, 0), hints = parts.reduce((s, p) => s + p.hints, 0), less = Math.min(Math.floor(base / 2), slips * SLIP + hints * HINT);
  return { base, speed: cut ? 0 : Math.round(SPEED * (base / SOLVE) * clamp(1 - ms / cap)), ms: Math.round(Math.max(0, ms)), solved: right, slips, hints, less, clean: right && base >= SOLVE && !slips && !hints ? CLEAN : 0, ...(cut ? { cut: true } : {}) };
}
/** Who took a round by points: -1 the first, 1 the second, 0 the same. */
export const tookIt = (a: Round, b: Round): -1 | 0 | 1 => (worth(a) === worth(b) ? 0 : worth(a) > worth(b) ? -1 : 1);
/** The same points after all the rounds: one short round more decides. */
export const tied = (a: readonly Round[], b: readonly Round[], total: number) => a.length >= total && b.length >= total && pointsOf(a.slice(0, total)) === pointsOf(b.slice(0, total));
