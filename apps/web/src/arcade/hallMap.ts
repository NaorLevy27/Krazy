/*
 * The hall as a map of tiles: what stands where, where one stands to use it, and the way there.
 * Nothing here draws or touches the page.
 */
export const COLS = 24;
export const ROWS = 30;
/** Rows of the back wall. */
export const BACK = 4;

export type SpotId = 'claw' | 'wheel' | 'shoot' | 'pins' | 'prizes' | 'shelf' | 'packs' | 'night' | 'neon' | 'gold';
export interface Spot {
  readonly id: SpotId;
  /** The part one can tap, in tiles. */
  readonly box: readonly [x: number, y: number, w: number, h: number];
  /** The tile one stands on to use it. */
  readonly stand: readonly [number, number];
  /** Which way one looks there. */
  readonly look: 'back' | 'left' | 'right';
}
export const SPOTS: readonly Spot[] = [
  { id: 'claw', box: [10, 2.2, 4, 5.8], stand: [12, 8], look: 'back' },
  { id: 'night', box: [3, 1, 3, 3], stand: [4, 4], look: 'back' },
  { id: 'shelf', box: [16, 0.6, 6, 3.4], stand: [18, 4], look: 'back' },
  { id: 'wheel', box: [2, 8.5, 2, 3.5], stand: [2, 12], look: 'back' },
  { id: 'shoot', box: [5, 8.5, 2, 3.5], stand: [5, 12], look: 'back' },
  { id: 'pins', box: [2, 14.5, 2, 3.5], stand: [2, 18], look: 'back' },
  { id: 'prizes', box: [15, 7.2, 7, 4.8], stand: [18, 12], look: 'back' },
  { id: 'packs', box: [10, 14.2, 4, 3.8], stand: [12, 18], look: 'back' },
  { id: 'neon', box: [1, 20, 8, 8], stand: [9, 24], look: 'left' },
  { id: 'gold', box: [15, 20, 8, 8], stand: [14, 24], look: 'right' },
];
export const spotById = (id: SpotId) => SPOTS.find((s) => s.id === id)!;

type Rect = readonly [x: number, y: number, w: number, h: number];
const SOLID: readonly Rect[] = [
  [0, 0, COLS, BACK], [0, 0, 1, ROWS], [COLS - 1, 0, 1, ROWS], [0, ROWS - 1, COLS, 1],
  [10, 5, 4, 3], [2, 10, 2, 2], [5, 10, 2, 2], [2, 16, 2, 2], [15, 9, 7, 3], [10, 16, 4, 2],
  // The wings: a low wall round each, with a way in.
  [1, 20, 8, 1], [8, 20, 1, 4], [8, 26, 1, 3], [15, 20, 8, 1], [15, 20, 1, 4], [15, 26, 1, 3],
];
export const LOW_WALLS: readonly Rect[] = SOLID.slice(10);
export const PLANTS: readonly (readonly [number, number])[] = [[1, 5], [22, 5], [8, 5], [14, 14], [9, 28], [14, 28]];
/** Where the Krazyks of each wing stand. */
export const PEDESTALS: Readonly<Record<'neon' | 'gold', readonly (readonly [number, number])[]>> = {
  neon: [[2, 22], [4, 22], [6, 22], [2, 26], [4, 26], [6, 26]],
  gold: [[17, 22], [19, 22], [21, 22], [17, 26], [19, 26], [21, 26]],
};
export const GATES = { neon: [8, 24], gold: [15, 24] } as const;
export const inWing = (x: number, y: number): 'neon' | 'gold' | null => (y > 20 && y < ROWS - 1 ? (x > 0 && x < 8 ? 'neon' : x > 15 && x < COLS - 1 ? 'gold' : null) : null);

/** What can't be walked on. `open`: the wings this player has reached. */
export function solidMap(open: { readonly neon: boolean; readonly gold: boolean }): Uint8Array {
  const m = new Uint8Array(COLS * ROWS);
  const fill = ([x, y, w, h]: Rect) => {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) m[j * COLS + i] = 1;
  };
  SOLID.forEach(fill);
  for (const [x, y] of [...PLANTS, ...PEDESTALS.neon, ...PEDESTALS.gold]) fill([x, y, 1, 1]);
  if (!open.neon) fill([GATES.neon[0], GATES.neon[1], 1, 2]);
  if (!open.gold) fill([GATES.gold[0], GATES.gold[1], 1, 2]);
  return m;
}
export const free = (m: Uint8Array, x: number, y: number) => x >= 0 && y >= 0 && x < COLS && y < ROWS && !m[y * COLS + x];

/** The nearest free tile to one that may not be. */
export function nearest(m: Uint8Array, x: number, y: number): readonly [number, number] | null {
  for (let d = 0; d < 8; d++) {
    let best: readonly [number, number] | null = null, far = Infinity;
    for (let j = -d; j <= d; j++)
      for (let i = -d; i <= d; i++) {
        const k = i * i + j * j;
        if (Math.max(Math.abs(i), Math.abs(j)) === d && k < far && free(m, x + i, y + j)) (best = [x + i, y + j]), (far = k);
      }
    if (best) return best;
  }
  return null;
}

const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;
/** The shortest way, tile by tile, never cutting a corner. Empty when already there or shut out. */
export function path(m: Uint8Array, from: readonly [number, number], to: readonly [number, number]): readonly (readonly [number, number])[] {
  const at = (x: number, y: number) => y * COLS + x;
  const start = at(...from), goal = at(...to);
  if (start === goal || !free(m, ...to)) return [];
  const cost = new Float32Array(COLS * ROWS).fill(Infinity), came = new Int32Array(COLS * ROWS).fill(-1);
  cost[start] = 0;
  // Few enough tiles for a plain list.
  const open = [start];
  while (open.length) {
    let k = 0;
    for (let i = 1; i < open.length; i++) if (cost[open[i]!]! < cost[open[k]!]!) k = i;
    const here = open.splice(k, 1)[0]!;
    if (here === goal) break;
    const x = here % COLS, y = Math.floor(here / COLS);
    for (const [i, j] of STEPS) {
      if (!free(m, x + i, y + j) || (i && j && (!free(m, x + i, y) || !free(m, x, y + j)))) continue;
      const n = at(x + i, y + j), c = cost[here]! + (i && j ? 1.415 : 1);
      if (c < cost[n]! - 1e-4) {
        cost[n] = c;
        came[n] = here;
        if (!open.includes(n)) open.push(n);
      }
    }
  }
  if (came[goal]! < 0) return [];
  const out: (readonly [number, number])[] = [];
  for (let n = goal; n !== start; n = came[n]!) out.unshift([n % COLS, Math.floor(n / COLS)]);
  return out;
}
