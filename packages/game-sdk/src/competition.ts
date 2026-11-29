export interface GameResult {
  readonly solved: boolean;
  readonly timeMs: number;
  readonly moves: number;
  readonly mistakes: number;
  readonly hintsUsed: number;
  /** Games with open scoring (2048, word hunts) report points here. */
  readonly score?: number;
  /** Guessing games (Wordle, Bulls & Cows) report attempts here. */
  readonly attempts?: number;
}

export type WinRule = 'first-to-solve' | 'fewest-moves' | 'high-score' | 'fewest-attempts';

/** -1: a wins, 1: b wins, 0: draw. */
export type Verdict = -1 | 0 | 1;

export interface Competition<TPuzzle, TState> {
  readonly rule: WinRule;
  /** 0..1, drives the opponent's live progress bar during a race. */
  progress(puzzle: TPuzzle, state: TState): number;
  result(puzzle: TPuzzle, state: TState, timeMs: number): GameResult;
  compare(a: GameResult, b: GameResult): Verdict;
  /**
   * The 1–3 star rating of a solved puzzle, for games whose quality the generic rules (time
   * against par, number of attempts) don't capture. `why` explains it in a line.
   */
  rate?(result: GameResult): { readonly rating: 1 | 2 | 3; readonly why: string };
}

type Key = (r: GameResult) => number;

/** Compares by a chain of keys, lower is better for each. */
function byKeys(...keys: Key[]): (a: GameResult, b: GameResult) => Verdict {
  return (a, b) => {
    if (a.solved !== b.solved) return a.solved ? -1 : 1;
    for (const key of keys) {
      const diff = key(a) - key(b);
      if (diff !== 0) return diff < 0 ? -1 : 1;
    }
    return 0;
  };
}

const penalty: Key = (r) => r.mistakes + r.hintsUsed * 2;

export const MISTAKE_PENALTY_MS = 10_000;
export const HINT_PENALTY_MS = 30_000;

/** Race time with penalties, so a hint-heavy solve can't beat a clean one on speed alone. */
export function effectiveTime(r: GameResult): number {
  return r.timeMs + r.mistakes * MISTAKE_PENALTY_MS + r.hintsUsed * HINT_PENALTY_MS;
}

/** Ready-made comparators: each game picks the one matching its family. */
export const compareBy: Record<WinRule, (a: GameResult, b: GameResult) => Verdict> = {
  'first-to-solve': byKeys(effectiveTime, penalty),
  'fewest-moves': byKeys((r) => r.moves, (r) => r.timeMs),
  'high-score': byKeys((r) => -(r.score ?? 0), (r) => r.timeMs),
  'fewest-attempts': byKeys((r) => r.attempts ?? Number.MAX_SAFE_INTEGER, (r) => r.timeMs),
};

/**
 * Handicap: scales a player's time by their rating gap in this game, so a stronger player
 * needs to be clearly faster to win. A factor of 1 turns it off.
 */
export function withHandicap(result: GameResult, factor: number): GameResult {
  return { ...result, timeMs: Math.round(result.timeMs * factor) };
}
