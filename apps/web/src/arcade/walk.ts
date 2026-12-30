import { HALL_TILE as T } from '@krazy/ui';

/*
 * Walking about, in the hall and in the garden: a map of tiles, the way between two of them, and
 * the steps along it.
 */
export const COLS = 24;
/** Page pixels for one art pixel. */
export const S = 2;
export const calm = () => document.documentElement.dataset.motion === 'reduce' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const free = (m: Uint8Array, x: number, y: number) => x >= 0 && y >= 0 && x < COLS && y * COLS < m.length && !m[y * COLS + x];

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
  const cost = new Float32Array(m.length).fill(Infinity), came = new Int32Array(m.length).fill(-1);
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

export interface Walker {
  x: number;
  y: number;
  way: (readonly [number, number])[];
  look: 'back' | 'left' | 'right' | undefined;
  /** Distance walked, for the feet. */
  gone: number;
}
export const standing = (x: number, y: number): Walker => ({ x, y, way: [], look: undefined, gone: 0 });
/** One step of the clock along the way. True on arrival. */
export function advance(w: Walker, dt: number, speed: number): boolean {
  let left = dt * speed;
  while (left > 0 && w.way.length) {
    const [tx, ty] = w.way[0]!, dx = tx - w.x, dy = ty - w.y, d = Math.hypot(dx, dy);
    if (d > 0.001) w.look = Math.abs(dx) > Math.abs(dy) * 1.1 ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'back' : undefined;
    const step = Math.min(left, d);
    if (d <= left) (w.x = tx), (w.y = ty), w.way.shift();
    else (w.x += (dx / d) * step), (w.y += (dy / d) * step);
    w.gone += step;
    left -= Math.max(step, 0.0001);
    if (!w.way.length) return true;
  }
  return false;
}
export const foot = (w: Walker): 0 | 1 | 2 => (w.way.length ? ([1, 0, 2, 0] as const)[Math.floor(w.gone * 2.6) % 4]! : 0);
export const feetAt = (w: { x: number; y: number }) => [Math.round((w.x + 0.5) * T), Math.round((w.y + 0.85) * T)] as const;

/** One step of whoever keeps close to `lead`: a pace behind on the way, at their side when they stop (`hand`: which, if there is room). True while moving. */
export function follow(p: Walker, lead: Walker, m: Uint8Array, dt: number, speed: number, hand: -1 | 1 = -1): boolean {
  const side = lead.way.length ? 0 : (free(m, Math.round(lead.x) + hand, Math.round(lead.y)) ? hand : -hand) * 1.05;
  const gx = lead.x + side, gy = lead.y + (side ? 0.05 : 0), far = Math.hypot(gx - p.x, gy - p.y), moving = far > (side ? 0.06 : 1.25);
  if (moving) {
    const k = Math.min(1, (dt * speed * Math.max(0.8, far - 0.4)) / far);
    (p.x += (gx - p.x) * k), (p.y += (gy - p.y) * k), (p.gone += dt * 6);
  }
  return moving;
}

/** The camera: on the player, a little above, never past the walls. Eases there from where it was. */
export function aim(was: { x: number; y: number } | null, w: Walker, view: { W: number; H: number }, rows: number, dt: number): { x: number; y: number } {
  const [px, py] = feetAt(w);
  const clamp = (n: number, seen: number, all: number) => (seen >= all ? (all - seen) / 2 : Math.max(0, Math.min(all - seen, n)));
  const x = clamp(px - view.W / 2, view.W, COLS * T), y = clamp(py - 18 - view.H / 2, view.H, rows * T);
  if (!was) return { x, y };
  const ease = 1 - Math.exp(-dt * 7);
  return { x: was.x + (x - was.x) * ease, y: was.y + (y - was.y) * ease };
}
/** Fits the canvas to its frame; gives its size in art pixels. */
export function fit(cv: HTMLCanvasElement, v: HTMLElement): { W: number; H: number } {
  const W = Math.ceil(v.clientWidth / S), H = Math.ceil(v.clientHeight / S);
  cv.width = W;
  cv.height = H;
  cv.style.width = `${W * S}px`;
  cv.style.height = `${H * S}px`;
  const g = cv.getContext('2d');
  if (g) g.imageSmoothingEnabled = false;
  return { W, H };
}
export function shadow(g: CanvasRenderingContext2D, x: number, y: number, r: number) {
  g.fillStyle = 'rgba(8,3,30,.4)';
  g.fillRect(x - r, y - 2, r * 2, 3);
  g.fillRect(x - r + 2, y - 3, r * 2 - 4, 5);
}
/** A sign stays whole at the edge of the screen; one whose place is mostly outside is hidden. */
export function keepSigns(signs: readonly HTMLElement[], cx: number, W: number) {
  for (const el of signs) {
    const box = el.parentElement!, mid = box.offsetLeft + box.offsetWidth / 2 - cx * S, half = el.offsetWidth / 2 + 4;
    el.style.translate = `${Math.round(Math.max(half, Math.min(W * S - half, mid)) - mid)}px 0`;
    el.style.visibility = mid < 0 || mid > W * S ? 'hidden' : '';
  }
}
