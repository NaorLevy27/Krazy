import { compareBy, type GameModule } from '@krazy/game-sdk';
import { generateSudoku } from './generator';
import { applyMove, createState, hint, isSolved, nudge } from './rules';
import type { SudokuMove, SudokuPuzzle, SudokuState } from './types';

export type { SudokuMove, SudokuPuzzle, SudokuState } from './types';
export { conflicts, digitCounts, isUnique } from './rules';
export { PEERS, rowOf, colOf, boxOf, digitsOf } from './grid';

export const sudoku: GameModule<SudokuPuzzle, SudokuState, SudokuMove> = {
  meta: {
    id: 'sudoku',
    name: 'סודוקו',
    tagline: 'ספרות בלי חזרות בשורה, בטור ובריבוע',
    howTo: [
      'ממלאים את הלוח בספרות 1 עד 9.',
      'בכל שורה, בכל טור ובכל ריבוע 3×3 כל ספרה מופיעה פעם אחת בלבד.',
      'בוחרים משבצת ואז ספרה. במצב ״הערות״ אפשר לרשום אפשרויות קטנות.',
      'יש רק פתרון אחד, ותמיד אפשר להגיע אליו בלי לנחש.',
    ],
    category: 'logic',
    minutes: 10,
    parMs: { 1: 5 * 60_000, 2: 8 * 60_000, 3: 12 * 60_000, 4: 17 * 60_000, 5: 25 * 60_000 },
  },

  competition: {
    rule: 'first-to-solve',
    progress(puzzle, state) {
      let open = 0;
      let done = 0;
      puzzle.givens.forEach((g, i) => {
        if (g !== 0) return;
        open++;
        if (state.values[i] === puzzle.solution[i]) done++;
      });
      return open === 0 ? 1 : done / open;
    },
    result(puzzle, state, timeMs) {
      return {
        solved: isSolved(puzzle, state),
        timeMs,
        moves: state.moves,
        mistakes: state.mistakes,
        hintsUsed: state.hintsUsed,
      };
    },
    compare: compareBy['first-to-solve'],
  },

  generate: generateSudoku,
  createState,
  applyMove,
  isSolved,
  hint,
  nudge: (p: SudokuPuzzle, s: SudokuState, lv: number) => nudge(p, s, lv),
  serializePuzzle: (p) => JSON.stringify(p),
  deserializePuzzle: (raw) => JSON.parse(raw) as SudokuPuzzle,
  serializeState: (s) => JSON.stringify(s),
  deserializeState: (raw) => JSON.parse(raw) as SudokuState,
};
