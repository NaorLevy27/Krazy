import { CELLS, PEERS, bit, popcount } from './grid';
import { countSolutions } from './solver';
import type { SudokuMove, SudokuPuzzle, SudokuState } from './types';

export function createState(puzzle: SudokuPuzzle): SudokuState {
  return {
    values: puzzle.givens.slice(),
    notes: new Array<number>(CELLS).fill(0),
    moves: 0,
    mistakes: 0,
    hintsUsed: 0,
  };
}

const isGiven = (puzzle: SudokuPuzzle, cell: number): boolean => puzzle.givens[cell] !== 0;

/** Placing a digit clears that digit from the notes of every peer, the way people expect. */
function placeDigit(state: SudokuState, cell: number, digit: number): { values: number[]; notes: number[] } {
  const values = state.values.slice();
  const notes = state.notes.slice();
  values[cell] = digit;
  notes[cell] = 0;
  const clear = ~bit(digit);
  for (const peer of PEERS[cell]!) notes[peer]! &= clear;
  return { values, notes };
}

export function applyMove(puzzle: SudokuPuzzle, state: SudokuState, move: SudokuMove): SudokuState {
  if (isGiven(puzzle, move.cell)) return state;

  switch (move.kind) {
    case 'set': {
      if (state.values[move.cell] === move.digit) return state;
      const wrong = puzzle.solution[move.cell] !== move.digit;
      return {
        ...state,
        ...placeDigit(state, move.cell, move.digit),
        moves: state.moves + 1,
        mistakes: state.mistakes + (wrong ? 1 : 0),
      };
    }
    case 'hint': {
      if (state.values[move.cell] === puzzle.solution[move.cell]) return state;
      return {
        ...state,
        ...placeDigit(state, move.cell, puzzle.solution[move.cell]!),
        moves: state.moves + 1,
        hintsUsed: state.hintsUsed + 1,
      };
    }
    case 'note': {
      if (state.values[move.cell] !== 0) return state;
      const notes = state.notes.slice();
      notes[move.cell] = notes[move.cell]! ^ bit(move.digit);
      return { ...state, notes, moves: state.moves + 1 };
    }
    case 'erase': {
      if (state.values[move.cell] === 0 && state.notes[move.cell] === 0) return state;
      const values = state.values.slice();
      const notes = state.notes.slice();
      values[move.cell] = 0;
      notes[move.cell] = 0;
      return { ...state, values, notes, moves: state.moves + 1 };
    }
  }
}

export function isSolved(puzzle: SudokuPuzzle, state: SudokuState): boolean {
  return state.values.every((v, i) => v === puzzle.solution[i]);
}

/** Cells holding a digit that clashes with a peer. Shown in red. */
export function conflicts(state: SudokuState): Set<number> {
  const out = new Set<number>();
  for (let cell = 0; cell < CELLS; cell++) {
    const d = state.values[cell];
    if (!d) continue;
    for (const peer of PEERS[cell]!) {
      if (state.values[peer] === d) {
        out.add(cell);
        break;
      }
    }
  }
  return out;
}

/** How many of each digit are placed correctly, so the pad can retire finished digits. */
export function digitCounts(puzzle: SudokuPuzzle, state: SudokuState): number[] {
  const counts = new Array<number>(10).fill(0);
  state.values.forEach((v, i) => {
    if (v && v === puzzle.solution[i]) counts[v]!++;
  });
  return counts;
}

/** Hints the empty or wrong cell with the fewest open options among its peers. */
export function hint(puzzle: SudokuPuzzle, state: SudokuState): SudokuMove | null {
  let best = -1;
  let bestScore = Infinity;
  for (let cell = 0; cell < CELLS; cell++) {
    if (state.values[cell] === puzzle.solution[cell]) continue;
    let used = 0;
    for (const peer of PEERS[cell]!) if (state.values[peer]) used |= bit(state.values[peer]!);
    const open = 9 - popcount(used);
    if (open < bestScore) {
      best = cell;
      bestScore = open;
    }
  }
  return best === -1 ? null : { kind: 'hint', cell: best, digit: puzzle.solution[best]! };
}

export function isUnique(puzzle: SudokuPuzzle): boolean {
  return countSolutions(puzzle.givens, 2) === 1;
}


const ROW_NAME = (cell: number) => Math.floor(cell / 9) + 1;
const COL_NAME = (cell: number) => (cell % 9) + 1;
const BOX_NAME = (cell: number) => Math.floor(Math.floor(cell / 9) / 3) * 3 + Math.floor((cell % 9) / 3) + 1;

/**
 * Points the way without giving a digit: a wrong digit's row first, else the line or box
 * where a square has only one option left (or a digit has only one home).
 */
export function nudge(puzzle: SudokuPuzzle, state: SudokuState, level = 0): string | null {
  const wrong = state.values.findIndex((v, i) => v !== 0 && v !== puzzle.solution[i]);
  if (wrong >= 0) return level === 0 ? `משהו לא מסתדר בשורה ${ROW_NAME(wrong)}. כדאי לבדוק שם שוב את הספרות.` : `הספרה בשורה ${ROW_NAME(wrong)}, עמודה ${COL_NAME(wrong)} לא במקומה.`;
  // A square with a single option left.
  for (let cell = 0; cell < CELLS; cell++) {
    if (state.values[cell]) continue;
    let used = 0;
    for (const peer of PEERS[cell]!) if (state.values[peer]) used |= bit(state.values[peer]!);
    if (9 - popcount(used) === 1) {
      if (level >= 1) {
        const seen = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => used & bit(d));
        return level === 1
          ? `[הסתכלי|הסתכל] על המשבצת בשורה ${ROW_NAME(cell)}, עמודה ${COL_NAME(cell)}: יש לה רק אפשרות אחת.`
          : `בשורה, בעמודה ובריבוע של המשבצת בשורה ${ROW_NAME(cell)}, עמודה ${COL_NAME(cell)} כבר יש ${seen.join(', ')}. איזו ספרה נשארה?`;
      }
      return `בשורה ${ROW_NAME(cell)} יש משבצת שנשארה לה רק אפשרות אחת. [חפשי|חפש] אותה בעמודה ${COL_NAME(cell)}, ו[תבדקי|תבדוק] אילו ספרות כבר בשורה, בעמודה ובריבוע.`;
    }
  }
  // A digit with one home in a box.
  for (let box = 0; box < 9; box++) {
    const cells = Array.from({ length: 9 }, (_, k) => (Math.floor(box / 3) * 3 + Math.floor(k / 3)) * 9 + (box % 3) * 3 + (k % 3));
    for (let d = 1; d <= 9; d++) {
      if (cells.some((c) => state.values[c] === d)) continue;
      const homes = cells.filter((c) => !state.values[c] && !PEERS[c]!.some((p) => state.values[p] === d));
      if (homes.length === 1) {
        const box = BOX_NAME(homes[0]!);
        if (level === 0) return `בריבוע ${box} יש ספרה שיש לה רק מקום אחד. [נסי|נסה] לעבור על הספרות שחסרות בו.`;
        if (level === 1) return `בריבוע ${box}, לספרה ${d} יש רק מקום אחד. איפה היא לא יכולה להיות?`;
        return `בריבוע ${box}, הספרה ${d} נכנסת לשורה ${ROW_NAME(homes[0]!)}. באיזו משבצת שם?`;
      }
    }
  }
  const empty = state.values.findIndex((v) => v === 0);
  return empty >= 0 ? `כדאי להתחיל מהריבוע ${BOX_NAME(empty)}: [כתבי|כתוב] בעיפרון את האפשרויות בכל משבצת ריקה, ו[תראי|תראה] מה נשאר.` : null;
}
