/*
 * The pixel painter. Every sprite in the city is drawn here, pixel by pixel, from one fixed
 * palette, on one grid: a ground tile is a 32×16 diamond. Sprites are painted once into a
 * canvas at SCALE device pixels per art pixel (so even a browser that smooths images keeps
 * them crisp), turned into a data URL, and cached.
 */

export const SCALE = 4;

export const C = {
  cream0: '#fbf4ea', cream1: '#efe0cd', cream2: '#dcc6ac', cream3: '#bfa286',
  pink0: '#f4cccb', pink1: '#e3a5aa', pink2: '#c97f89', pink3: '#9e5865',
  lav0: '#ddd1ee', lav1: '#b9a5d6', lav2: '#8e79b3', lav3: '#6a5a8c',
  sage0: '#cddcaf', sage1: '#a8c088', sage2: '#86a46b', sage3: '#668454', sage4: '#4b6240',
  mint0: '#d3ebdd', mint1: '#a3d3bb', mint2: '#74ad92',
  blue0: '#dbeaf2', blue1: '#acd0e4', blue2: '#84b2cf', blue3: '#5f8fb3', blue4: '#46709a',
  peach0: '#f7d6b8', peach1: '#e9b08a', peach2: '#c98962',
  yel0: '#fbe9a2', yel1: '#e8c35a', yel2: '#c49a35',
  brown1: '#8d6752', brown2: '#6b4b3c', brown3: '#4a3530',
  stone0: '#e7e1da', stone1: '#cfc6bd', stone2: '#a89d93', stone3: '#7d736b',
  glow: '#fff3c2', white: '#ffffff', grass: '#a3bc83',
} as const;

export type Rng = () => number;
export function rng(seed: number): Rng {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Pt = readonly [number, number];
type Fill = string | ((x: number, y: number) => string | null);

/** Whole-pixel drawing on a canvas, in art pixels. */
export class Painter {
  constructor(readonly g: CanvasRenderingContext2D) {}

  px(x: number, y: number, c: string | null) {
    if (!c) return;
    this.g.fillStyle = c;
    this.g.fillRect(Math.floor(x) * SCALE, Math.floor(y) * SCALE, SCALE, SCALE);
  }

  rect(x: number, y: number, w: number, h: number, c: string) {
    this.g.fillStyle = c;
    this.g.fillRect(Math.floor(x) * SCALE, Math.floor(y) * SCALE, w * SCALE, h * SCALE);
  }

  line(x0: number, y0: number, x1: number, y1: number, c: string) {
    x0 = Math.floor(x0); y0 = Math.floor(y0); x1 = Math.floor(x1); y1 = Math.floor(y1);
    const dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1, dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
    let e = dx + dy;
    for (;;) {
      this.px(x0, y0, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * e;
      if (e2 >= dy) { e += dy; x0 += sx; }
      if (e2 <= dx) { e += dx; y0 += sy; }
    }
  }

  /** The 2:1 stair: two across for every one down (dir 1 right, -1 left). */
  iso(x: number, y: number, n: number, dir: 1 | -1, c: string) {
    for (let i = 0; i < n; i++) this.px(x + dir * i, y + Math.floor(i / 2), c);
  }

  /** Same stair, climbing: two across for every one up. */
  isoUp(x: number, y: number, n: number, dir: 1 | -1, c: string) {
    for (let i = 0; i < n; i++) this.px(x + dir * i, y - Math.floor(i / 2), c);
  }

  poly(pts: readonly Pt[], c: Fill) {
    const ys = pts.map((p) => p[1]);
    const y0 = Math.floor(Math.min(...ys)), y1 = Math.ceil(Math.max(...ys));
    for (let y = y0; y <= y1; y++) {
      const xs: number[] = [];
      const yy = y + 0.5;
      for (let i = 0; i < pts.length; i++) {
        const [ax, ay] = pts[i]!, [bx, by] = pts[(i + 1) % pts.length]!;
        if ((ay <= yy && by > yy) || (by <= yy && ay > yy)) xs.push(ax + ((yy - ay) / (by - ay)) * (bx - ax));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2)
        for (let x = Math.ceil(xs[k]! - 0.5); x <= Math.floor(xs[k + 1]! - 0.5); x++) this.px(x, y, typeof c === 'function' ? c(x, y) : c);
    }
  }

  /** A ground diamond 2w×w with its top-left corner box at (ox, oy): w=16 is one tile. */
  diamond(ox: number, oy: number, c: Fill, w = 16) {
    for (let dy = 0; dy < w; dy++) {
      const half = dy < w / 2 ? 2 * dy + 2 : 2 * (w - 1 - dy) + 2;
      for (let x = w - half; x < w + half; x++) this.px(ox + x, oy + dy, typeof c === 'function' ? c(x, dy) : c);
    }
  }

  disc(cx: number, cy: number, rx: number, ry: number, c: Fill) {
    for (let y = -ry; y <= ry; y++)
      for (let x = -rx; x <= rx; x++) if ((x * x) / (rx * rx || 1) + (y * y) / (ry * ry || 1) <= 1.0001) this.px(cx + x, cy + y, typeof c === 'function' ? c(cx + x, cy + y) : c);
  }

  shadow(cx: number, cy: number, rx: number, ry: number) {
    this.disc(cx, cy, rx, ry, 'rgba(62,46,43,.2)');
  }
}

export const inPoly = (x: number, y: number, pts: readonly Pt[]) => {
  let r = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i]!, [xj, yj] = pts[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) r = !r;
  }
  return r;
};

/* ---------------- the cache ---------------- */

const urls = new Map<string, string>();

/** Paints `w×h` art pixels once per key and keeps the result as a data URL. */
export function painted(key: string, w: number, h: number, draw: (p: Painter) => void): string {
  const hit = urls.get(key);
  if (hit) return hit;
  if (typeof document === 'undefined') return '';
  const cv = document.createElement('canvas');
  cv.width = w * SCALE;
  cv.height = h * SCALE;
  const g = cv.getContext('2d');
  if (!g) return '';
  g.imageSmoothingEnabled = false;
  draw(new Painter(g));
  const url = cv.toDataURL('image/png');
  urls.set(key, url);
  return url;
}
