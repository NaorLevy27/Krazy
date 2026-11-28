import type { Rng } from '@krazy/game-sdk';

/** A rectangular grid with cells indexed row-major: i = r * cols + c. */
export interface Grid {
  readonly rows: number;
  readonly cols: number;
}

export const cellOf = (g: Grid, r: number, c: number) => r * g.cols + c;
export const rowOf = (g: Grid, i: number) => Math.floor(i / g.cols);
export const colOf = (g: Grid, i: number) => i % g.cols;

/** Orthogonal neighbors. */
export function neighbors(g: Grid, i: number): number[] {
  const r = rowOf(g, i), c = colOf(g, i);
  const out: number[] = [];
  if (r > 0) out.push(i - g.cols);
  if (c < g.cols - 1) out.push(i + 1);
  if (r < g.rows - 1) out.push(i + g.cols);
  if (c > 0) out.push(i - 1);
  return out;
}

export const adjacent = (g: Grid, a: number, b: number) => neighbors(g, a).includes(b);

/** All 8 surrounding cells. */
export function around(g: Grid, i: number): number[] {
  const r = rowOf(g, i), c = colOf(g, i);
  const out: number[] = [];
  for (let dr = -1; dr <= 1; dr++)
    for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const rr = r + dr, cc = c + dc;
      if (rr >= 0 && cc >= 0 && rr < g.rows && cc < g.cols) out.push(cellOf(g, rr, cc));
    }
  return out;
}

/**
 * A uniformly-mixed random Hamiltonian path (visits every cell once), using the backbite
 * move: start from a serpentine and repeatedly reverse the path tail at a random neighbor.
 * Always succeeds, on any grid size.
 */
export function randomHamiltonianPath(g: Grid, rng: Rng, mixing = 20): number[] {
  const n = g.rows * g.cols;
  let path: number[] = [];
  for (let r = 0; r < g.rows; r++) {
    for (let k = 0; k < g.cols; k++) path.push(cellOf(g, r, r % 2 === 0 ? k : g.cols - 1 - k));
  }
  const steps = n * mixing;
  for (let s = 0; s < steps; s++) {
    if (rng.next() < 0.5) path.reverse();
    const end = path[path.length - 1]!;
    const opts = neighbors(g, end).filter((x) => x !== path[path.length - 2]);
    const pick = rng.pick(opts);
    const idx = path.indexOf(pick);
    // Reverse the segment after `pick`, so the path now ends at the old successor of `pick`.
    path = [...path.slice(0, idx + 1), ...path.slice(idx + 1).reverse()];
  }
  return path;
}

export function isHamiltonianPath(g: Grid, path: readonly number[]): boolean {
  if (path.length !== g.rows * g.cols || new Set(path).size !== path.length) return false;
  for (let i = 1; i < path.length; i++) if (!adjacent(g, path[i - 1]!, path[i]!)) return false;
  return true;
}
