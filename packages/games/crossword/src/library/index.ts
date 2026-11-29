import english10x8 from './english-10x8.json';
import english8x7 from './english-8x7.json';
import english9x8 from './english-9x8.json';
import mixed10x10 from './mixed-10x10.json';
import mixed11x11 from './mixed-11x11.json';

/*
 * Ready-made full fills, built offline by scripts/build-library.ts. Each grid word is
 * [word, row, col, 0 across | 1 down, clue row, clue col, arrow]. Clues are not stored:
 * they are chosen when a puzzle is dealt, to suit the level.
 */
export type LibraryWord = readonly [string, number, number, number, number, number, string];
export interface Library {
  readonly rows: number;
  readonly cols: number;
  readonly grids: readonly (readonly LibraryWord[])[];
}

const asLib = (x: unknown) => x as Library;
export const LIBRARY: Record<'mixed' | 'english', Record<string, Library>> = {
  mixed: { '10x10': asLib(mixed10x10), '11x11': asLib(mixed11x11) },
  english: { '8x7': asLib(english8x7), '9x8': asLib(english9x8), '10x8': asLib(english10x8) },
};
