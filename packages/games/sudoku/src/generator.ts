import type { Difficulty, Rng } from '@krazy/game-sdk';
import { CELLS } from './grid';
import { countSolutions, randomFullGrid } from './solver';
import type { SudokuPuzzle } from './types';

/** Target number of givens per level. Fewer givens = harder. */
const TARGET_GIVENS: Record<Difficulty, number> = { 1: 36, 2: 32, 3: 30, 4: 27, 5: 24 };

/**
 * Starts from a random full grid and removes cells in symmetric pairs, keeping a removal only
 * when the puzzle still has exactly one solution.
 */
export function generateSudoku(rng: Rng, difficulty: Difficulty): SudokuPuzzle {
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
