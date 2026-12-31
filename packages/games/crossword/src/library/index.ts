import english10x10 from './english-10x10.json';
import mixed10x10 from './mixed-10x10.json';

/*
 * Ready-made full fills, built offline by scripts/fill.c and picked by
 * scripts/select.py (scripts/README.md). Each grid word is
 * [word, row, col, 0 across | 1 down, clue row, clue col, arrow]. Clues are not stored:
 * they are chosen when a puzzle is dealt, to suit the level.
 */
export type LibraryWord = readonly [string, number, number, number, number, number, string];
export interface Library {
  readonly rows: number;
  readonly cols: number;
  readonly grids: readonly (readonly LibraryWord[])[];
  /** So many at the start are the first level's: everyday words only, no names and nothing one has to have studied. */
  readonly first?: number;
}

const asLib = (x: unknown) => x as Library;
export const LIBRARY: Record<'mixed' | 'english', Record<string, Library>> = {
  mixed: { '10x10': asLib(mixed10x10) },
  english: { '10x10': asLib(english10x10) },
};
