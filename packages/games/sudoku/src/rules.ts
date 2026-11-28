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
