import type { Rng } from '@krazy/game-sdk';
import { ALL_DIGITS, CELLS, bit, boxOf, colOf, digitsOf, popcount, rowOf } from './grid';

/** Bitmask backtracking with "fewest candidates first". Fast enough to run on every removal. */
class Search {
  private readonly rows = new Array<number>(9).fill(0);
  private readonly cols = new Array<number>(9).fill(0);
  private readonly boxes = new Array<number>(9).fill(0);
  readonly grid: number[];

  constructor(grid: readonly number[]) {
    this.grid = grid.slice();
  }

  /** False when the givens already contradict each other. */
  init(): boolean {
    for (let cell = 0; cell < CELLS; cell++) {
      const d = this.grid[cell]!;
      if (d === 0) continue;
      const m = bit(d);
      const r = rowOf(cell), c = colOf(cell), b = boxOf(cell);
      if ((this.rows[r]! | this.cols[c]! | this.boxes[b]!) & m) return false;
      this.place(cell, d);
    }
    return true;
  }

  candidates(cell: number): number {
    return ALL_DIGITS & ~(this.rows[rowOf(cell)]! | this.cols[colOf(cell)]! | this.boxes[boxOf(cell)]!);
  }

  place(cell: number, d: number): void {
    const m = bit(d);
    this.grid[cell] = d;
    this.rows[rowOf(cell)]! |= m;
    this.cols[colOf(cell)]! |= m;
    this.boxes[boxOf(cell)]! |= m;
  }

  unplace(cell: number, d: number): void {
    const m = ~bit(d);
    this.grid[cell] = 0;
    this.rows[rowOf(cell)]! &= m;
    this.cols[colOf(cell)]! &= m;
    this.boxes[boxOf(cell)]! &= m;
  }

  /** The empty cell with the fewest candidates, or -1 when the grid is full. */
  pickCell(): { cell: number; mask: number } {
    let best = -1;
    let bestMask = 0;
    let bestCount = 10;
    for (let cell = 0; cell < CELLS; cell++) {
      if (this.grid[cell] !== 0) continue;
      const mask = this.candidates(cell);
      const count = popcount(mask);
      if (count < bestCount) {
        best = cell;
        bestMask = mask;
        bestCount = count;
        if (count <= 1) break;
      }
    }
    return { cell: best, mask: bestMask };
  }
}

/** Counts solutions, stopping at `limit`. Uniqueness check = countSolutions(grid, 2) === 1. */
export function countSolutions(grid: readonly number[], limit = 2): number {
  const s = new Search(grid);
  if (!s.init()) return 0;
  let found = 0;
  const walk = (): void => {
    const { cell, mask } = s.pickCell();
    if (cell === -1) {
      found++;
      return;
    }
    for (const d of digitsOf(mask)) {
      s.place(cell, d);
      walk();
      s.unplace(cell, d);
      if (found >= limit) return;
    }
  };
  walk();
  return found;
}

export function solve(grid: readonly number[]): number[] | null {
  const s = new Search(grid);
  if (!s.init()) return null;
  const walk = (): boolean => {
    const { cell, mask } = s.pickCell();
    if (cell === -1) return true;
    for (const d of digitsOf(mask)) {
      s.place(cell, d);
      if (walk()) return true;
      s.unplace(cell, d);
    }
    return false;
  };
  return walk() ? s.grid : null;
}

/** A random complete grid, driven by the seeded rng. */
export function randomFullGrid(rng: Rng): number[] {
  const s = new Search(new Array<number>(CELLS).fill(0));
  s.init();
  const walk = (): boolean => {
    const { cell, mask } = s.pickCell();
    if (cell === -1) return true;
    for (const d of rng.shuffle(digitsOf(mask))) {
      s.place(cell, d);
      if (walk()) return true;
      s.unplace(cell, d);
    }
    return false;
  };
  if (!walk()) throw new Error('Failed to build a full sudoku grid');
  return s.grid;
}
