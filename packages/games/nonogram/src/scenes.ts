import type { Rng } from '@krazy/game-sdk';

/*
 * Endless drawings for the nonogram: real objects (a heart, a house, a fish...) drawn from
 * geometry at any size, placed alone or as a small scene. The caller keeps only drawings that
 * line logic can solve.
 */

/** Inside test in a unit box: u to the right, v downwards, both 0..1. */
type Shape = (u: number, v: number) => boolean;

const disc = (cx: number, cy: number, r: number): Shape => (u, v) => (u - cx) ** 2 + (v - cy) ** 2 <= r * r;
const rect = (x0: number, y0: number, x1: number, y1: number): Shape => (u, v) => u >= x0 && u <= x1 && v >= y0 && v <= y1;
const tri = (top: number, bottom: number, half: number, cx = 0.5): Shape => (u, v) =>
  v >= top && v <= bottom && Math.abs(u - cx) <= (half * (v - top)) / (bottom - top);
const any = (...shapes: Shape[]): Shape => (u, v) => shapes.some((s) => s(u, v));
const minus = (a: Shape, ...holes: Shape[]): Shape => (u, v) => a(u, v) && !holes.some((h) => h(u, v));

function polygon(points: readonly (readonly [number, number])[]): Shape {
  return (u, v) => {
    let inside = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const [xi, yi] = points[i]!, [xj, yj] = points[j]!;
      if (yi > v !== yj > v && u < ((xj - xi) * (v - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  };
}

const star: Shape = (() => {
  const pts: [number, number][] = [];
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 5;
    const r = k % 2 ? 0.22 : 0.52;
    pts.push([0.5 + r * Math.cos(a), 0.56 + r * Math.sin(a)]);
  }
  return polygon(pts);
})();

const heart: Shape = (u, v) => {
  const x = (u - 0.5) * 2.4, y = 1.22 - v * 2.3;
  return (x * x + y * y - 1) ** 3 - x * x * y ** 3 <= 0;
};

/** Each object: name, width/height ratio, and its shape. */
interface Thing {
  readonly name: string;
  readonly aspect: number;
  readonly shape: Shape;
  /** Smallest box, in cells, at which the drawing still reads. */
  readonly min?: number;
}

const THINGS: readonly Thing[] = [
  { name: 'לב', aspect: 1.1, shape: heart },
  { name: 'כוכב', aspect: 1, shape: star },
  { name: 'בית', aspect: 1, min: 8, shape: minus(any(tri(0, 0.45, 0.5), rect(0.12, 0.44, 0.88, 1)), rect(0.42, 0.68, 0.58, 1), rect(0.2, 0.55, 0.32, 0.68)) },
  { name: 'עץ', aspect: 0.75, shape: any(tri(0, 0.78, 0.5), rect(0.4, 0.75, 0.6, 1)) },
  { name: 'עץ', aspect: 0.8, shape: any(disc(0.5, 0.36, 0.36), rect(0.4, 0.6, 0.6, 1)) },
  { name: 'פטרייה', aspect: 1, min: 8, shape: minus(any((u, v) => v <= 0.55 && disc(0.5, 0.55, 0.5)(u, v), rect(0.36, 0.55, 0.64, 1)), disc(0.3, 0.3, 0.08), disc(0.66, 0.24, 0.08)) },
  {
    name: 'שמש',
    aspect: 1,
    min: 9,
    shape: any(disc(0.5, 0.5, 0.26), (u, v) => {
      const dx = u - 0.5, dy = v - 0.5, d = Math.hypot(dx, dy);
      if (d < 0.36 || d > 0.52) return false;
      const a = ((Math.atan2(dy, dx) / (Math.PI / 4)) % 1 + 1) % 1;
      return a < 0.18 || a > 0.82;
    }),
  },
  { name: 'ירח', aspect: 0.8, shape: minus(disc(0.5, 0.5, 0.48), disc(0.78, 0.4, 0.4)) },
  { name: 'פרח', aspect: 0.8, min: 8, shape: any(disc(0.5, 0.15, 0.14), disc(0.5, 0.47, 0.14), disc(0.32, 0.31, 0.14), disc(0.68, 0.31, 0.14), rect(0.45, 0.4, 0.55, 1), tri(0.7, 0.86, 0.22, 0.32)) },
  { name: 'ענן', aspect: 1.6, shape: (u, v) => v <= 0.8 && any(disc(0.3, 0.55, 0.25), disc(0.55, 0.38, 0.3), disc(0.77, 0.58, 0.22))(u, v) },
  { name: 'דג', aspect: 1.5, min: 8, shape: minus(any((u, v) => ((u - 0.42) / 0.4) ** 2 + ((v - 0.5) / 0.4) ** 2 <= 1, (u, v) => u >= 0.72 && Math.abs(v - 0.5) <= (u - 0.72) * 1.4), disc(0.24, 0.42, 0.06)) },
  { name: 'סירה', aspect: 1, min: 8, shape: any(polygon([[0, 0.72], [1, 0.72], [0.82, 1], [0.18, 1]]), polygon([[0.5, 0], [0.5, 0.64], [0.08, 0.64]]), rect(0.5, 0, 0.58, 0.72)) },
  { name: 'בלון', aspect: 0.7, shape: any((u, v) => ((u - 0.5) / 0.48) ** 2 + ((v - 0.36) / 0.36) ** 2 <= 1, tri(0.68, 0.78, 0.1), rect(0.47, 0.78, 0.55, 1)) },
  { name: 'תפוח', aspect: 1, min: 8, shape: any(minus(disc(0.5, 0.58, 0.42), disc(0.5, 0.12, 0.12)), rect(0.47, 0, 0.55, 0.22), (u, v) => ((u - 0.68) / 0.16) ** 2 + ((v - 0.1) / 0.08) ** 2 <= 1) },
  { name: 'ספל', aspect: 1.25, min: 8, shape: any(rect(0, 0.2, 0.72, 1), minus(disc(0.78, 0.56, 0.22), disc(0.78, 0.56, 0.1), rect(0, 0, 0.72, 1))) },
  { name: 'מטרייה', aspect: 1, min: 8, shape: any((u, v) => v <= 0.48 && disc(0.5, 0.48, 0.5)(u, v), rect(0.46, 0.45, 0.56, 0.92), rect(0.3, 0.84, 0.56, 1), rect(0.28, 0.72, 0.36, 1)) },
  { name: 'יהלום', aspect: 1.2, shape: polygon([[0.2, 0], [0.8, 0], [1, 0.32], [0.5, 1], [0, 0.32]]) },
  { name: 'פרצוף מחייך', aspect: 1, min: 8, shape: minus(disc(0.5, 0.5, 0.5), disc(0.33, 0.36, 0.09), disc(0.67, 0.36, 0.09), (u, v) => v > 0.56 && v < 0.74 && Math.abs(u - 0.5) < 0.24 && Math.hypot(u - 0.5, v - 0.44) > 0.18) },
  { name: 'חתול', aspect: 1, min: 8, shape: minus(any(disc(0.5, 0.6, 0.4), polygon([[0.1, 0], [0.42, 0.3], [0.12, 0.45]]), polygon([[0.9, 0], [0.58, 0.3], [0.88, 0.45]])), disc(0.34, 0.55, 0.07), disc(0.66, 0.55, 0.07)) },
  { name: 'כתר', aspect: 1.3, shape: any(rect(0, 0.62, 1, 1), polygon([[0, 0.62], [0, 0.05], [0.25, 0.4], [0.5, 0], [0.75, 0.4], [1, 0.05], [1, 0.62]])) },
  { name: 'טיפה', aspect: 0.75, shape: any(disc(0.5, 0.66, 0.34), tri(0, 0.56, 0.3)) },
  { name: 'תו', aspect: 0.8, shape: any((u, v) => ((u - 0.32) / 0.3) ** 2 + ((v - 0.82) / 0.18) ** 2 <= 1, rect(0.5, 0, 0.62, 0.82), polygon([[0.5, 0], [0.95, 0.22], [0.95, 0.42], [0.62, 0.24]])) },
  { name: 'מתנה', aspect: 1, min: 8, shape: minus(any(rect(0, 0.3, 1, 1), disc(0.32, 0.18, 0.15), disc(0.68, 0.18, 0.15)), rect(0, 0.4, 0.44, 0.47), rect(0.56, 0.4, 1, 0.47), rect(0.44, 0.52, 0.56, 1)) },
  { name: 'טבעת', aspect: 0.8, min: 8, shape: any(minus(disc(0.5, 0.62, 0.38), disc(0.5, 0.62, 0.22)), polygon([[0.3, 0.1], [0.7, 0.1], [0.58, 0.28], [0.42, 0.28]])) },
];

export interface Drawing {
  readonly name: string;
  readonly cells: (0 | 1)[];
}

function joinNames(names: readonly string[]): string {
  if (names.length === 1) return names[0]!;
  const last = names[names.length - 1]!;
  return `${names.slice(0, -1).join(', ')} ו${last}`;
}

/** Small extras that keep their meaning at 3–4 cells, tucked into a free corner. */
const EXTRAS: readonly { name: string; size: number; shape: Shape }[] = [
  { name: 'שמש', size: 4, shape: disc(0.5, 0.5, 0.5) },
  { name: 'שמש', size: 3, shape: disc(0.5, 0.5, 0.55) },
  { name: 'כוכב', size: 3, shape: any(rect(0.34, 0, 0.66, 1), rect(0, 0.34, 1, 0.66)) },
];

/** One object filling most of an n×n board, sometimes with a ground line and a small extra. */
export function drawScene(rng: Rng, n: number): Drawing | null {
  const cells = new Array<0 | 1>(n * n).fill(0);
  const share = 0.72 + rng.next() * 0.28;
  const fits = THINGS.filter((t) => (t.min ?? 5) <= Math.round(n * share));
  if (fits.length === 0) return null;
  const thing = rng.pick(fits);
  let h = Math.round(n * share), w = Math.round(h * thing.aspect);
  if (w > n) {
    w = n;
    h = Math.min(n, Math.round(n / thing.aspect));
  }
  const ground = n >= 10 && thing.name !== 'ענן' && rng.next() < 0.3;
  const bottom = ground ? n - 2 : n;
  if (h > bottom) h = bottom;
  const x = rng.int(0, n - w), y = rng.int(0, bottom - h);
  for (let r = 0; r < h; r++)
    for (let c = 0; c < w; c++) if (thing.shape((c + 0.5) / w, (r + 0.5) / h)) cells[(y + r) * n + x + c] = 1;
  if (ground) for (let c = 0; c < n; c++) cells[(n - 1) * n + c] = 1;

  const names = [thing.name];
  if (n >= 10 && rng.next() < 0.6) {
    const extra = rng.pick(EXTRAS.filter((e) => e.name !== thing.name));
    const k = extra.size;
    const corners = [[0, 0], [n - k, 0], [0, bottom - k], [n - k, bottom - k]] as const;
    for (const [ex, ey] of rng.shuffle(corners)) {
      // The extra needs a clear cell of space all round it.
      let clear = true;
      for (let r = ey - 1; r <= ey + k && clear; r++)
        for (let c = ex - 1; c <= ex + k && clear; c++)
          if (r >= 0 && c >= 0 && r < n && c < n && cells[r * n + c]) clear = false;
      if (!clear) continue;
      for (let r = 0; r < k; r++) for (let c = 0; c < k; c++) if (extra.shape((c + 0.5) / k, (r + 0.5) / k)) cells[(ey + r) * n + ex + c] = 1;
      names.push(extra.name);
      break;
    }
  }
  return { name: joinNames(names), cells };
}
