import type { Difficulty } from '@krazy/game-sdk';

export interface SudokuPuzzle {
  /** 81 cells, 0 = empty. */
  readonly givens: readonly number[];
  readonly solution: readonly number[];
  readonly difficulty: Difficulty;
}

export interface SudokuState {
  /** 81 cells, 0 = empty. Givens are copied in. */
  readonly values: readonly number[];
  /** 81 bitmasks of pencil marks (bit d = digit d). */
  readonly notes: readonly number[];
  readonly moves: number;
  readonly mistakes: number;
  readonly hintsUsed: number;
}

export type SudokuMove =
  | { readonly kind: 'set'; readonly cell: number; readonly digit: number }
  | { readonly kind: 'note'; readonly cell: number; readonly digit: number }
  | { readonly kind: 'erase'; readonly cell: number }
  | { readonly kind: 'hint'; readonly cell: number; readonly digit: number };
