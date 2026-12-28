import { awning, board, chimney, door, flat, flowerBox, gable, hip, onL, onR, walls, windows, type Box } from './build';
import { C, rng, type Painter, type Pt } from './paint';
import type { Sprite } from './sprites';

/* The city's working buildings, and the small signs of what they make. */

const ONE = { w: 40, h: 72, cx: 20, cy: 60 };
const BIG = { w: 72, h: 118, cx: 36, cy: 102 };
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

/** Town hall: columns, a clock tower and a flag. Two tiles wide, the tallest thing in town. */
const hall: Sprite = {
  ...BIG,
  draw(p, lit) {
    const b = box(36, 102, 24, 20);
    p.shadow(42, 106, 26, 10);
    // Steps all round.
    const s = box(36, 103, 27, 3);
    walls(p, s, { l: [C.stone0, C.stone2], r: [C.stone1, C.stone3] });
    flat(p, s, C.stone0, C.white, C.stone2);
    walls(p, b, { l: [C.cream0, C.cream2], r: [C.cream2, C.cream3] });
    windows(p, b, [
      ...[1, 5, 18, 21].map((u) => ({ side: 'l' as const, u, w: 3, k0: 5, k1: 14, style: 'arch' as const })),
      ...[2, 7, 12, 17].map((u) => ({ side: 'r' as const, u, w: 3, k0: 5, k1: 14, style: 'arch' as const })),
    ], [C.white, C.cream1], lit);
    door(p, b, 11, 4, 11, [C.blue3, C.blue4]);
    for (const u of [8, 10, 15, 17]) for (let k = 1; k < 17; k++) { const [x, y] = onL(b, u, k); p.px(x, y, k % 16 === 1 ? C.stone1 : C.white); }
    for (let u = 7; u < 19; u++) for (const [k, c] of [[17, C.cream1], [18, C.white], [19, C.yel1]] as const) { const [x, y] = onL(b, u, k); p.px(x, y, c); }
    hip(p, b, { c: [C.blue3, C.blue4, C.blue4, C.blue2] }, 13);
    // The tower, its clock and the dome.
    const t = box(36, 76, 7, 22);
    walls(p, t, { l: [C.cream0, C.cream2], r: [C.cream2, C.cream3] });
    const [x, y] = onL(t, 3, 15);
    p.disc(x, y, 3, 3, C.white);
    p.px(x, y - 1, C.brown3); p.px(x, y, C.brown3); p.px(x + 1, y, C.brown3);
    const [x2, y2] = onR(t, 3, 15);
    p.disc(x2, y2, 2, 3, C.cream0);
    p.px(x2, y2, C.brown3); p.px(x2, y2 - 1, C.brown3);
    hip(p, t, { c: [C.yel1, C.yel2, C.yel2, C.yel0] }, 9);
    p.rect(36, 32, 1, 14, C.brown3);
    p.poly([[37, 32], [46, 35], [37, 38]], C.pink2);
    p.px(36, 31, C.yel0);
    flowerBox(p, b, 1, 5, 2);
    flowerBox(p, b, 19, 4, 2);
  },
};

/** Lumber mill: a plank hut, a round saw and a pile of logs. */
const mill: Sprite = {
  ...ONE,
  draw(p, lit) {
    const b = box(21, 58, 11, 12);
    p.shadow(24, 61, 14, 5);
    walls(p, b, { l: [C.peach1, C.brown1], r: [C.peach2, C.brown2] });
    for (let k = 3; k < 12; k += 3) for (let u = 0; u < 11; u++) { const [x, y] = onL(b, u, k); p.px(x, y, C.peach2); const [x2, y2] = onR(b, u, k); p.px(x2, y2, C.brown1); }
    windows(p, b, [{ side: 'r', u: 3, w: 5, k0: 4, k1: 9 }], [C.cream1, C.brown2], lit);
    gable(p, b, { c: [C.sage3, C.sage4, C.sage4, C.sage2] }, 8, C.peach2);
    // The saw in the open front.
    const [x, y] = onL(b, 5, 4);
    p.disc(x, y, 4, 4, C.stone3);
    p.disc(x, y, 3, 3, C.stone1);
    p.px(x, y, C.brown3); p.px(x - 2, y - 1, C.white); p.px(x - 1, y - 2, C.white);
    for (const [dx, dy] of [[0, -5], [4, -3], [-4, -3], [5, 0], [-5, 0]] as const) p.px(x + dx, y + dy, C.stone3);
    log(p, 5, 62); log(p, 8, 65); log(p, 7, 61);
    p.px(20, 69, C.yel0); p.px(23, 68, C.yel0); p.px(18, 70, C.peach0);
  },
};

/** Quarry: a stepped pit, a wooden crane and cut blocks. */
const quarry: Sprite = {
  ...ONE,
  draw(p, lit) {
    const L: Pt = [5, 60], B: Pt = [20, 67], R: Pt = [35, 60], T: Pt = [20, 52];
    p.shadow(22, 61, 16, 6);
    // The rock face behind, two steps of it.
    p.poly([L, B, R, [35, 50], [27, 44], [18, 40], [9, 47]], C.stone2);
    p.poly([[20, 67], R, [35, 50], [27, 44], [20, 52]], C.stone3);
    p.poly([[9, 47], [18, 40], [27, 44], [20, 52]], C.stone1);
    p.poly([[9, 47], [18, 40], [20, 42], [12, 49]], C.stone0);
    p.poly([[8, 56], [20, 62], [32, 56], [20, 50]], C.stone1);
    p.iso(8, 56, 12, 1, C.stone0);
    p.isoUp(20, 62, 12, 1, C.stone2);
    p.poly([[12, 57], [20, 61], [28, 57], [20, 53]], C.stone3);
    const r = rng(4);
    for (let i = 0; i < 22; i++) { const x = 8 + Math.floor(r() * 24), y = 45 + Math.floor(r() * 16); if (i % 2) p.px(x, y, C.stone0); else p.px(x, y, C.stone3); }
    void T;
    // The crane and its load.
    p.rect(27, 26, 2, 28, C.brown1); p.rect(28, 26, 1, 28, C.brown2);
    p.line(28, 27, 12, 33, C.brown1); p.line(28, 28, 12, 34, C.brown2);
    p.line(28, 38, 19, 31, C.brown2);
    p.rect(13, 34, 1, 13, C.brown3);
    block(p, 11, 47, 5);
    block(p, 6, 61, 5); block(p, 12, 64, 5); block(p, 10, 59, 4);
    p.rect(26, 23, 4, 3, lit ? C.glow : C.yel1);
  },
};

/** Warehouse: long doors, crates outside. */
const warehouse: Sprite = {
  ...ONE,
  draw(p, lit) {
    const b = box(20, 60, 14, 12);
    p.shadow(24, 62, 16, 6);
    walls(p, b, { l: [C.pink1, C.pink3], r: [C.pink2, C.pink3] });
    // The big door, with its cross planks.
    for (let u = 3; u < 11; u++) for (let k = 0; k < 9; k++) { const [x, y] = onL(b, u, k); p.px(x, y, k === 8 || u === 3 || u === 10 ? C.white : Math.abs(u - 6.5) - 0.5 === Math.abs(k - 4) ? C.white : C.brown1); }
    windows(p, b, [{ side: 'r', u: 2, w: 4, k0: 5, k1: 9 }, { side: 'r', u: 8, w: 4, k0: 5, k1: 9 }], [C.white, C.pink3], lit);
    gable(p, b, { c: [C.stone2, C.stone3, C.stone3, C.stone0] }, 9, C.pink2);
    for (const [x, y] of [[4, 64], [9, 66], [6, 60]] as const) {
      p.rect(x, y - 1, 5, 5, C.peach1); p.rect(x, y - 1, 5, 1, C.peach0); p.rect(x + 4, y, 1, 4, C.peach2);
      p.line(x, y + 3, x + 3, y, C.brown1);
    }
  },
};

/** Builders' house: scaffolding on one side, a yellow helmet for a sign. */
const builders: Sprite = {
  ...ONE,
  draw(p, lit) {
    const b = box(20, 60, 12, 14);
    p.shadow(24, 62, 13, 5);
    walls(p, b, { l: [C.yel0, C.yel1], r: [C.yel1, C.yel2] });
    windows(p, b, [{ side: 'l', u: 1, w: 4, k0: 5, k1: 10 }, { side: 'r', u: 2, w: 3, k0: 5, k1: 10 }], [C.white, C.cream1], lit);
    door(p, b, 7, 3, 8, [C.blue3, C.blue4]);
    gable(p, b, { c: [C.blue3, C.blue4, C.blue4, C.blue2] }, 8, C.yel1);
    // Scaffold on the right wall.
    for (const u of [6, 11]) for (let k = 0; k < 17; k++) { const [x, y] = onR(b, u, k); p.px(x + 1, y, C.brown2); }
    for (const k of [6, 12]) for (let u = 6; u < 12; u++) { const [x, y] = onR(b, u, k); p.px(x + 1, y, C.brown1); }
    // The helmet.
    p.rect(11, 38, 1, 4, C.brown3);
    p.disc(11, 36, 4, 3, C.yel1); p.rect(6, 37, 11, 1, C.yel2); p.px(9, 34, C.white); p.px(10, 34, C.white);
    // A ladder and a bucket.
    p.line(3, 66, 7, 52, C.brown1); p.line(6, 67, 10, 53, C.brown1);
    for (let i = 0; i < 4; i++) p.rect(4 + i, 63 - i * 3, 3, 1, C.brown1);
    p.rect(13, 67, 4, 3, C.stone2); p.rect(13, 67, 4, 1, C.white);
  },
};

/** Workshop: a tall chimney, a cog on the wall, an anvil by the door. */
const workshop: Sprite = {
  ...ONE,
  draw(p, lit) {
    const b = box(20, 60, 12, 13);
    p.shadow(24, 62, 13, 5);
    chimney(p, 27, 30, 24, [C.pink1, C.pink2, C.pink3]);
    for (const [x, y, r] of [[29, 25, 2], [31, 20, 3], [34, 15, 2]] as const) p.disc(x, y, r, r, C.stone0);
    walls(p, b, { l: [C.mint1, C.mint2], r: [C.mint2, C.sage4] });
    windows(p, b, [{ side: 'r', u: 2, w: 7, k0: 4, k1: 9, style: 'glass' }], [C.brown2, C.sage4], true);
    door(p, b, 1, 5, 9, [lit ? C.yel1 : C.peach2, C.brown2]);
    flat(p, b, C.mint2, C.mint0, C.sage4);
    // The cog.
    const [x, y] = onL(b, 9, 9);
    for (const [dx, dy] of [[0, -4], [0, 4], [4, 0], [-4, 0], [3, -3], [-3, -3], [3, 3], [-3, 3]] as const) p.px(x + dx, y + dy, C.stone3);
    p.disc(x, y, 3, 3, C.stone2); p.disc(x, y, 1, 1, C.brown3);
    // The anvil.
    p.rect(8, 65, 7, 2, C.stone3); p.rect(10, 67, 3, 2, C.stone3); p.rect(8, 65, 7, 1, C.stone1); p.rect(9, 69, 5, 1, C.brown2);
  },
};

/** Market: two striped stalls, goods in front. */
const market: Sprite = {
  ...ONE,
  draw(p, lit) {
    const b = box(20, 60, 13, 10);
    p.shadow(24, 62, 15, 6);
    walls(p, b, { l: [C.cream1, C.cream3], r: [C.cream2, C.cream3] });
    windows(p, b, [{ side: 'l', u: 1, w: 11, k0: 2, k1: 7, style: 'glass' }, { side: 'r', u: 1, w: 10, k0: 2, k1: 7, style: 'glass' }], [C.brown1, C.brown2], lit);
    flat(p, b, C.pink1, C.white, C.pink2);
    awning(p, b, 0, 13, 12, C.pink2, C.white);
    for (let u = 0; u < 13; u++) for (let d = 0; d < 3; d++) { const [x, y] = onR(b, u, 12 - d); p.px(x, y, Math.floor(u / 2) % 2 ? C.stone0 : C.blue3); }
    board(p, b, 3, 7, 16, C.yel1, C.brown2);
    const goods = [C.pink2, C.yel1, C.sage2, C.peach2];
    for (const [i, x, y] of [[0, 4, 63], [1, 9, 66], [2, 24, 68], [3, 29, 65]] as const) {
      p.rect(x, y, 5, 3, C.brown1); p.rect(x, y, 5, 1, C.brown2);
      for (let k = 0; k < 5; k++) p.px(x + k, y - 1 - (k % 2), goods[i]!);
    }
  },
};

export const WORKS: Record<string, Sprite> = { hall, mill, quarry, warehouse, builders, workshop, market };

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
