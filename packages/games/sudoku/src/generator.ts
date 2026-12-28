import type { Difficulty, Rng } from '@krazy/game-sdk';
import { CELLS } from './grid';
import { countSolutions, randomFullGrid } from './solver';
import { rateSudoku } from './rate';
import type { SudokuPuzzle } from './types';

/** Numbers given at each level, and the hardest step the board has to need: see rate.ts. */
const TARGET_GIVENS: Record<Difficulty, number> = { 1: 38, 2: 33, 3: 29, 4: 26, 5: 24 };
const TECHNIQUE: Record<Difficulty, number> = { 1: 1, 2: 1, 3: 2, 4: 3, 5: 4 };
/** Boards tried before settling for the closest one. A fixed number, so a seed always gives the same board. */
const TRIES = 80;

/** Deals a board that needs exactly the level's kind of thinking, and never a guess. */
export function generateSudoku(rng: Rng, difficulty: Difficulty): SudokuPuzzle {
  const want = TECHNIQUE[difficulty];
  let best: SudokuPuzzle | null = null, miss = Infinity;
  for (let i = 0; i < TRIES; i++) {
    const p = dig(rng.fork(`s${i}`), difficulty);
    const { technique } = rateSudoku(p.givens);
    const off = technique === 5 ? 10 : Math.abs(technique - want);
    if (off < miss) (miss = off), (best = p);
    if (!off) break;
  }
  return best!;
}

/**
 * Starts from a random full grid and removes cells in symmetric pairs, keeping a removal only
 * when the puzzle still has exactly one solution.
 */
function dig(rng: Rng, difficulty: Difficulty): SudokuPuzzle {
  const solution = randomFullGrid(rng.fork('fill'));
  const givens = solution.slice();
  const target = TARGET_GIVENS[difficulty];
  let count = CELLS;

  const order = rng.fork('dig').shuffle(Array.from({ length: Math.ceil(CELLS / 2) }, (_, i) => i));
  for (const cell of order) {
    if (count <= target) break;
    const mirror = CELLS - 1 - cell;
    const pair = cell === mirror ? [cell] : [cell, mirror];
    const saved = pair.map((c) => givens[c]!);
    for (const c of pair) givens[c] = 0;
    if (countSolutions(givens, 2) === 1) {
      count -= pair.length;
    } else {
      pair.forEach((c, i) => (givens[c] = saved[i]!));
    }
  }

  return { givens, solution, difficulty };
}
