import { DECOR } from '@krazy/economy';
import { PIECE, type PieceId } from '@krazy/ui';
import { COLS, free } from './walk';

/*
 * A player's own arcade as a map of tiles. It grows with the machines in it; each thing stands
 * where it was put, and what was never moved finds a place by itself.
 */
export const BACK = 4;
export type Spots = Readonly<Record<string, readonly [number, number]>>;
export interface Size {
  readonly x0: number;
  readonly wide: number;
  readonly rows: number;
}
export function sizeOf(machines: number): Size {
  const [x0, wide] = machines <= 4 ? [5, 14] : machines <= 10 ? [3, 18] : [1, 22], row = Math.floor((wide - 1) / 3);
  // As deep as its machines need, and a few tiles to walk and furnish. Two places at the back stay
  // empty: they would stand in the way in.
  return { x0, wide, rows: BACK + 8 + 4 * (Math.max(1, Math.ceil((machines + (machines > 2 ? 2 : 0)) / row)) - 1) };
}
/** "m:zip" for a machine, "d:sofa" for a piece of furniture. The tile is its foot, at its left. */
export const widthOf = (id: string) => (id.startsWith('m:') ? 2 : (DECOR.find((d) => `d:${d.id}` === id)?.w ?? 1));
export const isFlat = (id: string) => DECOR.some((d) => `d:${d.id}` === id && d.flat);
/** How many tiles its picture takes upwards from its foot. */
export const tallOf = (id: string) => (id.startsWith('m:') ? 4 : Math.ceil((PIECE[id.slice(2) as PieceId]?.h ?? 16) / 16));
/** The way in, through the back wall: two tiles, from the hall. */
export const DOOR = [COLS / 2 - 1, COLS / 2] as const;
export const doorOf = (_: Size): readonly [number, number] => [DOOR[1], BACK];
/** Where one stands to use a machine. */
export const frontOf = ([x, y]: readonly [number, number]): readonly [number, number] => [x, y + 1];

function walls(s: Size): Uint8Array {
  const m = new Uint8Array(COLS * s.rows).fill(1);
  for (let y = BACK; y < s.rows - 1; y++) for (let x = s.x0; x < s.x0 + s.wide; x++) m[y * COLS + x] = 0;
  for (let y = 0; y < BACK; y++) for (const x of DOOR) m[y * COLS + x] = 0;
  return m;
}
const put = (m: Uint8Array, id: string, [x, y]: readonly [number, number]) => {
  if (!isFlat(id)) for (let i = 0; i < widthOf(id); i++) m[y * COLS + x + i] = 1;
};
/** What can't be walked on. */
export function roomSolid(s: Size, at: Spots): Uint8Array {
  const m = walls(s);
  for (const [id, spot] of Object.entries(at)) put(m, id, spot);
  return m;
}
/** Every tile one can walk to from here. */
export function reach(m: Uint8Array, from: readonly [number, number]): Uint8Array {
  const seen = new Uint8Array(m.length), todo = [from];
  if (free(m, ...from)) seen[from[1] * COLS + from[0]] = 1;
  while (todo.length) {
    const [x, y] = todo.pop()!;
    for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (free(m, x + i, y + j) && !seen[(y + j) * COLS + x + i]) (seen[(y + j) * COLS + x + i] = 1), todo.push([x + i, y + j]);
  }
  return seen;
}
/** Whether a thing may stand there: on free floor, off the way in, and with every machine still in reach. */
export function fits(s: Size, at: Spots, id: string, spot: readonly [number, number]): boolean {
  const others = Object.fromEntries(Object.entries(at).filter(([k]) => k !== id)), m = roomSolid(s, others), [x, y] = spot, door = doorOf(s);
  for (let i = 0; i < widthOf(id); i++) if (!free(m, x + i, y) || (!isFlat(id) && y - tallOf(id) <= door[1] && Math.abs(x + i - door[0] + 0.5) < 2)) return false;
  if (isFlat(id)) return true;
  // Furniture never stands where a machine is played from.
  const next: Spots = { ...others, [id]: spot }, open = reach(roomSolid(s, next), door);
  return Object.entries(next).every(([k, p]) => !k.startsWith('m:') || open[frontOf(p)[1] * COLS + frontOf(p)[0]] === 1);
}
/** A step off both sides, and its picture below the wall. */
export const offWalls = (s: Size, id: string, [x, y]: readonly [number, number]) => x > s.x0 && x + widthOf(id) < s.x0 + s.wide && y - tallOf(id) + 1 >= BACK;
/** Its picture covers nothing that stands, and nothing covers it. */
export function clear(at: Spots, id: string, [x, y]: readonly [number, number]): boolean {
  const w = widthOf(id), tall = tallOf(id);
  return Object.entries(at).every(([k, [a, b]]) => k === id || isFlat(k) || isFlat(id) || x + w <= a || a + widthOf(k) <= x || y < b - tallOf(k) + 1 || y - tall + 1 > b);
}
/** Everything's place: where it was put, if that still works, and otherwise the first good one. */
export function arrange(s: Size, ids: readonly string[], saved: Spots): Spots {
  const at: Record<string, readonly [number, number]> = {};
  for (const id of ids) if (saved[id] && fits(s, at, id, saved[id])) at[id] = saved[id];
  const slots: (readonly [number, number])[] = [];
  for (let y = BACK + 2; y < s.rows - 3; y += 4) for (let x = s.x0 + 1; x + 2 < s.x0 + s.wide; x += 3) slots.push([x, y]);
  const floor: (readonly [number, number])[] = [], mid = [s.x0 + s.wide / 2, s.rows - 4] as const;
  for (let y = s.rows - 3; y > BACK; y--) for (let x = s.x0; x < s.x0 + s.wide; x++) floor.push([x, y]);
  for (const id of ids) {
    if (at[id]) continue;
    // Furniture starts in the open: near the middle, a step off the walls, and hiding nothing if there is room.
    const off = (p: readonly [number, number]) => Math.abs(p[0] + widthOf(id) / 2 - mid[0]) + Math.abs(p[1] - mid[1]) * 1.5 + (clear(at, id, p) ? 0 : 100);
    const open = id.startsWith('m:') ? [] : floor.filter((p) => offWalls(s, id, p)).sort((a, b) => off(a) - off(b));
    const spot = [...(id.startsWith('m:') ? slots : []), ...open, ...floor].find((p) => fits(s, at, id, p));
    if (spot) at[id] = spot;
  }
  return at;
}
