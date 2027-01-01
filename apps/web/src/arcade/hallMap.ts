/*
 * The hall as a map of tiles: what stands where, where one stands to use it, and the way there.
 * Nothing here draws or touches the page.
 */
export { COLS, free, nearest, path } from './walk';
import { COLS } from './walk';
export const ROWS = 44;
/** Rows of the back wall. */
export const BACK = 4;

export type SpotId = 'claw' | 'wheel' | 'shoot' | 'pins' | 'prizes' | 'league' | 'packs' | 'night' | 'neon' | 'gold' | 'roof' | 'stage' | 'friends';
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
  { id: 'roof', box: [6.1, 0.8, 2, 3.2], stand: [7, 4], look: 'back' },
  { id: 'league', box: [16, 0.6, 6, 3.4], stand: [18, 4], look: 'back' },
  { id: 'wheel', box: [2, 8.5, 2, 3.5], stand: [2, 12], look: 'back' },
  { id: 'shoot', box: [5, 8.5, 2, 3.5], stand: [5, 12], look: 'back' },
  { id: 'pins', box: [2, 14.5, 2, 3.5], stand: [2, 18], look: 'back' },
  { id: 'prizes', box: [15, 7.2, 7, 4.8], stand: [18, 12], look: 'back' },
  { id: 'packs', box: [10, 14.2, 4, 3.8], stand: [12, 18], look: 'back' },
  { id: 'neon', box: [1, 20, 8, 8], stand: [9, 24], look: 'left' },
  { id: 'gold', box: [15, 20, 8, 8], stand: [14, 24], look: 'right' },
  { id: 'stage', box: [2, 31, 9, 6], stand: [6, 37], look: 'back' },
  { id: 'friends', box: [14, 31, 8, 6], stand: [17, 37], look: 'back' },
];
export const spotById = (id: SpotId) => SPOTS.find((s) => s.id === id)!;

type Rect = readonly [x: number, y: number, w: number, h: number];
const SOLID: readonly Rect[] = [
  [0, 0, COLS, BACK], [0, 0, 1, ROWS], [COLS - 1, 0, 1, ROWS], [0, ROWS - 1, COLS, 1],
  [10, 5, 4, 3], [2, 10, 2, 2], [5, 10, 2, 2], [2, 16, 2, 2], [15, 9, 7, 3], [10, 16, 4, 2],
  // The wings: a low wall round each, with a way in.
  [1, 20, 8, 1], [8, 20, 1, 4], [8, 26, 1, 3], [1, 29, 8, 1], [15, 20, 8, 1], [15, 20, 1, 4], [15, 26, 1, 3], [15, 29, 8, 1],
];
/** The stage, and the sofa of the friends' corner with the wall behind it. */
const BUILT: readonly Rect[] = [[2, 33, 9, 4], [14, 34, 8, 2]];
export const LOW_WALLS: readonly Rect[] = SOLID.slice(10);
export const PLANTS: readonly (readonly [number, number])[] = [[1, 5], [22, 5], [14, 14], [9, 28], [14, 28], [1, 41], [22, 41], [12, 31]];
/** In the neon wing a dummy in the clothes of each set; in the gold one the machines nearest to gold, two tiles each. */
export const PEDESTALS: Readonly<Record<'neon' | 'gold', readonly (readonly [number, number])[]>> = {
  neon: [[2, 22], [4, 22], [6, 22], [2, 26], [4, 26], [6, 26]],
  gold: [[17, 22], [19, 22], [21, 22], [17, 26], [19, 26], [21, 26]],
};
export const GATES = { neon: [8, 24], gold: [15, 24] } as const;
export const inWing = (x: number, y: number): 'neon' | 'gold' | null => (y > 20 && y < 29 ? (x > 0 && x < 8 ? 'neon' : x > 15 && x < COLS - 1 ? 'gold' : null) : null);

/** What can't be walked on. `open`: the wings this player has reached. */
export const OUT = [11, 12] as const;
export function solidMap(open: { readonly neon: boolean; readonly gold: boolean }): Uint8Array {
  const m = new Uint8Array(COLS * ROWS);
  const fill = ([x, y, w, h]: Rect) => {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) m[j * COLS + i] = 1;
  };
  [...SOLID, ...BUILT].forEach(fill);
  // Below, the way to one's own part.
  for (const x of OUT) m[(ROWS - 1) * COLS + x] = 0;
  for (const [x, y] of [...PLANTS, ...PEDESTALS.neon, ...PEDESTALS.gold]) fill([x, y, 1, 1]);
  for (const [x, y] of PEDESTALS.gold) fill([x, y, 2, 1]);
  if (!open.neon) fill([GATES.neon[0], GATES.neon[1], 1, 2]);
  if (!open.gold) fill([GATES.gold[0], GATES.gold[1], 1, 2]);
  return m;
}
