import { DECOR } from '@krazy/economy';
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
  // As deep as its machines need, and a few tiles to walk and furnish.
  return { x0, wide, rows: BACK + 8 + 4 * (Math.max(1, Math.ceil(machines / row)) - 1) };
}
/** "m:zip" for a machine, "d:sofa" for a piece of furniture. The tile is its foot, at its left. */
export const widthOf = (id: string) => (id.startsWith('m:') ? 2 : (DECOR.find((d) => `d:${d.id}` === id)?.w ?? 1));
export const isFlat = (id: string) => DECOR.some((d) => `d:${d.id}` === id && d.flat);
export const doorOf = (s: Size): readonly [number, number] => [COLS / 2, s.rows - 2];
/** Where one stands to use a machine. */
export const frontOf = ([x, y]: readonly [number, number]): readonly [number, number] => [x, y + 1];

function walls(s: Size): Uint8Array {
  const m = new Uint8Array(COLS * s.rows).fill(1);
  for (let y = BACK; y < s.rows - 1; y++) for (let x = s.x0; x < s.x0 + s.wide; x++) m[y * COLS + x] = 0;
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
  for (let i = 0; i < widthOf(id); i++) if (!free(m, x + i, y) || (!isFlat(id) && y >= door[1] && Math.abs(x + i - door[0] + 0.5) < 2)) return false;
  if (isFlat(id)) return true;
  // Furniture never stands where a machine is played from.
  const next: Spots = { ...others, [id]: spot }, open = reach(roomSolid(s, next), door);
  return Object.entries(next).every(([k, p]) => !k.startsWith('m:') || open[frontOf(p)[1] * COLS + frontOf(p)[0]] === 1);
}
/** Everything's place: where it was put, if that still works, and otherwise the first good one. */
export function arrange(s: Size, ids: readonly string[], saved: Spots): Spots {
  const at: Record<string, readonly [number, number]> = {};
  for (const id of ids) if (saved[id] && fits(s, at, id, saved[id])) at[id] = saved[id];
  const slots: (readonly [number, number])[] = [];
  for (let y = BACK + 2; y < s.rows - 3; y += 4) for (let x = s.x0 + 1; x + 2 < s.x0 + s.wide; x += 3) slots.push([x, y]);
  const floor: (readonly [number, number])[] = [];
  for (let y = s.rows - 3; y > BACK; y--) for (let x = s.x0; x < s.x0 + s.wide; x++) floor.push([x, y]);
  for (const id of ids) {
    if (at[id]) continue;
    const spot = [...(id.startsWith('m:') ? slots : []), ...floor].find((p) => fits(s, at, id, p));
    if (spot) at[id] = spot;
  }
  return at;
}
