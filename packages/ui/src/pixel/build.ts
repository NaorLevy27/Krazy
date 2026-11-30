import { C, inPoly, type Painter, type Pt } from './paint';

/*
 * Iso boxes in pixels: two walls and a roof on a footprint of half-width `hw` (12 fills one
 * tile, 26 two), light from the top-left, so the left wall is lit and the right one a step
 * darker. Facade details are placed in face coordinates: `u` across the wall from its outer
 * corner, `k` up from the ground.
 */

export interface Box {
  readonly cx: number;
  readonly cy: number;
  readonly hw: number;
  readonly h: number;
}

/** A pixel on the left wall: u from the left corner, k up from the ground. */
export const onL = (b: Box, u: number, k: number): Pt => [b.cx - b.hw + u, b.cy + Math.floor(u / 2) - k];
/** A pixel on the right wall: u from the front corner, k up. */
export const onR = (b: Box, u: number, k: number): Pt => [b.cx + u, b.cy + Math.floor((b.hw - 1 - u) / 2) - k];

export interface Walls {
  /** Left (lit) wall: base, bottom trim. */
  readonly l: readonly [string, string];
  /** Right (shaded) wall. */
  readonly r: readonly [string, string];
  /** The front corner's edge. */
  readonly edge?: string;
}

export function walls(p: Painter, b: Box, w: Walls) {
  for (let u = 0; u < b.hw; u++)
    for (let k = 0; k < b.h; k++) {
      const [x, y] = onL(b, u, k);
      p.px(x, y, k === 0 ? w.l[1] : w.l[0]);
      const [x2, y2] = onR(b, u, k);
      p.px(x2, y2, k === 0 ? w.r[1] : w.r[0]);
    }
  for (let k = 0; k < b.h; k++) {
    const [x, y] = onR(b, 0, k);
    p.px(x, y, w.edge ?? w.r[1]);
  }
  // A line of shade under the eaves.
  for (let u = 0; u < b.hw; u++) {
    const [x, y] = onR(b, u, b.h - 1);
    p.px(x, y, w.r[1]);
  }
}

/** The top corners of the walls, for roofs. */
export function top(b: Box) {
  const y = b.cy - b.h + 1;
  return {
    L: [b.cx - b.hw, y] as Pt,
    B: [b.cx, y + b.hw / 2] as Pt,
    R: [b.cx + b.hw, y] as Pt,
    T: [b.cx, y - b.hw / 2] as Pt,
  };
}

export interface RoofColors {
  /** Front slope, its shingle lines, the back slope, the ridge highlight. */
  readonly c: readonly [string, string, string, string];
}

/** A gable roof whose ridge runs along the left wall: the classic cottage. */
export function gable(p: Painter, b: Box, rc: RoofColors, rh: number, gableWall: string, overhang = 1) {
  const { L, B, R, T } = top(b);
  const M1: Pt = [(L[0] + T[0]) / 2, (L[1] + T[1]) / 2 - rh];
  const M2: Pt = [(B[0] + R[0]) / 2, (B[1] + R[1]) / 2 - rh];
  p.poly([M1, M2, R, T], rc.c[2]);
  p.poly([B, R, M2], gableWall);
  const F: Pt[] = [[M1[0] - overhang, M1[1]], [M2[0] + overhang, M2[1] + 0.5], [B[0] + overhang, B[1] + 1.5], [L[0] - overhang - 1, L[1] + 1]];
  p.poly(F, rc.c[0]);
  // Shingle rows parallel to the ridge.
  for (let k = 3; k < rh + b.hw; k += 3)
    for (let i = -3; i < b.hw + 3; i++) {
      const x = M1[0] - 1 + i, y = M1[1] + Math.floor(i / 2) + k;
      if (inPoly(x + 0.5, y + 0.5, F)) p.px(x, y, rc.c[1]);
    }
  p.iso(M1[0] - 1, M1[1], b.hw + 2, 1, rc.c[3]);
  p.iso(L[0] - overhang - 1, L[1] + 1, b.hw + overhang * 2 + 2, 1, rc.c[2]);
}

/** A flat roof with a low parapet. */
export function flat(p: Painter, b: Box, top0: string, rim: string, rimDark: string) {
  const { L, B, R, T } = top(b);
  p.poly([[L[0], L[1] - 2], [B[0], B[1] - 2], [R[0], R[1] - 2], [T[0], T[1] - 2]], top0);
  p.iso(L[0], L[1] - 1, b.hw, 1, rim);
  p.iso(L[0], L[1] - 2, b.hw, 1, rim);
  p.isoUp(B[0], B[1] - 2, b.hw, 1, rimDark);
  p.isoUp(B[0], B[1] - 1, b.hw, 1, rimDark);
  p.isoUp(L[0], L[1] - 2, b.hw, 1, rimDark);
  p.iso(T[0], T[1] - 2, b.hw, 1, rimDark);
}

/** A four-sided roof meeting at a point. */
export function hip(p: Painter, b: Box, rc: RoofColors, rh: number) {
  const { L, B, R, T } = top(b);
  const A: Pt = [b.cx, b.cy - b.h - rh];
  p.poly([[L[0] - 1, L[1] + 1], [B[0], B[1] + 1.5], A], rc.c[0]);
  p.poly([[B[0], B[1] + 1.5], [R[0] + 1, R[1] + 1], A], rc.c[2]);
  for (let k = 2; k < rh; k += 3) {
    const y = A[1] + k;
    const half = Math.round((k / rh) * b.hw);
    for (let x = b.cx - half; x < b.cx; x += 2) p.px(x, y + Math.floor((x - (b.cx - half)) / 2), rc.c[1]);
  }
  p.line(A[0], A[1], B[0], B[1] + 1, rc.c[3]);
  void T;
}

/** A dome on a round drum. */
export function dome(p: Painter, cx: number, base: number, r: number, c: readonly [string, string, string]) {
  for (let y = -r; y <= 0; y++)
    for (let x = -r; x <= r; x++) {
      const d = x * x + y * y * 1.6;
      if (d > r * r) continue;
      const shade = x + y * 0.6 < -r * 0.35 ? c[0] : x > r * 0.35 ? c[2] : c[1];
      p.px(cx + x, base + y, shade);
    }
}

export interface Win {
  /** Wall: left (lit) or right (shaded). */
  readonly side: 'l' | 'r';
  readonly u: number;
  readonly w: number;
  readonly k0: number;
  readonly k1: number;
  readonly style?: 'square' | 'arch' | 'round' | 'glass';
}

/** Windows: a frame, glass that glows gold at night, a mullion. */
export function windows(p: Painter, b: Box, list: readonly Win[], frame: readonly [string, string], lit: boolean) {
  for (const w of list) {
    const at = w.side === 'l' ? onL : onR;
    const fr = w.side === 'l' ? frame[0] : frame[1];
    const glass = lit ? (w.side === 'l' ? C.yel0 : C.yel1) : w.side === 'l' ? C.blue1 : C.blue2;
    const shine = lit ? C.glow : C.blue0;
    for (let u = w.u; u < w.u + w.w; u++)
      for (let k = w.k0; k <= w.k1; k++) {
        const [x, y] = at(b, u, k);
        const edge = u === w.u || u === w.u + w.w - 1 || k === w.k0 || k === w.k1;
        const archCut = w.style === 'arch' && k === w.k1 && (u === w.u || u === w.u + w.w - 1);
        if (archCut) continue;
        const mull = w.style !== 'glass' && w.w >= 4 && u === w.u + Math.floor(w.w / 2) && k > w.k0 && k < w.k1;
        p.px(x, y, edge || mull ? fr : k === w.k1 - 1 && u === w.u + 1 ? shine : glass);
      }
    // A sill.
    if (w.side === 'l') for (let u = w.u; u < w.u + w.w; u++) { const [x, y] = at(b, u, w.k0 - 1); p.px(x, y, C.cream3); }
  }
}

export function door(p: Painter, b: Box, u: number, w: number, h: number, c: readonly [string, string], knob = C.yel1) {
  for (let i = u; i < u + w; i++)
    for (let k = 0; k < h; k++) {
      const [x, y] = onL(b, i, k);
      p.px(x, y, k === h - 1 || i === u ? c[1] : c[0]);
    }
  const [x, y] = onL(b, u + w - 2, Math.floor(h / 2));
  p.px(x, y, knob);
}

/** A striped awning over the left wall, `k` its top row. */
export function awning(p: Painter, b: Box, u0: number, u1: number, k: number, a: string, z: string) {
  for (let u = u0; u < u1; u++) {
    const c = Math.floor((u - u0) / 2) % 2 ? z : a;
    for (let d = 0; d < 3; d++) {
      const [x, y] = onL(b, u, k - d);
      p.px(x, y, c);
    }
    // Scalloped edge, and its shadow on the wall.
    if ((u - u0) % 2 === 0) { const [x, y] = onL(b, u, k - 3); p.px(x, y, c); }
    const [sx, sy] = onL(b, u, k - 4);
    p.px(sx, sy, 'rgba(62,46,43,.16)');
  }
}

/** A small sign board flat on the left wall. */
export function board(p: Painter, b: Box, u: number, w: number, k: number, bg: string, ink: string) {
  for (let i = u; i < u + w; i++)
    for (let d = 0; d < 3; d++) {
      const [x, y] = onL(b, i, k - d);
      p.px(x, y, d === 1 && i > u && i < u + w - 1 && (i - u) % 2 ? ink : bg);
    }
}

/** A box of flowers under a left-wall window. */
export function flowerBox(p: Painter, b: Box, u: number, w: number, k: number) {
  const cols = [C.pink1, C.yel0, C.white, C.pink2];
  for (let i = u; i < u + w; i++) {
    const [x, y] = onL(b, i, k);
    p.px(x, y, C.brown1);
    p.px(x, y - 1, i % 2 ? cols[i % cols.length]! : C.sage2);
  }
}

/** A chimney standing on a gable's back slope, `t` of the way along the ridge. */
export function ridgeChimney(p: Painter, b: Box, rh: number, t: number, h: number, c: readonly [string, string, string]) {
  const { L, T } = top(b);
  const x = Math.round((L[0] + T[0]) / 2 + t * b.hw + 2);
  const y = Math.round((L[1] + T[1]) / 2 - rh + (t * b.hw) / 2);
  chimney(p, x, y - h + 1, h, c);
}

export function chimney(p: Painter, x: number, y: number, h: number, c: readonly [string, string, string]) {
  p.rect(x, y, 3, h, c[1]);
  p.rect(x, y, 1, h, c[0]);
  p.rect(x - 1, y - 1, 5, 1, c[2]);
}
