import type { Rng } from './rng';
import type { Competition } from './competition';

export type GameId = string;
export type Difficulty = 1 | 2 | 3 | 4 | 5;

export const DIFFICULTIES: readonly Difficulty[] = [1, 2, 3, 4, 5];

export type GameCategory = 'challenges' | 'logic' | 'spatial' | 'words' | 'numbers' | 'geography' | 'memory';

export interface GameMeta {
  readonly id: GameId;
  /** Display name in Hebrew. */
  readonly name: string;
  /** One short line shown on the game card. */
  readonly tagline: string;
  readonly category: GameCategory;
  /** How to play, one short sentence per line, shown from the "?" button and on first play. */
  readonly howTo: readonly string[];
  /** A once-a-day game first (Worldle, the crossword...): opening it goes to today's puzzle. */
  readonly daily?: boolean;
  /** Rough minutes for a medium puzzle, shown on cards. */
  readonly minutes: number;
  /** Target time per level for timed games: beat it for three stars. */
  readonly parMs?: Readonly<Record<Difficulty, number>>;
}

/**
 * The single contract every game implements. The app knows nothing about any specific game:
 * adding a game means writing a module, never touching the shell (Open/Closed).
 *
 * `applyMove` must be pure, so undo/redo, replays and live races come for free.
 */
export interface GameModule<TPuzzle, TState, TMove> {
  readonly meta: GameMeta;
  readonly competition: Competition<TPuzzle, TState>;
  generate(rng: Rng, difficulty: Difficulty): TPuzzle;
  createState(puzzle: TPuzzle): TState;
  applyMove(puzzle: TPuzzle, state: TState, move: TMove): TState;
  isSolved(puzzle: TPuzzle, state: TState): boolean;
  /** False when a move only changed a message (a refused word): undo then skips over it. */
  isStep?(before: TState, after: TState): boolean;
  /** For games that can be lost (out of guesses): finished without a solve. */
  isOver?(puzzle: TPuzzle, state: TState): boolean;
  /**
   * The same puzzle without lives, for a match between friends: a mistake costs time, never the
   * game. Only games that count hearts have it.
   */
  endless?(puzzle: TPuzzle): TPuzzle;
  /**
   * The short cut of a puzzle, for a drawn round of a match: fewer cards, guesses or things to
   * find. Null when this one does not make a short one, and another is dealt.
   */
  short?(puzzle: TPuzzle): TPuzzle | null;
  hint?(puzzle: TPuzzle, state: TState): TMove | null;
  /**
   * A nudge: a pointer in the right direction, never the answer itself ("look at row 4: one
   * square there has a single option"). The hint button offers this first; `hint` (which may
   * fill something in) only comes after three nudges, on an explicit ask. Text may use
   * [feminine|masculine]. `level` counts the nudges already given at this position (0, 1,
   * 2…): each one may say a little more, but never the answer itself.
   */
  nudge?(puzzle: TPuzzle, state: TState, level: number): string | null;
  /** Shown after a loss, e.g. Wordle's hidden word. */
  describeSolution?(puzzle: TPuzzle): string;
  serializePuzzle(puzzle: TPuzzle): string;
  deserializePuzzle(raw: string): TPuzzle;
  serializeState(state: TState): string;
  deserializeState(raw: string): TState;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyGameModule = GameModule<any, any, any>;
