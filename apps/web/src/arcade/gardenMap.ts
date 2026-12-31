import type { Ground, PlantId } from '@krazy/ui';
import { COLS, nearest } from './walk';

/* The garden as a map of tiles: the same walking as in the hall, on other ground. */
export const ROWS = 40;
export type PlaceId = 'case' | 'out' | 'camp';
export interface Place {
  readonly id: PlaceId;
  readonly box: readonly [x: number, y: number, w: number, h: number];
  readonly stand: readonly [number, number];
  readonly look: 'back' | undefined;
}
export const PLACES: readonly Place[] = [
  { id: 'case', box: [7, 1.5, 10, 5.5], stand: [12, 7], look: 'back' },
  { id: 'out', box: [10, 36.2, 4, 2.8], stand: [12, 37], look: undefined },
  { id: 'camp', box: [17, 7.6, 4, 3.4], stand: [18, 11], look: 'back' },
];
export const placeById = (id: PlaceId) => PLACES.find((p) => p.id === id)!;

const POND = { x: 5, y: 28, rx: 3.4, ry: 2.3 }, LAKE = { x: 19, y: 14, rx: 3.1, ry: 2.4 };
const within = (o: typeof POND, x: number, y: number) => ((x - o.x) / o.rx) ** 2 + ((y - o.y) / o.ry) ** 2 <= 1;
export function ground(x: number, y: number): Ground {
  if (x < 1 || x >= COLS - 1 || y < 2 || y >= ROWS - 1) return y >= ROWS - 1 && (x === 11 || x === 12) ? 'path' : 'hedge';
  if (within(POND, x, y) || within(LAKE, x, y)) return 'water';
  // Up from the way in to the shelf, a round place about the fountain, and a loop past each pond.
  const ring = Math.hypot(x - 11.5, (y - 20.5) * 1.1);
  if (ring < 4.6) return 'path';
  if ((x === 11 || x === 12) && y > 6) return 'path';
  if ((y === 7 || y === 8) && x > 6 && x < 17) return 'path';
  if ((y === 32 && x > 2 && x < 21) || (x === 20 && y > 20 && y < 33) || (y === 21 && x > 14 && x < 21)) return 'path';
  if ((x === 3 && y > 10 && y < 22) || (y === 21 && x > 2 && x < 9) || (y === 11 && x > 2 && x < 12)) return 'path';
  return 'grass';
}
/** What stands where: the tile of its foot, at its left. */
export const GROWS: readonly (readonly [PlantId, number, number])[] = [
  ['tree', 2, 5], ['blossom', 19, 6], ['tree', 6, 15], ['blossom', 14, 13], ['tree', 20, 19], ['tree', 6, 25], ['blossom', 15, 27], ['tree', 17, 36], ['blossom', 3, 36], ['tree', 1, 24],
  ['bush', 5, 9], ['bush', 21, 10], ['bush', 9, 14], ['bush', 1, 18], ['bush', 22, 25], ['bush', 9, 30], ['bush', 7, 35], ['bush', 21, 34], ['bush', 14, 34],
  ['shroom', 5, 18], ['shroom', 17, 24], ['shroom', 1, 33], ['shroom', 9, 26],
  ['bench', 4, 12], ['bench', 17, 22], ['bench', 5, 33],
  ['lamp', 10, 10], ['lamp', 13, 16], ['lamp', 6, 20], ['lamp', 17, 20], ['lamp', 13, 26], ['lamp', 10, 33], ['lamp', 19, 31],
];
/** The tiles each takes, from its foot tile. */
const FOOT: Partial<Record<PlantId, readonly [dx: number, w: number]>> = { bench: [0, 2] };

export function gardenSolid(): Uint8Array {
  const m = new Uint8Array(COLS * ROWS);
  const put = (x: number, y: number) => void (m[y * COLS + x] = 1);
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (['hedge', 'water'].includes(ground(x, y)) || y >= ROWS - 1) put(x, y);
  for (let y = 2; y < 7; y++) for (let x = 7; x < 17; x++) put(x, y);
  for (const x of [10, 11, 12]) for (const y of [20, 21]) put(x, y);
  for (const x of [10, 13]) put(x, 38);
  // The tent and its fire.
  for (const x of [17, 18, 19]) put(x, 9), put(x, 10);
  put(20, 10);
  for (const [id, x, y] of GROWS) {
    const [dx, w] = FOOT[id] ?? [0, 1];
    for (let i = 0; i < w; i++) put(x + dx + i, y);
  }
  return m;
}
/** Where each Krazyk is at first: spread over the whole garden, the same place every visit. */
export function homes(m: Uint8Array, keys: readonly string[]): ReadonlyMap<string, readonly [number, number]> {
  const taken = Uint8Array.from(m), out = new Map<string, readonly [number, number]>();
  // Steps of the golden ratio fill a plane evenly, however many there are.
  keys.forEach((key, i) => {
    const x = 1 + Math.floor(((i * 0.7548776662 + 0.35) % 1) * (COLS - 2)), y = 8 + Math.floor(((i * 0.5698402909 + 0.2) % 1) * (ROWS - 11));
    const at = nearest(taken, x, y) ?? nearest(m, x, y)!;
    taken[at[1] * COLS + at[0]] = 1;
    out.set(key, at);
  });
  return out;
}
