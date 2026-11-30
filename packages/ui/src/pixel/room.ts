import { C, type Painter, type Pt } from './paint';

/*
 * Her room, in the city's pixels: two walls in the colour she chose, a plank floor, and the
 * furniture she bought, each in its own spot. 160×120 art pixels; the back corner is (80, 50).
 */

export const ROOM = { w: 160, h: 122 };

/** A floor point: a along the right wall (0 back, 1 right), b along the left wall. */
const f = (a: number, b: number): Pt => [80 + 70 * a - 70 * b, 50 + 35 * a + 35 * b];
/** A point on the left wall, u from the left end (0) to the corner (1), v up from the floor. */
const lw = (u: number, v: number): Pt => [10 + 70 * u, 85 - 35 * u - v];
/** A point on the right wall, u from the corner (0) to the right end (1). */
const rw = (u: number, v: number): Pt => [80 + 70 * u, 50 + 35 * u - v];
const up = (p: Pt, h: number): Pt => [p[0], p[1] - h];

const shade = (hex: string, k: number) => {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => c(v).toString(16).padStart(2, '0')).join('')}`;
};

function box(p: Painter, a0: number, a1: number, b0: number, b1: number, h: number, top: string, side: string, front: string) {
  const A = f(a0, b1), B = f(a1, b1), Cc = f(a1, b0), D = f(a0, b0);
  p.poly([A, B, up(B, h), up(A, h)], front);
  p.poly([B, Cc, up(Cc, h), up(B, h)], side);
  p.poly([up(A, h), up(B, h), up(Cc, h), up(D, h)], top);
  p.line(...up(A, h), ...up(B, h), shade(top, 1.08));
}

/** A quad on the left wall between (u0, v0) and (u1, v1). */
const onLeft = (p: Painter, u0: number, u1: number, v0: number, v1: number, c: string) => p.poly([lw(u0, v0), lw(u1, v0), lw(u1, v1), lw(u0, v1)], c);
const onRight = (p: Painter, u0: number, u1: number, v0: number, v1: number, c: string) => p.poly([rw(u0, v0), rw(u1, v0), rw(u1, v1), rw(u0, v1)], c);

export interface RoomOpts {
  readonly wall: string;
  readonly has: ReadonlySet<string>;
  /** How many achievements stand on the shelf, and how many plushies sit by the wall. */
  readonly trophies: number;
  readonly plush: number;
}

export function room(p: Painter, o: RoomOpts) {
  const wallL = o.wall, wallR = shade(o.wall, 0.93), trim = shade(o.wall, 0.82);
  // Walls.
  p.poly([lw(0, 0), lw(1, 0), lw(1, 50), lw(0, 50)], wallL);
  p.poly([rw(0, 0), rw(1, 0), rw(1, 50), rw(0, 50)], wallR);
  // A soft pattern on the wallpaper.
  for (let u = 0.05; u < 1; u += 0.1) for (let v = 8; v < 48; v += 10) { const [x, y] = lw(u, v + (Math.round(u * 10) % 2) * 5); p.px(x, y, trim); const [x2, y2] = rw(u, v + (Math.round(u * 10) % 2) * 5); p.px(x2, y2, shade(trim, 0.95)); }
  // Baseboards and the corner.
  p.poly([lw(0, 0), lw(1, 0), lw(1, 3), lw(0, 3)], trim);
  p.poly([rw(0, 0), rw(1, 0), rw(1, 3), rw(0, 3)], shade(trim, 0.92));
  p.line(80, 0, 80, 50, trim);
  // The floor: planks along the right wall.
  p.poly([f(0, 0), f(1, 0), f(1, 1), f(0, 1)], '#e9d5c3');
  for (let t = 0.125; t < 1; t += 0.125) p.line(...f(0, t), ...f(1, t), '#d9c1ad');
  for (let t = 0.2; t < 1; t += 0.4) for (let b = 0.06; b < 1; b += 0.25) { const [x, y] = f(t + (b * 3) % 0.2, b); p.px(x, y, '#d9c1ad'); }

  // The trophy shelf.
  onLeft(p, 0.12, 0.5, 34, 36, C.peach2);
  onLeft(p, 0.12, 0.5, 33, 34, C.peach1);
  for (let i = 0; i < Math.min(6, o.trophies); i++) {
    const [x, y] = lw(0.16 + i * 0.06, 37);
    p.rect(x - 1, y - 5, 3, 3, C.yel1); p.px(x - 2, y - 5, C.yel1); p.px(x + 2, y - 5, C.yel1);
    p.px(x, y - 2, C.yel2); p.rect(x - 1, y - 1, 3, 1, C.yel2);
    p.px(x - 1, y - 5, C.yel0);
  }

  if (o.has.has('picture')) {
    onLeft(p, 0.58, 0.82, 18, 34, C.cream0);
    onLeft(p, 0.6, 0.8, 20, 32, C.mint1);
    onLeft(p, 0.6, 0.8, 20, 25, C.sage2);
    const [x, y] = lw(0.74, 29); p.disc(x, y, 1, 1, C.yel1);
    onLeft(p, 0.58, 0.82, 17, 18, C.brown2);
  }
  if (o.has.has('window')) {
    onRight(p, 0.2, 0.5, 14, 42, C.white);
    onRight(p, 0.22, 0.48, 16, 40, C.blue1);
    onRight(p, 0.22, 0.48, 16, 24, C.sage1);
    onRight(p, 0.34, 0.36, 16, 40, C.white);
    onRight(p, 0.22, 0.48, 27, 29, C.white);
    onRight(p, 0.14, 0.23, 10, 44, C.pink1);
    onRight(p, 0.47, 0.56, 10, 44, C.pink1);
    onRight(p, 0.14, 0.56, 44, 46, C.brown2);
  }
  if (o.has.has('bookcase')) {
    box(p, 0.04, 0.16, 0.62, 0.92, 40, '#d8b9a6', '#b98f7a', '#c9a48f');
    const books = [C.pink1, C.sage2, C.blue2, C.yel1, C.lav1, C.peach1];
    for (const h of [10, 20, 30]) {
      p.line(...up(f(0.16, 0.62), h), ...up(f(0.16, 0.92), h), C.brown2);
      for (let i = 0; i < 8; i++) {
        const [x, y] = up(f(0.16, 0.64 + i * 0.035), h + 1);
        p.rect(x, y - 6 + (i % 3), 1, 6 - (i % 3), books[(i + h) % books.length]!);
      }
    }
  }
  if (o.has.has('rug')) {
    p.poly([f(0.32, 0.36), f(0.72, 0.36), f(0.72, 0.74), f(0.32, 0.74)], C.pink1);
    p.poly([f(0.36, 0.4), f(0.68, 0.4), f(0.68, 0.7), f(0.36, 0.7)], C.pink0);
    p.poly([f(0.45, 0.48), f(0.59, 0.48), f(0.59, 0.62), f(0.45, 0.62)], C.pink1);
  }
  if (o.has.has('sofa')) {
    box(p, 0.36, 0.78, 0.05, 0.2, 17, '#c7b3de', '#a993c8', '#b9a3d6');
    box(p, 0.36, 0.78, 0.18, 0.3, 8, '#d8c9ea', '#a993c8', '#c7b3de');
    box(p, 0.36, 0.42, 0.05, 0.3, 12, '#d8c9ea', '#a993c8', '#b9a3d6');
    box(p, 0.72, 0.78, 0.05, 0.3, 12, '#d8c9ea', '#a993c8', '#b9a3d6');
    const [x, y] = up(f(0.5, 0.25), 9); p.rect(x - 3, y - 3, 6, 4, C.pink1); p.rect(x - 3, y - 3, 6, 1, C.pink0);
  }
  if (o.has.has('table')) {
    box(p, 0.46, 0.6, 0.48, 0.62, 7, '#d8b9a6', '#b98f7a', '#c9a48f');
    const [x, y] = up(f(0.53, 0.55), 8); p.rect(x - 1, y - 3, 3, 3, C.white); p.px(x + 2, y - 2, C.white); p.px(x, y - 5, C.stone1);
  }
  if (o.has.has('lamp')) {
    const [x, y] = f(0.88, 0.12);
    p.disc(x, y, 3, 1, C.brown3);
    p.rect(x, y - 33, 1, 33, C.brown3);
    p.poly([[x - 6, y - 32], [x + 7, y - 32], [x + 4, y - 40], [x - 3, y - 40]], C.yel0);
    p.rect(x - 6, y - 32, 13, 1, C.yel1);
    p.disc(x, y - 28, 12, 9, (xx, yy) => ((xx - x) ** 2 + ((yy - y + 28) * 1.3) ** 2 > 60 ? 'rgba(255,243,194,.22)' : null));
  }
  if (o.has.has('plant')) {
    const [x, y] = f(0.1, 0.1);
    p.poly([[x - 4, y - 7], [x + 4, y - 7], [x + 3, y], [x - 3, y]], C.peach2);
    p.rect(x - 4, y - 7, 8, 1, C.peach1);
    for (const [dx, dy, r] of [[-3, -12, 3], [3, -13, 3], [0, -17, 3], [-1, -10, 2]] as const) { p.disc(x + dx, y + dy, r, r + 1, C.sage2); p.px(x + dx - 1, y + dy - 1, C.sage1); }
  }
  if (o.has.has('arcade')) {
    box(p, 0.82, 0.96, 0.66, 0.84, 35, '#c7b3de', '#a993c8', '#b9a3d6');
    const [x, y] = up(f(0.89, 0.84), 30);
    p.rect(x - 5, y, 9, 8, C.brown3); p.rect(x - 4, y + 1, 7, 6, C.blue2); p.px(x - 2, y + 3, C.yel0); p.px(x + 1, y + 4, C.pink1);
    p.px(x - 1, y + 12, C.pink2); p.px(x + 1, y + 12, C.yel1);
  }
  // Plushies: small bears by the left wall.
  for (let i = 0; i < Math.min(5, o.plush); i++) {
    const [x, y] = f(0.12 + i * 0.07, 0.5);
    const fur = [C.peach1, C.pink1, C.lav1, C.cream2, C.mint1][i % 5]!;
    p.disc(x, y - 3, 3, 3, fur); p.disc(x, y - 8, 3, 2, fur);
    p.px(x - 2, y - 11, fur); p.px(x + 2, y - 11, fur);
    p.px(x - 1, y - 8, C.brown3); p.px(x + 1, y - 8, C.brown3);
  }
  if (o.has.has('cat')) {
    const [x, y] = f(0.7, 0.62);
    p.shadow(x, y, 7, 2);
    p.disc(x, y - 4, 6, 3, '#f0b98c');
    p.disc(x + 5, y - 8, 3, 3, '#f0b98c');
    p.px(x + 3, y - 12, '#f0b98c'); p.px(x + 7, y - 12, '#f0b98c');
    p.px(x + 4, y - 9, C.brown3); p.px(x + 6, y - 9, C.brown3);
    p.line(x - 6, y - 4, x - 9, y - 8, '#e0a374');
    for (let i = -4; i < 4; i += 3) p.px(x + i, y - 6, '#e0a374');
  }
}
