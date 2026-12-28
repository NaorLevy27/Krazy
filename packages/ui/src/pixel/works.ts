import { awning, board, chimney, door, flat, flowerBox, gable, hip, onL, onR, walls, windows, ridgeChimney, type Box } from './build';
import { C, rng, type Painter, type Pt } from './paint';
import type { Sprite } from './sprites';

/* The city's working buildings, and the small signs of what they make. */

const ONE = { w: 40, h: 72, cx: 20, cy: 60 };
const BIG = { w: 72, h: 136, cx: 36, cy: 114 };
const box = (cx: number, cy: number, hw: number, h: number): Box => ({ cx, cy, hw, h });

/** A log lying along the left edge, its cut end to the front. */
function log(p: Painter, x: number, y: number, n = 8) {
  p.iso(x, y, n, 1, C.brown1);
  p.iso(x, y + 1, n, 1, C.brown2);
  p.rect(x + n, y + Math.floor(n / 2) - 1, 2, 3, C.peach1);
  p.px(x + n, y + Math.floor(n / 2), C.peach2);
}

/** A cut stone block, light from the left. */
function block(p: Painter, x: number, y: number, s = 4) {
  p.rect(x, y, s, s - 1, C.stone1);
  p.rect(x, y, s, 1, C.stone0);
  p.rect(x + s - 1, y + 1, 1, s - 2, C.stone2);
  p.rect(x, y + s - 1, s, 1, C.stone3);
}

/* Each level looks it: timber, then plaster, then stone, then marble, then gold. */
type Tone = readonly [string, string];
const WALLS: readonly { l: Tone; r: Tone }[] = [
  { l: [C.peach1, C.brown1], r: [C.peach2, C.brown2] },
  { l: [C.cream0, C.cream2], r: [C.cream2, C.cream3] },
  { l: [C.stone0, C.stone2], r: [C.stone1, C.stone3] },
  { l: [C.white, C.lav1], r: [C.lav0, C.lav2] },
  { l: ['#fff6d8', C.yel1], r: [C.yel0, C.yel2] },
];
const ROOFS: readonly (readonly [string, string, string, string])[] = [
  [C.brown1, C.brown2, C.brown2, C.peach2],
  [C.sage2, C.sage3, C.sage3, C.sage1],
  [C.blue3, C.blue4, C.blue4, C.blue2],
  [C.lav2, C.lav3, C.lav3, C.lav1],
  ['#ffc928', '#d08a12', '#b87400', '#ffe98a'],
];
const of = <T,>(all: readonly T[], level: number): T => all[Math.min(all.length, Math.max(1, level)) - 1]!;

/** A flag on a pole, its foot at (x, y). */
function flag(p: Painter, x: number, y: number, h: number, c: string) {
  p.rect(x, y - h, 1, h, C.brown3);
  p.poly([[x + 1, y - h], [x + 8, y - h + 2.5], [x + 1, y - h + 5]], c);
  p.px(x, y - h - 1, C.yel1);
}
/** Corner posts and a course of stone at the foot: what better buildings gain. */
function dress(p: Painter, b: Box, level: number) {
  if (level >= 2) for (let u = 0; u < b.hw; u++) for (let k = 0; k < 2; k++) { const [x, y] = onL(b, u, k); p.px(x, y, u % 4 === 3 ? C.stone2 : C.stone1); const [x2, y2] = onR(b, u, k); p.px(x2, y2, u % 4 === 3 ? C.stone3 : C.stone2); }
  if (level >= 3) for (let k = 0; k < b.h; k++) { const [x, y] = onL(b, 0, k); p.px(x, y, C.white); const [x2, y2] = onR(b, b.hw - 1, k); p.px(x2, y2, C.stone1); }
  if (level >= 5) for (let u = 0; u < b.hw; u++) { const [x, y] = onL(b, u, b.h - 2); p.px(x, y, '#ffc928'); const [x2, y2] = onR(b, u, b.h - 2); p.px(x2, y2, '#d08a12'); }
}

/** Town hall: a timber lodge at first, a golden palace at the end. Two tiles wide, the tallest thing in town. */
const hall: Sprite = {
  ...BIG,
  draw(p, lit, level = 1) {
    const w = of(WALLS, level), roof = of(ROOFS, level);
    const hw = [18, 21, 24, 24, 24][Math.min(5, level) - 1]!, h = [13, 16, 20, 22, 22][Math.min(5, level) - 1]!;
    const cy = 114;
    const b = box(36, cy, hw, h);
    p.shadow(42, cy + 4, 26, 10);
    if (level >= 2) { const s = box(36, cy + 1, hw + 3, 3); walls(p, s, { l: [C.stone0, C.stone2], r: [C.stone1, C.stone3] }); flat(p, s, C.stone0, C.white, C.stone2); }
    // Round towers at the sides, behind the walls.
    if (level >= 4) for (const x of [15, 57]) {
      const t = box(x, cy - 4, 5, 34);
      walls(p, t, w);
      windows(p, t, [{ side: 'l', u: 1, w: 3, k0: 22, k1: 27, style: 'arch' }], [C.white, C.cream1], lit);
      hip(p, t, { c: roof }, 9);
      flag(p, x, cy - 46, 8, level >= 5 ? '#e0405e' : C.pink2);
    }
    walls(p, b, w);
    const n = Math.floor((hw - 6) / 5);
    windows(p, b, [
      ...Array.from({ length: n }, (_, i) => 1 + i * 5).filter((u) => u + 3 < hw / 2 - 2 || u > hw / 2 + 2).map((u) => ({ side: 'l' as const, u, w: 3, k0: 4, k1: Math.min(12, h - 5), style: 'arch' as const })),
      ...Array.from({ length: n }, (_, i) => ({ side: 'r' as const, u: 2 + i * 5, w: 3, k0: 4, k1: Math.min(12, h - 5), style: 'arch' as const })),
    ], [C.white, C.cream1], lit);
    const du = Math.floor(hw / 2) - 2;
    door(p, b, du, 5, 10, level >= 3 ? [C.blue3, C.blue4] : [C.brown1, C.brown2]);
    if (level >= 3) {
      for (const u of [du - 2, du + 6]) for (let k = 1; k < h - 4; k++) { const [x, y] = onL(b, u, k); p.px(x, y, C.white); }
      for (let u = du - 3; u < du + 8; u++) { const [x, y] = onL(b, u, h - 4); p.px(x, y, level >= 5 ? '#ffc928' : C.white); }
    }
    dress(p, b, level === 2 ? 2 : level >= 5 ? 5 : 1);
    if (level === 1) gable(p, b, { c: roof }, 13, C.peach2, 2);
    else hip(p, b, { c: roof }, [0, 11, 13, 14, 14][Math.min(5, level) - 1]!);
    if (level === 1) flag(p, 28, cy - 30, 9, C.pink2);
    if (level === 2) { const t = box(36, cy - 24, 5, 8); walls(p, t, w); hip(p, t, { c: roof }, 6); flag(p, 36, cy - 38, 8, C.pink2); }
    if (level >= 3) {
      const th = [22, 26, 28][Math.min(5, level) - 3]!;
      const t = box(36, cy - 26, 7, th);
      walls(p, t, w);
      const [x, y] = onL(t, 3, th - 7);
      p.disc(x, y, 3, 3, C.white); p.px(x, y - 1, C.brown3); p.px(x, y, C.brown3); p.px(x + 1, y, C.brown3);
      const [x2, y2] = onR(t, 3, th - 7);
      p.disc(x2, y2, 2, 3, C.cream0); p.px(x2, y2, C.brown3); p.px(x2, y2 - 1, C.brown3);
      hip(p, t, { c: level >= 5 ? roof : ['#ffc928', '#d08a12', '#d08a12', '#ffe98a'] }, 10);
      flag(p, 36, cy - 32 - th, 11, level >= 5 ? '#e0405e' : C.pink2);
    }
    if (level >= 4) for (const u of [2, hw - 6]) for (let k = 0; k < 9; k++) for (let i = 0; i < 3; i++) { const [x, y] = onL(b, u + i, h - 4 - k); p.px(x, y, k === 8 && i !== 1 ? w.l[0] : i === 1 ? '#ffc928' : '#c2268a'); }
    if (level >= 2) { flowerBox(p, b, 1, 4, 1); flowerBox(p, b, hw - 5, 4, 1); }
  },
};

/** Lumber mill: a hut, a round saw and logs; more of both as it grows. */
const mill: Sprite = {
  ...ONE,
  draw(p, lit, level = 1) {
    const w = level < 3 ? WALLS[0]! : of(WALLS, level), roof = level === 1 ? [C.sage3, C.sage4, C.sage4, C.sage2] as const : of(ROOFS, level);
    const b = box(21, 58, level >= 3 ? 12 : 11, level >= 4 ? 15 : 12);
    p.shadow(24, 61, 14, 5);
    walls(p, b, w);
    if (level < 3) for (let k = 3; k < 12; k += 3) for (let u = 0; u < 11; u++) { const [x, y] = onL(b, u, k); p.px(x, y, C.peach2); const [x2, y2] = onR(b, u, k); p.px(x2, y2, C.brown1); }
    windows(p, b, [{ side: 'r', u: 3, w: 5, k0: 4, k1: 9 }], [C.cream1, C.brown2], lit);
    dress(p, b, level);
    gable(p, b, { c: roof }, 8, w.r[0]);
    if (level >= 4) { chimney(p, 27, 30, 12, [C.stone1, C.stone2, C.stone3]); p.disc(29, 26, 2, 2, C.stone0); p.disc(31, 22, 2, 2, C.stone0); }
    const saw = (x: number, y: number, r: number) => {
      p.disc(x, y, r + 1, r + 1, C.stone3); p.disc(x, y, r, r, level >= 5 ? '#ffe98a' : C.stone1);
      p.px(x, y, C.brown3); p.px(x - 2, y - 1, C.white); p.px(x - 1, y - 2, C.white);
      for (const [dx, dy] of [[0, -r - 2], [r + 1, -r], [-r - 1, -r], [r + 2, 0], [-r - 2, 0]] as const) p.px(x + dx, y + dy, C.stone3);
    };
    const [x, y] = onL(b, 5, 4);
    saw(x, y, level >= 3 ? 4 : 3);
    log(p, 5, 62); log(p, 8, 65); log(p, 7, 61);
    if (level >= 2) log(p, 6, 58);
    if (level >= 3) { log(p, 23, 66, 6); log(p, 25, 63, 6); }
    if (level >= 5) flag(p, 33, 62, 26, '#e0405e');
    p.px(20, 69, C.yel0); p.px(18, 70, C.peach0);
  },
};

/** Quarry: a stepped pit, a crane and cut blocks; crystals and steel at the top. */
const quarry: Sprite = {
  ...ONE,
  draw(p, lit, level = 1) {
    const L: Pt = [5, 60], B: Pt = [20, 67], R: Pt = [35, 60];
    const crane: Tone = level >= 5 ? ['#ffc928', '#d08a12'] : level >= 3 ? [C.blue3, C.blue4] : [C.brown1, C.brown2];
    p.shadow(22, 61, 16, 6);
    p.poly([L, B, R, [35, 50], [27, 44], [18, 40], [9, 47]], C.stone2);
    p.poly([[20, 67], R, [35, 50], [27, 44], [20, 52]], C.stone3);
    p.poly([[9, 47], [18, 40], [27, 44], [20, 52]], C.stone1);
    p.poly([[9, 47], [18, 40], [20, 42], [12, 49]], C.stone0);
    p.poly([[8, 56], [20, 62], [32, 56], [20, 50]], C.stone1);
    p.iso(8, 56, 12, 1, C.stone0);
    p.isoUp(20, 62, 12, 1, C.stone2);
    p.poly([[12, 57], [20, 61], [28, 57], [20, 53]], C.stone3);
    const r = rng(4);
    for (let i = 0; i < 22; i++) { const x = 8 + Math.floor(r() * 24), y = 45 + Math.floor(r() * 16); p.px(x, y, i % 2 ? C.stone0 : C.stone3); }
    if (level >= 4) for (const [x, y] of [[13, 44], [23, 46], [30, 52]] as const) { p.rect(x, y - 4, 2, 5, '#2fd9ff'); p.px(x, y - 5, C.white); p.rect(x + 2, y - 2, 1, 3, C.blue3); }
    const top0 = level >= 3 ? 20 : 26;
    p.rect(27, top0, 2, 54 - top0, crane[0]); p.rect(28, top0, 1, 54 - top0, crane[1]);
    p.line(28, top0 + 1, 12, top0 + 7, crane[0]); p.line(28, top0 + 2, 12, top0 + 8, crane[1]);
    p.line(28, top0 + 12, 19, top0 + 5, crane[1]);
    p.rect(13, top0 + 8, 1, 39 - top0, C.brown3);
    block(p, 11, 47, 5);
    const spots = [[6, 61], [12, 64], [10, 59], [24, 65], [29, 62], [26, 61]] as const;
    for (const [x, y] of spots.slice(0, 1 + level)) block(p, x, y, 5);
    p.rect(26, top0 - 3, 4, 3, lit ? C.glow : C.yel1);
    if (level >= 5) flag(p, 28, top0 - 3, 8, '#e0405e');
  },
};

/** Warehouse: long doors, and more crates outside each time. */
const warehouse: Sprite = {
  ...ONE,
  draw(p, lit, level = 1) {
    const w = level === 1 ? { l: [C.pink1, C.pink3] as const, r: [C.pink2, C.pink3] as const } : of(WALLS, level), roof = level === 1 ? [C.stone2, C.stone3, C.stone3, C.stone0] as const : of(ROOFS, level);
    const b = box(20, 60, Math.min(15, 12 + level), level >= 3 ? 15 : 12);
    p.shadow(24, 62, 16, 6);
    walls(p, b, w);
    dress(p, b, level);
    for (let u = 3; u < 11; u++) for (let k = 0; k < 9; k++) { const [x, y] = onL(b, u, k); p.px(x, y, k === 8 || u === 3 || u === 10 || Math.abs(u - 6.5) - 0.5 === Math.abs(k - 4) ? C.white : C.brown1); }
    windows(p, b, [{ side: 'r', u: 2, w: 4, k0: 5, k1: 9 }, { side: 'r', u: 8, w: 4, k0: 5, k1: 9 }], [C.white, w.r[1]], lit);
    gable(p, b, { c: roof }, 9, w.r[0]);
    for (const [x, y] of ([[4, 64], [9, 66], [6, 60], [25, 66], [30, 63], [27, 61]] as const).slice(0, 1 + level)) {
      p.rect(x, y - 1, 5, 5, C.peach1); p.rect(x, y - 1, 5, 1, C.peach0); p.rect(x + 4, y, 1, 4, C.peach2);
      p.line(x, y + 3, x + 3, y, C.brown1);
    }
    if (level >= 5) flag(p, 14, 40, 12, '#e0405e');
  },
};

/** Builders' house: scaffolding on one side, a yellow helmet for a sign. */
const builders: Sprite = {
  ...ONE,
  draw(p, lit, level = 1) {
    const b = box(20, 60, level >= 2 ? 13 : 12, level >= 2 ? 18 : 14);
    p.shadow(24, 62, 13, 5);
    walls(p, b, { l: [C.yel0, C.yel1], r: [C.yel1, C.yel2] });
    windows(p, b, [{ side: 'l', u: 1, w: 4, k0: 5, k1: 10 }, { side: 'r', u: 2, w: 3, k0: 5, k1: 10 }, ...(level >= 2 ? [{ side: 'l' as const, u: 5, w: 4, k0: 12, k1: 16 }] : [])], [C.white, C.cream1], lit);
    door(p, b, 7, 3, 8, [C.blue3, C.blue4]);
    dress(p, b, level >= 2 ? 3 : 1);
    gable(p, b, { c: level >= 2 ? ROOFS[4]! : [C.blue3, C.blue4, C.blue4, C.blue2] }, 8, C.yel1);
    for (const u of [6, 11]) for (let k = 0; k < 17; k++) { const [x, y] = onR(b, u, k); p.px(x + 1, y, C.brown2); }
    for (const k of [6, 12]) for (let u = 6; u < 12; u++) { const [x, y] = onR(b, u, k); p.px(x + 1, y, C.brown1); }
    p.rect(11, 38 - (level - 1) * 4, 1, 4, C.brown3);
    const hy = 36 - (level - 1) * 4;
    p.disc(11, hy, 4, 3, C.yel1); p.rect(6, hy + 1, 11, 1, C.yel2); p.px(9, hy - 2, C.white); p.px(10, hy - 2, C.white);
    p.line(3, 66, 7, 52, C.brown1); p.line(6, 67, 10, 53, C.brown1);
    for (let i = 0; i < 4; i++) p.rect(4 + i, 63 - i * 3, 3, 1, C.brown1);
    p.rect(13, 67, 4, 3, C.stone2); p.rect(13, 67, 4, 1, C.white);
  },
};

/** Workshop: chimneys, a cog on the wall, an anvil by the door. */
const workshop: Sprite = {
  ...ONE,
  draw(p, lit, level = 1) {
    const b = box(20, 60, 12, level >= 3 ? 16 : 13);
    p.shadow(24, 62, 13, 5);
    const smoke = (x: number, y: number) => { for (const [dx, dy, r] of [[2, -5, 2], [4, -10, 3], [7, -15, 2]] as const) p.disc(x + dx, y + dy, r, r, C.stone0); };
    chimney(p, 27, 30, 24, [C.pink1, C.pink2, C.pink3]); smoke(27, 30);
    if (level >= 2) chimney(p, 22, 34, 18, [C.pink1, C.pink2, C.pink3]);
    if (level >= 4) chimney(p, 31, 34, 20, ['#ffe98a', '#ffc928', '#d08a12']);
    walls(p, b, level >= 3 ? of(WALLS, level) : { l: [C.mint1, C.mint2], r: [C.mint2, C.sage4] });
    windows(p, b, [{ side: 'r', u: 2, w: 7, k0: 4, k1: 9, style: 'glass' }], [C.brown2, C.sage4], true);
    door(p, b, 1, 5, 9, [lit ? C.yel1 : C.peach2, C.brown2]);
    dress(p, b, level >= 3 ? 3 : level);
    flat(p, b, level >= 4 ? C.lav1 : C.mint2, level >= 4 ? C.lav0 : C.mint0, level >= 4 ? C.lav3 : C.sage4);
    const [x, y] = onL(b, 9, 9);
    const cog = level >= 4 ? '#ffc928' : C.stone2;
    for (const [dx, dy] of [[0, -4], [0, 4], [4, 0], [-4, 0], [3, -3], [-3, -3], [3, 3], [-3, 3]] as const) p.px(x + dx, y + dy, C.stone3);
    p.disc(x, y, 3, 3, cog); p.disc(x, y, 1, 1, C.brown3);
    p.rect(8, 65, 7, 2, C.stone3); p.rect(10, 67, 3, 2, C.stone3); p.rect(8, 65, 7, 1, C.stone1); p.rect(9, 69, 5, 1, C.brown2);
  },
};

/** Market: striped stalls, more goods in front each time. */
const market: Sprite = {
  ...ONE,
  draw(p, lit, level = 1) {
    const b = box(20, 60, 13, level >= 3 ? 13 : 10);
    const a = [C.pink2, C.blue3, '#e8a012'][Math.min(3, level) - 1]!;
    p.shadow(24, 62, 15, 6);
    walls(p, b, of(WALLS, level + 1));
    windows(p, b, [{ side: 'l', u: 1, w: 11, k0: 2, k1: 7, style: 'glass' }, { side: 'r', u: 1, w: 10, k0: 2, k1: 7, style: 'glass' }], [C.brown1, C.brown2], lit);
    flat(p, b, C.pink1, C.white, C.pink2);
    awning(p, b, 0, 13, b.h + 2, a, C.white);
    for (let u = 0; u < 13; u++) for (let d = 0; d < 3; d++) { const [x, y] = onR(b, u, b.h + 2 - d); p.px(x, y, Math.floor(u / 2) % 2 ? C.stone0 : C.lav2); }
    board(p, b, 3, 7, b.h + 6, C.yel1, C.brown2);
    if (level >= 3) flag(p, 30, 46, 16, '#e0405e');
    const goods = [C.pink2, C.yel1, C.sage2, C.peach2, C.lav1];
    for (const [i, x, y] of ([[0, 4, 63], [1, 9, 66], [2, 24, 68], [3, 29, 65], [4, 15, 69]] as const).slice(0, 2 + level)) {
      p.rect(x, y, 5, 3, C.brown1); p.rect(x, y, 5, 1, C.brown2);
      for (let k = 0; k < 5; k++) p.px(x + k, y - 1 - (k % 2), goods[i]!);
    }
  },
};

/** A home: a cottage, a house, a duplex, a block of flats, a tower. `k` tells neighbours apart. */
const HOME = { w: 40, h: 122, cx: 20, cy: 110 };
const home = (k: number): Sprite => ({
  ...HOME,
  draw(p, lit, level = 1) {
    const cy = HOME.cy;
    const w = ([{ l: [C.pink0, C.pink1], r: [C.pink1, C.pink2] }, { l: [C.blue0, C.blue1], r: [C.blue1, C.blue2] }, { l: [C.yel0, C.yel1], r: [C.yel1, C.yel2] }, { l: [C.mint0, C.mint1], r: [C.mint1, C.mint2] }] as const)[k]!;
    const roof = ROOFS[[3, 2, 0, 1][k]!]!;
    p.shadow(24, cy + 2, 13, 5);
    if (level <= 2) {
      const b = box(20, cy, level === 1 ? 10 : 12, level === 1 ? 10 : 13);
      walls(p, b, level === 1 ? WALLS[0]! : w);
      windows(p, b, [{ side: 'l', u: 1, w: 3, k0: 4, k1: 8 }, { side: 'r', u: 2, w: 4, k0: 4, k1: 8 }, ...(level === 2 ? [{ side: 'r' as const, u: 7, w: 3, k0: 4, k1: 8 }] : [])], [C.white, C.cream1], lit);
      door(p, b, level === 1 ? 5 : 7, 3, 7, [C.brown1, C.brown2]);
      if (level === 2) { flowerBox(p, b, 1, 3, 3); dress(p, b, 2); door(p, b, 7, 3, 7, [C.brown1, C.brown2]); }
      gable(p, b, { c: level === 1 ? ROOFS[0]! : roof }, level === 1 ? 7 : 9, level === 1 ? C.peach2 : w.r[0]);
      ridgeChimney(p, b, level === 1 ? 7 : 9, 0.6, 5, [C.stone1, C.stone2, C.stone3]);
      return;
    }
    if (level === 3) {
      // Two homes under one roof: two doors, two floors, two colours.
      const b = box(20, cy, 14, 21);
      walls(p, b, w);
      const o = [C.cream0, C.cream2] as const;
      for (let u = 7; u < 14; u++) for (let h = 0; h < 21; h++) { const [x, y] = onL(b, u, h); p.px(x, y, h === 0 ? o[1] : o[0]); }
      windows(p, b, [{ side: 'l', u: 3, w: 3, k0: 13, k1: 17 }, { side: 'l', u: 10, w: 3, k0: 13, k1: 17 }, ...[2, 8].flatMap((u) => [{ side: 'r' as const, u, w: 4, k0: 4, k1: 8 }, { side: 'r' as const, u, w: 4, k0: 13, k1: 17 }])], [C.white, C.cream1], lit);
      door(p, b, 1, 3, 7, [C.brown1, C.brown2]); door(p, b, 9, 3, 7, [C.blue3, C.blue4]);
      awning(p, b, 0, 5, 9, C.pink2, C.white); awning(p, b, 8, 13, 9, C.blue3, C.white);
      gable(p, b, { c: roof }, 9, w.r[0]);
      ridgeChimney(p, b, 9, 0.3, 5, [C.stone1, C.stone2, C.stone3]); ridgeChimney(p, b, 9, 0.75, 5, [C.stone1, C.stone2, C.stone3]);
      return;
    }
    // Flats: floors with balconies, and on the tower a glass crown.
    const floors = level === 4 ? 4 : 8, step = level === 4 ? 9 : 8;
    const b = box(20, cy, 13, floors * step + 4);
    walls(p, b, w);
    const list = Array.from({ length: floors }, (_, f) => f).flatMap((f) => {
      const k0 = 4 + f * step;
      return [...(f ? [{ side: 'l' as const, u: 1, w: 4, k0, k1: k0 + 4 }, { side: 'l' as const, u: 8, w: 4, k0, k1: k0 + 4 }] : []), { side: 'r' as const, u: 2, w: 4, k0, k1: k0 + 4 }, { side: 'r' as const, u: 8, w: 4, k0, k1: k0 + 4 }];
    });
    windows(p, b, list, [C.white, C.cream1], lit);
    for (let f = 1; f < floors; f++) {
      const at0 = 2 + f * step;
      for (let u = 0; u < 13; u++) { const [x, y] = onL(b, u, at0); p.px(x, y, C.white); const [x2, y2] = onR(b, u, at0); p.px(x2, y2, C.stone1); }
      // A plant on a balcony here and there.
      if ((f + k) % 2) { const [x, y] = onL(b, 2, at0 + 1); p.px(x, y, C.sage2); p.px(x + 1, y, C.sage3); } else { const [x, y] = onR(b, 9, at0 + 1); p.px(x, y, C.sage2); p.px(x, y - 1, C.pink1); }
    }
    door(p, b, 4, 5, 8, [C.blue2, C.blue3]);
    awning(p, b, 3, 10, 11, level === 5 ? '#ffc928' : C.pink2, C.white);
    flat(p, b, C.stone1, level === 5 ? '#ffe98a' : C.white, level === 5 ? '#d08a12' : C.stone2);
    const top0 = cy - b.h;
    if (level === 4) { const t = box(23, top0 + 1, 4, 5); walls(p, t, WALLS[2]!); flat(p, t, C.stone0, C.white, C.stone2); p.rect(13, top0 - 7, 1, 8, C.stone3); p.rect(11, top0 - 6, 5, 1, C.stone3); }
    else { const t = box(20, top0 + 1, 7, 8); walls(p, t, { l: [C.blue1, C.blue2], r: [C.blue2, C.blue3] }); hip(p, t, { c: ROOFS[4]! }, 7); p.rect(20, top0 - 22, 1, 8, C.brown3); p.px(20, top0 - 23, '#e0405e'); }
    p.disc(5, cy + 2, 3, 2, C.sage2); p.px(4, cy + 1, C.sage1); p.disc(34, cy + 3, 3, 2, C.sage2); p.px(33, cy + 2, C.pink1);
  },
});

export const WORKS: Record<string, Sprite> = { hall, mill, quarry, warehouse, builders, workshop, market, house: home(0), house2: home(1), house3: home(2), house4: home(3), mill2: mill, quarry2: quarry };

/* ---------------- walls ---------------- */

export const WALL = { w: 40, h: 40, cx: 20, cy: 28 };
/** A wall on one tile: a post, and a run toward each neighbour (1: c+1, 2: c−1, 4: r+1, 8: r−1). It follows the town hall. */
export function wall(p: Painter, mask: number, level: number) {
  const [l, r0, t] = ([[C.peach1, C.brown1, C.peach0], [C.cream1, C.cream3, C.cream0], [C.stone1, C.stone3, C.stone0], [C.lav1, C.lav3, C.lav0], ['#ffc928', '#b87400', '#ffe98a']] as const)[Math.min(5, Math.max(1, level)) - 1]!;
  const cx = 20, cy = 28;
  const run = (dx: 1 | -1, dy: 1 | -1) => {
    for (let i = 0; i < 16; i++) {
      const x = cx + dx * i, y = cy + dy * Math.floor(i / 2);
      const side = (dx === 1 && dy === 1) || (dx === -1 && dy === -1) ? l : r0;
      p.rect(x, y - 7, 1, 8, side);
      p.rect(x, y - 8, 1, 2, t);
      if (level === 1 && i % 4 === 3) p.rect(x, y - 7, 1, 8, r0);
      if (level >= 2 && (i + 1) % 5 === 0) p.px(x, y - 4, r0);
    }
  };
  // The far runs first, the near ones over the post's foot.
  if (mask & 2) run(-1, -1);
  if (mask & 8) run(1, -1);
  const b = box(cx, cy + 2, 4, 11);
  walls(p, b, { l: [l, r0], r: [r0, r0] });
  flat(p, b, t, t, l);
  if (level >= 4) { p.px(cx, cy - 13, '#ffc928'); p.px(cx, cy - 12, '#ffc928'); }
  if (mask & 1) run(1, 1);
  if (mask & 4) run(-1, 1);
}

/* ---------------- signs ---------------- */

export const SIGN = 16;
export type SignId = 'wood' | 'stone' | 'worker' | 'clock' | 'hall' | 'full' | 'land';

/** Small pictures for the counters and the bubbles over the buildings, 16×16. */
export function sign(p: Painter, id: SignId) {
  const o = '#2a1a4a';
  switch (id) {
    case 'wood': {
      for (const [x, y] of [[1, 7], [4, 3]] as const) {
        p.rect(x, y, 11, 6, o);
        p.rect(x + 1, y + 1, 9, 4, C.brown1);
        p.rect(x + 1, y + 1, 7, 1, C.peach2);
        p.rect(x + 2, y + 3, 4, 1, C.brown2);
        p.rect(x + 7, y + 1, 3, 4, C.peach0);
        p.rect(x + 8, y + 2, 1, 2, C.peach2);
      }
      break;
    }
    case 'stone': {
      p.poly([[2, 13], [1, 8], [5, 3], [11, 2], [15, 7], [14, 13]], o);
      p.poly([[3, 12], [2.5, 8.5], [6, 4], [10.5, 3.2], [13.6, 7.4], [13, 12]], C.stone1);
      p.poly([[6, 4], [10.5, 3.2], [9, 7], [5, 8]], C.white);
      p.poly([[9, 7], [13.6, 7.4], [13, 12], [9, 12]], C.stone2);
      break;
    }
    case 'worker': {
      p.disc(8, 7, 6, 5, o); p.rect(0, 8, 16, 4, o);
      p.disc(8, 7, 5, 4, '#ffc928'); p.rect(1, 9, 14, 2, '#e09a12');
      p.rect(7, 3, 2, 6, '#fff3c2'); p.rect(4, 5, 1, 3, '#fff3c2');
      break;
    }
    case 'clock': {
      p.disc(8, 8, 7, 7, o); p.disc(8, 8, 6, 6, C.white);
      p.rect(8, 4, 1, 5, o); p.rect(8, 8, 4, 1, o); p.px(8, 3, C.pink2); p.px(13, 8, C.pink2);
      break;
    }
    case 'hall': {
      p.poly([[8, 0], [16, 6], [0, 6]], o); p.rect(1, 6, 14, 9, o);
      p.poly([[8, 1.6], [13.5, 5.6], [2.5, 5.6]], C.blue2);
      p.rect(2, 7, 12, 6, C.cream2);
      for (const x of [3, 7, 11]) p.rect(x, 7, 2, 6, C.white);
      p.rect(1, 13, 14, 1, C.stone1);
      break;
    }
    case 'full': {
      p.disc(8, 8, 7, 7, o); p.disc(8, 8, 6, 6, '#ffc928');
      p.rect(7, 3, 2, 6, o); p.rect(7, 11, 2, 2, o);
      break;
    }
    case 'land': {
      p.poly([[8, 2], [16, 7], [8, 13], [0, 7]], o);
      p.poly([[8, 3.4], [14, 7], [8, 11], [2, 7]], C.sage1);
      p.rect(8, 0, 1, 8, o); p.poly([[9, 0], [14, 2], [9, 4]], C.pink2);
      break;
    }
  }
}
