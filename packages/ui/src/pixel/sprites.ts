import { awning, board, dome, ridgeChimney, door, flat, flowerBox, gable, hip, onL, onR, top, walls, windows, type Box } from './build';
import { C, inPoly, rng, type Painter, type Pt } from './paint';
import { WORKS } from './works';

/*
 * Every thing that stands in the city, as pixel art. A sprite is painted on its own small
 * canvas; (cx, cy) is the middle of its footprint, the point that sits on the tile's centre.
 */

export interface Sprite {
  readonly w: number;
  readonly h: number;
  readonly cx: number;
  readonly cy: number;
  /** `level`: the working buildings look different at each. */
  draw(p: Painter, lit: boolean, level?: number): void;
}

const ONE = { w: 40, h: 72, cx: 20, cy: 60 };
const TALL = { w: 40, h: 100, cx: 20, cy: 88 };
const BIG = { w: 72, h: 104, cx: 36, cy: 88 };

const box = (cx: number, cy: number, hw: number, h: number): Box => ({ cx, cy, hw, h });

/* ---------------- shared pieces ---------------- */

function canopy(p: Painter, cx: number, base: number, scale: number, leaf: readonly [string, string, string, string], dots?: string) {
  const discs: [number, number, number][] = [
    [cx, base - 15 * scale, 7 * scale],
    [cx - 5 * scale, base - 11 * scale, 5 * scale],
    [cx + 5 * scale, base - 11 * scale, 5 * scale],
    [cx, base - 20 * scale, 5 * scale],
  ];
  const inU = (x: number, y: number, d = 0, o = 0) => discs.some(([a, b, r]) => (x - a + o) ** 2 + (y - b + o) ** 2 <= (r - d) ** 2 + (r - d) * 0.8);
  for (let y = Math.floor(base - 28 * scale); y <= base - 4; y++)
    for (let x = Math.floor(cx - 12 * scale); x <= cx + 12 * scale; x++) {
      if (!inU(x, y)) continue;
      let c = leaf[2];
      if (inU(x, y, 2, 2)) c = leaf[1];
      if (inU(x, y, 4, 3) && (x + y) % 3 !== 0) c = leaf[0];
      if (!inU(x + 1, y + 1)) c = leaf[3];
      if (!inU(x, y, 0, -2) && c === leaf[2]) c = (x + y) % 2 ? leaf[3] : leaf[2];
      p.px(x, y, c);
    }
  if (dots) [[-3, -17], [4, -13], [-6, -10], [1, -22]].forEach(([dx, dy]) => p.px(cx + dx! * scale, base + dy! * scale, dots));
}

function trunk(p: Painter, x: number, base: number, h: number) {
  p.rect(x - 1, base - h, 2, h + 1, C.brown2);
  p.rect(x - 1, base - h, 1, h + 1, C.brown1);
}

const GREEN = [C.sage0, C.sage1, C.sage2, C.sage4] as const;
const BLOSSOM = [C.pink0, C.pink1, C.pink2, C.pink3] as const;

/** A wooden post with a cap. */
const post = (p: Painter, x: number, y: number, h: number, c: string = C.brown2) => p.rect(x, y - h, 1, h, c);

/* ---------------- buildings ---------------- */

const pinkHouse: Sprite = {
  ...ONE,
  draw(p, lit) {
    const b = box(20, 60, 12, 13);
    p.shadow(24, 62, 13, 5);
    walls(p, b, { l: [C.pink0, C.pink1], r: [C.pink1, C.pink2] });
    windows(p, b, [{ side: 'l', u: 1, w: 4, k0: 5, k1: 10 }, { side: 'r', u: 2, w: 4, k0: 5, k1: 10 }, { side: 'r', u: 7, w: 3, k0: 5, k1: 10 }], [C.white, C.pink0], lit);
    door(p, b, 7, 3, 8, [C.brown1, C.brown2]);
    flowerBox(p, b, 1, 4, 4);
    gable(p, b, { c: [C.pink2, C.pink3, C.pink3, C.pink1] }, 9, C.pink1);
    ridgeChimney(p, b, 9, 0.55, 5, [C.cream1, C.cream2, C.cream3]);
  },
};

const cafe: Sprite = {
  ...ONE,
  draw(p, lit) {
    const b = box(20, 60, 12, 14);
    p.shadow(24, 62, 13, 5);
    walls(p, b, { l: [C.cream0, C.cream1], r: [C.cream2, C.cream3] });
    windows(p, b, [{ side: 'l', u: 1, w: 4, k0: 2, k1: 8, style: 'glass' }, { side: 'r', u: 2, w: 4, k0: 4, k1: 10 }, { side: 'r', u: 7, w: 3, k0: 4, k1: 10 }], [C.brown2, C.cream3], lit);
    door(p, b, 7, 3, 9, [C.mint2, C.sage4]);
    awning(p, b, 0, 12, 12, C.mint1, C.white);
    gable(p, b, { c: [C.peach2, C.brown1, C.brown2, C.peach1] }, 8, C.cream2);
    // A little table and chair out front.
    p.rect(8, 63, 3, 1, C.brown1);
    post(p, 9, 66, 3, C.brown2);
    p.px(12, 64, C.brown1);
    p.px(12, 65, C.brown2);
    // The hanging cup sign.
    post(p, 6, 58, 8, C.brown3);
    p.rect(3, 50, 4, 3, C.white);
    p.px(4, 51, C.brown1);
    p.px(5, 51, C.brown1);
  },
};

const flowerShop: Sprite = {
  ...ONE,
  draw(p, lit) {
    const b = box(20, 60, 12, 13);
    p.shadow(24, 62, 13, 5);
    walls(p, b, { l: [C.lav0, C.lav1], r: [C.lav1, C.lav2] });
    windows(p, b, [{ side: 'l', u: 1, w: 4, k0: 2, k1: 8, style: 'glass' }, { side: 'r', u: 3, w: 5, k0: 4, k1: 9 }], [C.white, C.lav0], lit);
    door(p, b, 7, 3, 8, [C.pink2, C.pink3]);
    awning(p, b, 0, 12, 11, C.pink1, C.white);
    gable(p, b, { c: [C.sage2, C.sage3, C.sage3, C.sage1] }, 8, C.lav1);
    // Buckets of flowers by the door.
    const r = rng(5);
    for (let i = 0; i < 4; i++) {
      const [x, y] = onL(b, 1 + i * 1.5, 0);
      p.px(x - 2, y + 2, C.stone2);
      p.px(x - 2, y + 1, C.sage3);
      p.px(x - 2, y, [C.pink1, C.yel0, C.white, C.pink2][Math.floor(r() * 4)]!);
      p.px(x - 1, y, C.sage2);
    }
  },
};

const bakery: Sprite = {
  ...ONE,
  draw(p, lit) {
    const b = box(20, 60, 12, 13);
    p.shadow(24, 62, 13, 5);
    walls(p, b, { l: [C.peach0, C.peach1], r: [C.peach1, C.peach2] });
    windows(p, b, [{ side: 'l', u: 1, w: 5, k0: 2, k1: 7, style: 'glass' }, { side: 'r', u: 3, w: 4, k0: 4, k1: 9 }], [C.brown2, C.peach2], lit);
    // Loaves in the window.
    for (const u of [2, 4]) { const [x, y] = onL(b, u, 3); p.px(x, y, C.yel2); p.px(x + 1, y, C.peach2); }
    door(p, b, 8, 3, 8, [C.brown1, C.brown2]);
    awning(p, b, 0, 12, 11, C.yel1, C.cream0);
    gable(p, b, { c: [C.brown1, C.brown2, C.brown2, C.peach2] }, 8, C.peach1);
    ridgeChimney(p, b, 8, 0.6, 6, [C.stone1, C.stone2, C.stone3]);
  },
};

const library: Sprite = {
  ...ONE,
  draw(p, lit) {
    const b = box(20, 60, 14, 15);
    p.shadow(24, 62, 15, 6);
    walls(p, b, { l: [C.cream0, C.cream2], r: [C.cream2, C.cream3] });
    windows(p, b, [{ side: 'l', u: 2, w: 3, k0: 4, k1: 11, style: 'arch' }, { side: 'l', u: 10, w: 3, k0: 4, k1: 11, style: 'arch' }, { side: 'r', u: 2, w: 3, k0: 4, k1: 11, style: 'arch' }, { side: 'r', u: 8, w: 3, k0: 4, k1: 11, style: 'arch' }], [C.cream3, C.stone3], lit);
    // Columns.
    for (const u of [0, 6, 13]) for (let k = 1; k < 14; k++) { const [x, y] = onL(b, u, k); p.px(x, y, C.white); }
    door(p, b, 6, 4, 9, [C.blue3, C.blue4]);
    flat(p, b, C.stone1, C.stone0, C.stone2);
    board(p, b, 4, 8, 14, C.blue3, C.cream0);
    // Steps.
    for (let i = 0; i < 6; i++) { const [x, y] = onL(b, 5 + i, 0); p.px(x - 1, y + 1, C.stone1); p.px(x - 1, y + 2, C.stone2); }
  },
};

const clockTower: Sprite = {
  ...TALL,
  draw(p, lit) {
    const b = box(20, 88, 8, 34);
    p.shadow(23, 90, 10, 4);
    walls(p, b, { l: [C.stone0, C.stone1], r: [C.stone1, C.stone2] });
    for (let k = 6; k < 34; k += 6) for (let u = 0; u < 8; u++) { const [x, y] = onL(b, u, k); p.px(x, y, C.stone1); const [x2, y2] = onR(b, u, k); p.px(x2, y2, C.stone2); }
    windows(p, b, [{ side: 'l', u: 2, w: 3, k0: 8, k1: 13, style: 'arch' }, { side: 'r', u: 3, w: 3, k0: 8, k1: 13, style: 'arch' }], [C.stone2, C.stone3], lit);
    door(p, b, 3, 3, 6, [C.brown1, C.brown2]);
    // The clock.
    const [x, y] = onL(b, 4, 27);
    p.disc(x, y, 3, 3, C.cream0);
    p.px(x - 3, y, C.yel2); p.px(x + 3, y, C.yel2); p.px(x, y - 3, C.yel2); p.px(x, y + 3, C.yel2);
    p.line(x, y, x, y - 2, C.brown3);
    p.line(x, y, x + 2, y, C.brown3);
    hip(p, b, { c: [C.pink2, C.pink3, C.pink3, C.pink1] }, 11);
    p.px(20, 42, C.yel1); p.px(20, 41, C.yel1);
  },
};

const greenhouse: Sprite = {
  ...ONE,
  draw(p, lit) {
    const b = box(20, 60, 12, 11);
    p.shadow(24, 62, 13, 5);
    walls(p, b, { l: [C.blue0, C.sage3], r: [C.blue1, C.sage4] });
    const r = rng(3);
    for (let u = 0; u < 12; u++)
      for (let k = 1; k < 11; k++) {
        const frame = u % 4 === 0 || k % 5 === 0;
        const plant = k < 5 && r() < 0.6;
        const [x, y] = onL(b, u, k);
        p.px(x, y, frame ? C.white : plant ? (r() < 0.2 ? C.pink1 : C.sage2) : lit ? C.yel0 : C.blue0);
        const [x2, y2] = onR(b, u, k);
        p.px(x2, y2, frame ? C.cream1 : plant ? C.sage3 : lit ? C.yel1 : C.blue1);
      }
    gable(p, b, { c: [C.blue0, C.white, C.blue1, C.white] }, 7, C.blue1);
  },
};

const treeHouse: Sprite = {
  ...TALL,
  draw(p, lit) {
    p.shadow(23, 90, 11, 4);
    trunk(p, 20, 89, 40);
    p.rect(19, 70, 1, 18, C.brown1);
    // Ladder.
    for (let y = 60; y < 89; y += 3) p.rect(25, y, 3, 1, C.peach2);
    p.rect(25, 58, 1, 31, C.brown1); p.rect(27, 58, 1, 31, C.brown1);
    canopy(p, 20, 64, 1.25, GREEN, C.pink1);
    const b = box(20, 52, 8, 8);
    for (let x = 10; x < 31; x++) p.px(x, 53 + (x > 20 ? 1 : 0), C.brown2);
    walls(p, b, { l: [C.peach0, C.peach1], r: [C.peach1, C.peach2] });
    windows(p, b, [{ side: 'l', u: 2, w: 3, k0: 3, k1: 6 }, { side: 'r', u: 3, w: 3, k0: 3, k1: 6 }], [C.brown1, C.brown2], lit);
    gable(p, b, { c: [C.pink2, C.pink3, C.pink3, C.pink1] }, 6, C.peach1);
  },
};

const beachHouse: Sprite = {
  ...ONE,
  draw(p, lit) {
    p.shadow(24, 62, 13, 5);
    const b = box(20, 57, 12, 11);
    for (const [x, y] of [[8, 57], [20, 63], [32, 57]] as const) p.rect(x, y - 3, 1, 6, C.brown2);
    walls(p, b, { l: [C.blue0, C.blue1], r: [C.blue1, C.blue2] });
    // Clapboard siding.
    for (let u = 0; u < 12; u++) for (let k = 3; k < 11; k += 3) { const [x, y] = onL(b, u, k); p.px(x, y, C.blue1); const [x2, y2] = onR(b, u, k); p.px(x2, y2, C.blue2); }
    windows(p, b, [{ side: 'l', u: 2, w: 3, k0: 4, k1: 8 }, { side: 'r', u: 3, w: 4, k0: 4, k1: 8 }], [C.white, C.blue0], lit);
    door(p, b, 7, 3, 7, [C.peach1, C.peach2]);
    gable(p, b, { c: [C.peach1, C.peach2, C.peach2, C.peach0] }, 8, C.blue1);
    // Railing along the front.
  },
};

const lighthouse: Sprite = {
  ...TALL,
  draw(p, lit) {
    p.shadow(23, 90, 9, 4);
    const b = box(20, 88, 6, 36);
    walls(p, b, { l: [C.white, C.cream1], r: [C.cream1, C.cream2] });
    for (let u = 0; u < 6; u++)
      for (let k = 0; k < 36; k++) {
        if (Math.floor(k / 6) % 2) {
          const [x, y] = onL(b, u, k); p.px(x, y, C.pink2);
          const [x2, y2] = onR(b, u, k); p.px(x2, y2, C.pink3);
        }
      }
    door(p, b, 2, 2, 5, [C.blue3, C.blue4]);
    // The lamp room, on the tower's top.
    p.poly([[14, 53], [20, 50], [26, 53], [20, 56]], C.cream2);
    p.rect(13, 50, 15, 2, C.brown3);
    p.rect(15, 43, 11, 7, lit ? C.glow : C.yel0);
    p.rect(15, 43, 1, 7, C.brown3); p.rect(20, 43, 1, 7, C.brown3); p.rect(25, 43, 1, 7, C.brown3);
    dome(p, 20, 43, 6, [C.pink2, C.pink3, C.pink3]);
    p.px(20, 36, C.yel1);
    if (lit) for (let i = 0; i < 9; i++) { p.px(28 + i, 46 - Math.floor(i / 3), 'rgba(255,243,194,.6)'); p.px(12 - i, 46 - Math.floor(i / 3), 'rgba(255,243,194,.45)'); }
  },
};

const hillHouse: Sprite = {
  ...BIG,
  draw(p, lit) {
    const b = box(36, 88, 24, 20);
    p.shadow(42, 92, 26, 10);
    walls(p, b, { l: [C.cream0, C.cream1], r: [C.cream2, C.cream3] });
    const wl = [2, 8, 15, 20].map((u) => ({ side: 'l' as const, u, w: 3, k0: 11, k1: 16 }));
    const wl2 = [2, 20].map((u) => ({ side: 'l' as const, u, w: 3, k0: 3, k1: 8 }));
    const wr = [3, 9, 15, 20].flatMap((u) => [{ side: 'r' as const, u, w: 3, k0: 11, k1: 16 }, { side: 'r' as const, u, w: 3, k0: 3, k1: 8 }]);
    windows(p, b, [...wl, ...wl2, ...wr], [C.white, C.cream1], lit);
    // A porch with columns.
    door(p, b, 11, 4, 9, [C.lav2, C.lav3]);
    for (const u of [8, 16]) for (let k = 0; k < 10; k++) { const [x, y] = onL(b, u, k); p.px(x, y, C.white); }
    for (let u = 7; u < 18; u++) { const [x, y] = onL(b, u, 10); p.px(x, y, C.lav1); const [x2, y2] = onL(b, u, 11); p.px(x2, y2, C.lav0); }
    flowerBox(p, b, 2, 3, 2);
    flowerBox(p, b, 20, 3, 2);
    gable(p, b, { c: [C.lav1, C.lav2, C.lav3, C.lav0] }, 16, C.cream2, 2);
    ridgeChimney(p, b, 16, 0.7, 7, [C.pink1, C.pink2, C.pink3]);
    // Dormer.
    p.rect(24, 58, 5, 5, C.cream0);
    p.rect(25, 59, 3, 3, lit ? C.yel0 : C.blue1);
    p.poly([[23, 58], [26.5, 54], [30, 58]], C.lav2);
    // Garden in front.
    const r = rng(8);
    for (let i = 0; i < 26; i++) {
      const x = 14 + Math.floor(r() * 40), y = 92 + Math.floor(r() * 8);
      if (!inPoly(x + 0.5, y + 0.5, [[4, 88], [36, 104], [68, 88], [36, 72]] as Pt[])) continue;
      p.px(x, y, [C.pink1, C.yel0, C.white, C.lav1][Math.floor(r() * 4)]!);
      p.px(x, y + 1, C.sage3);
    }
  },
};

const arcade: Sprite = {
  ...ONE,
  draw(p, lit) {
    const b = box(20, 60, 12, 13);
    p.shadow(24, 62, 13, 5);
    walls(p, b, { l: [C.lav1, C.lav2], r: [C.lav2, C.lav3] });
    windows(p, b, [{ side: 'l', u: 1, w: 4, k0: 3, k1: 8, style: 'glass' }, { side: 'r', u: 2, w: 4, k0: 4, k1: 9 }, { side: 'r', u: 7, w: 3, k0: 4, k1: 9 }], [C.pink2, C.lav3], true);
    door(p, b, 7, 3, 8, [C.brown2, C.brown3]);
    flat(p, b, C.lav2, C.lav1, C.lav3);
    p.rect(9, 34, 14, 5, C.brown3);
    for (let x = 10; x < 22; x += 2) p.px(x, 36, lit || x % 4 ? C.pink1 : C.yel0);
    p.px(11, 35, C.yel0); p.px(20, 37, C.mint1);
  },
};

const museum: Sprite = {
  ...ONE,
  draw(p, lit) {
    const b = box(20, 60, 14, 14);
    p.shadow(24, 62, 15, 6);
    walls(p, b, { l: [C.stone0, C.stone1], r: [C.stone1, C.stone2] });
    for (const u of [0, 3, 10, 13]) for (let k = 1; k < 13; k++) { const [x, y] = onL(b, u, k); p.px(x, y, C.white); const [x2, y2] = onL(b, u + 1, k); p.px(x2, y2, C.stone1); }
    windows(p, b, [{ side: 'r', u: 2, w: 3, k0: 4, k1: 10, style: 'arch' }, { side: 'r', u: 8, w: 3, k0: 4, k1: 10, style: 'arch' }], [C.stone2, C.stone3], lit);
    door(p, b, 6, 3, 9, [C.pink2, C.pink3]);
    hip(p, b, { c: [C.stone1, C.stone2, C.stone3, C.white] }, 7);
    // A banner.
    const [x, y] = onL(b, 11, 11);
    p.rect(x, y, 2, 6, C.pink2);
    p.px(x, y + 6, C.pink3);
  },
};

const observatory: Sprite = {
  ...ONE,
  draw(p, lit) {
    const b = box(20, 60, 10, 10);
    p.shadow(24, 62, 12, 5);
    walls(p, b, { l: [C.cream0, C.cream1], r: [C.cream2, C.cream3] });
    windows(p, b, [{ side: 'l', u: 3, w: 3, k0: 3, k1: 7, style: 'round' }, { side: 'r', u: 4, w: 3, k0: 3, k1: 7 }], [C.cream3, C.stone3], lit);
    door(p, b, 6, 3, 6, [C.blue3, C.blue4]);
    dome(p, 20, 52, 10, [C.blue1, C.blue2, C.blue3]);
    p.rect(19, 43, 2, 9, C.blue4);
    p.line(21, 46, 29, 39, C.stone3);
    p.line(21, 47, 29, 40, C.stone2);
    p.px(30, 38, lit ? C.glow : C.yel0);
  },
};

const gumball: Sprite = {
  ...ONE,
  draw(p) {
    p.shadow(22, 62, 6, 2);
    const b = box(20, 60, 4, 7);
    walls(p, b, { l: [C.pink2, C.pink3], r: [C.pink3, C.brown3] });
    p.disc(20, 47, 5, 5, C.blue0);
    const r = rng(2);
    for (let i = 0; i < 12; i++) { const x = 16 + Math.floor(r() * 9), y = 43 + Math.floor(r() * 8); if ((x - 20) ** 2 + (y - 47) ** 2 < 18) p.px(x, y, [C.pink1, C.yel1, C.mint1, C.lav1][i % 4]!); }
    p.px(18, 44, C.white);
    p.rect(18, 41, 5, 1, C.pink3);
  },
};

const cabinet: Sprite = {
  ...ONE,
  draw(p, lit) {
    const b = box(20, 60, 5, 15);
    p.shadow(22, 62, 6, 2);
    walls(p, b, { l: [C.lav2, C.lav3], r: [C.lav3, C.brown3] });
    for (let u = 1; u < 4; u++) for (let k = 7; k < 11; k++) { const [x, y] = onL(b, u, k); p.px(x, y, lit || (u + k) % 3 ? C.blue1 : C.yel0); }
    for (let u = 0; u < 5; u++) { const [x, y] = onL(b, u, 13); p.px(x, y, C.pink1); const [x2, y2] = onL(b, u, 14); p.px(x2, y2, C.yel0); }
    const [x, y] = onL(b, 2, 5); p.px(x, y, C.pink1); p.px(x + 2, y + 1, C.mint1);
  },
};

/* ---------------- nature and decor ---------------- */

const tree: Sprite = { ...ONE, draw(p) { p.shadow(22, 61, 9, 3); trunk(p, 20, 60, 9); canopy(p, 20, 58, 1, GREEN, C.pink1); } };
const bush: Sprite = {
  ...ONE,
  draw(p) {
    p.shadow(21, 61, 7, 2);
    p.disc(20, 56, 6, 4, C.sage3);
    p.disc(19, 55, 5, 3, C.sage2);
    p.disc(18, 54, 3, 2, C.sage1);
    p.px(17, 53, C.sage0); p.px(22, 55, C.pink1); p.px(16, 57, C.pink1);
  },
};

const lamp: Sprite = {
  ...ONE,
  draw(p, lit) {
    const x = 20, b = 60;
    p.shadow(22, 61, 3, 1);
    p.rect(x - 1, b - 1, 3, 2, C.brown3);
    p.rect(x, b - 18, 1, 18, C.brown3);
    p.rect(x - 1, b - 23, 3, 5, lit ? C.glow : C.yel0);
    p.px(x - 1, b - 23, lit ? C.yel0 : C.yel1);
    p.rect(x - 2, b - 24, 5, 1, C.brown3);
    p.px(x, b - 25, C.brown3);
    if (lit) for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; p.px(x + Math.round(Math.cos(a) * 5), b - 21 + Math.round(Math.sin(a) * 4), 'rgba(255,243,194,.55)'); }
  },
};

const bench: Sprite = {
  ...ONE,
  draw(p) {
    const x = 13, y = 55;
    p.shadow(22, 61, 8, 2);
    for (let i = 0; i < 14; i++) {
      const yy = y + Math.floor(i / 2);
      p.px(x + i, yy, C.peach1); p.px(x + i, yy + 1, C.peach2);
      p.px(x + i, yy - 4, C.peach1); p.px(x + i, yy - 3, C.peach2);
    }
    for (const [dx, dy] of [[0, 0], [13, 6]] as const) { p.rect(x + dx, y + dy + 2, 1, 3, C.brown3); p.rect(x + dx, y + dy - 3, 1, 3, C.brown2); }
  },
};

const fountain: Sprite = {
  ...ONE,
  draw(p, lit) {
    p.shadow(22, 62, 12, 4);
    p.diamond(6, 53, C.stone2, 7);
    for (let x = 6; x < 34; x++) { const y = x < 20 ? 60 + Math.floor((x - 6) / 2) : 66 - Math.floor((x - 20) / 2); if (y < 66 || x === 20) { p.px(x, y, C.stone2); p.px(x, y + 1, C.stone3); } }
    p.diamond(7, 54, (x, y) => (y < 3 ? C.blue0 : C.blue1), 6);
    p.diamond(8, 55, C.blue2, 5);
    p.rect(19, 46, 3, 10, C.stone1); p.rect(19, 46, 1, 10, C.stone0);
    p.rect(17, 45, 7, 2, C.stone1);
    for (const [dx, dy] of [[-4, -3], [4, -3], [-6, 0], [6, 0], [0, -6], [-2, -8], [2, -8]] as const) p.px(20 + dx, 46 + dy, lit ? C.glow : C.white);
    p.px(18, 40, C.blue1); p.px(22, 40, C.blue1); p.px(20, 38, C.blue0);
  },
};

const iceCream: Sprite = {
  ...ONE,
  draw(p) {
    p.shadow(22, 62, 8, 3);
    const b = box(20, 58, 7, 6);
    walls(p, b, { l: [C.cream0, C.pink1], r: [C.pink0, C.pink2] });
    for (let u = 0; u < 7; u += 2) for (let k = 1; k < 6; k++) { const [x, y] = onL(b, u, k); p.px(x, y, C.pink0); }
    p.disc(14, 59, 1, 1, C.brown3); p.disc(25, 60, 1, 1, C.brown3);
    post(p, 20, 51, 12, C.brown3);
    p.disc(20, 38, 9, 3, (x) => (Math.floor((x - 11) / 3) % 2 ? C.white : C.pink1));
    p.px(20, 34, C.pink2);
    p.px(17, 50, C.yel0); p.px(18, 50, C.pink1); p.px(19, 50, C.mint1);
  },
};

const pond: Sprite = {
  ...ONE,
  draw(p) {
    p.diamond(6, 53, C.stone1, 7);
    p.diamond(7, 54, C.blue1, 6);
    p.diamond(9, 56, C.blue2, 4);
    p.px(14, 59, C.blue0); p.px(15, 59, C.blue0); p.px(24, 57, C.blue0);
    for (const [x, y] of [[13, 57], [24, 61], [20, 55]] as const) { p.disc(x, y, 2, 1, C.sage2); p.px(x, y - 1, C.sage1); }
    p.px(24, 60, C.pink1); p.px(13, 56, C.pink0);
    const r = rng(9);
    for (let i = 0; i < 10; i++) { const x = 6 + Math.floor(r() * 28); const y = x < 20 ? 60 - Math.floor((x - 6) / 2) : 53 + Math.floor((x - 20) / 2); p.px(x, y, C.stone0); }
  },
};

const flowerBed: Sprite = {
  ...ONE,
  draw(p) {
    const L: Pt = [9, 60], B: Pt = [20, 65], R: Pt = [31, 60], T: Pt = [20, 55];
    p.poly([L, B, [B[0], B[1] + 3], [L[0], L[1] + 3]], C.brown1);
    p.poly([B, R, [R[0], R[1] + 3], [B[0], B[1] + 3]], C.brown2);
    p.poly([L, B, R, T], C.brown2);
    const cols = [C.pink0, C.pink1, C.yel0, C.lav0, C.lav1, C.white];
    const r = rng(7);
    for (let i = 0; i < 30; i++) {
      const x = 11 + Math.floor(r() * 18), y = 55 + Math.floor(r() * 9);
      if (!inPoly(x + 0.5, y + 0.5, [L, B, R, T])) continue;
      p.px(x, y + 1, C.sage3); p.px(x, y, cols[Math.floor(r() * cols.length)]!);
      if (r() < 0.4) p.px(x + 1, y, C.sage2);
    }
  },
};

const swing: Sprite = {
  ...ONE,
  draw(p) {
    p.shadow(22, 62, 9, 3);
    for (const x of [10, 30]) { p.line(x - 3, 62, x, 40, C.brown2); p.line(x + 3, 62, x, 40, C.brown1); }
    p.rect(9, 39, 23, 2, C.brown2);
    p.rect(9, 39, 23, 1, C.peach2);
    p.rect(17, 41, 1, 13, C.stone2); p.rect(23, 41, 1, 13, C.stone2);
    p.rect(16, 54, 9, 2, C.pink2);
    p.rect(16, 54, 9, 1, C.pink1);
  },
};

const parasol: Sprite = {
  ...ONE,
  draw(p) {
    p.diamond(10, 57, (x) => (Math.floor(x / 2) % 2 ? C.blue1 : C.white), 5);
    post(p, 22, 60, 22, C.brown2);
    p.disc(22, 39, 10, 4, (x) => (Math.floor((x - 12) / 3) % 2 ? C.white : C.pink2));
    for (let x = 12; x <= 32; x += 3) p.px(x, 42, C.pink3);
    p.px(22, 34, C.pink3);
  },
};

const boat: Sprite = {
  ...ONE,
  draw(p) {
    p.disc(21, 62, 11, 2, 'rgba(255,255,255,.35)');
    p.poly([[9, 56], [33, 56], [29, 61], [13, 61]], C.white);
    p.poly([[10, 58], [32, 58], [29, 61], [13, 61]], C.blue3);
    p.rect(10, 56, 23, 1, C.brown2);
    p.rect(21, 30, 1, 26, C.brown2);
    p.poly([[22, 31], [22, 54], [33, 54]], C.white);
    p.poly([[22, 44], [22, 48], [29, 48]], C.pink1);
    p.poly([[20, 35], [20, 54], [12, 54]], C.cream0);
    p.px(21, 29, C.pink2); p.px(22, 29, C.pink2);
  },
};

const pier: Sprite = {
  ...ONE,
  draw(p) {
    p.diamond(4, 52, (x, y) => ((x + y * 2) % 6 < 1 ? C.brown2 : (x + 2 * y) % 6 < 3 ? C.peach1 : C.peach2), 8);
    for (const [x, y] of [[6, 60], [20, 67], [34, 60], [20, 53]] as const) { p.rect(x, y - 3, 1, 7, C.brown3); p.px(x, y - 3, C.brown1); }
    for (let x = 4; x < 36; x++) { const y = x < 20 ? 60 + Math.floor((x - 4) / 2) : 67 - Math.floor((x - 20) / 2); p.px(x, y + 1, C.brown2); }
  },
};

const statue: Sprite = {
  ...ONE,
  draw(p, lit) {
    p.shadow(22, 61, 8, 3);
    const b = box(20, 60, 6, 8);
    walls(p, b, { l: [C.stone0, C.stone1], r: [C.stone1, C.stone2] });
    p.poly([[14, 52], [20, 49], [26, 52], [20, 55]], C.stone0);
    // A gold star.
    const S: Pt[] = [];
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5; const rr = i % 2 ? 3 : 7; S.push([20 + Math.cos(a) * rr, 46 + Math.sin(a) * rr]); }
    p.poly(S, C.yel1);
    p.poly(S.map(([x, y]) => [x - 0.7, y - 0.7] as Pt), (x, y) => (x + y < 65 ? C.yel0 : null));
    p.px(18, 43, C.white);
    if (lit) p.disc(20, 46, 9, 9, (x, y) => ((x - 20) ** 2 + (y - 46) ** 2 > 60 ? 'rgba(255,243,194,.3)' : null));
  },
};

const balloon: Sprite = {
  ...TALL,
  draw(p) {
    p.shadow(22, 89, 6, 2);
    p.line(20, 88, 20, 62, C.stone2);
    p.rect(17, 58, 6, 4, C.brown1); p.rect(17, 58, 6, 1, C.brown2);
    p.line(17, 58, 14, 48, C.stone3); p.line(22, 58, 26, 48, C.stone3);
    p.disc(20, 36, 11, 13, (x) => [C.pink1, C.yel0, C.pink2, C.white][Math.floor((x - 9) / 4) % 4]!);
    p.disc(16, 30, 3, 4, 'rgba(255,255,255,.35)');
    p.rect(17, 48, 7, 1, C.pink3);
  },
};

const carousel: Sprite = {
  ...ONE,
  draw(p, lit) {
    p.shadow(22, 62, 13, 4);
    p.disc(20, 58, 13, 5, C.cream2);
    p.disc(20, 57, 13, 5, C.cream0);
    for (const x of [9, 15, 20, 25, 31]) p.rect(x, 39, 1, 18, C.yel2);
    for (const [x, y, c] of [[12, 52, C.white], [20, 54, C.pink0], [27, 51, C.lav0]] as const) { p.rect(x - 2, y - 2, 5, 3, c); p.px(x + 2, y - 3, c); p.px(x - 2, y + 1, C.brown2); p.px(x + 2, y + 1, C.brown2); }
    p.poly([[5, 40], [20, 26], [35, 40], [20, 44]], (x) => (Math.floor((x - 5) / 3) % 2 ? C.white : C.pink2));
    p.iso(5, 40, 16, 1, C.pink3);
    p.rect(20, 21, 1, 6, C.brown3);
    p.poly([[21, 21], [25, 22.5], [21, 24]], C.yel1);
    if (lit) for (let x = 6; x < 35; x += 3) p.px(x, 41 + (x < 20 ? Math.floor((x - 5) / 2) : Math.floor((35 - x) / 2)), C.glow);
  },
};

const gazebo: Sprite = {
  ...ONE,
  draw(p) {
    p.shadow(22, 62, 13, 4);
    p.diamond(6, 53, (x, y) => ((x + y) % 4 ? C.cream1 : C.cream2), 7);
    for (const [x, y] of [[7, 60], [14, 63], [26, 63], [33, 60]] as const) p.rect(x, y - 14, 1, 14, C.white);
    for (let x = 7; x < 34; x++) p.px(x, 55 + (x < 20 ? Math.floor((x - 7) / 3) : Math.floor((33 - x) / 3)), C.white);
    p.poly([[4, 46], [20, 36], [36, 46], [20, 52]], C.lav1);
    p.poly([[20, 36], [36, 46], [20, 52]], C.lav2);
    p.iso(4, 46, 17, 1, C.lav3);
    p.px(20, 34, C.yel1); p.px(20, 35, C.lav3);
  },
};

const mailbox: Sprite = {
  ...ONE,
  draw(p) {
    p.shadow(22, 61, 4, 1);
    p.rect(20, 50, 1, 11, C.brown2);
    p.rect(16, 44, 8, 6, C.blue3);
    p.rect(16, 44, 8, 1, C.blue2);
    p.rect(16, 44, 1, 6, C.blue2);
    p.rect(24, 42, 1, 5, C.brown3);
    p.rect(25, 42, 2, 2, C.pink2);
    p.rect(18, 46, 3, 1, C.blue4);
  },
};

const signpost: Sprite = {
  ...ONE,
  draw(p) {
    p.shadow(22, 61, 4, 1);
    p.rect(20, 38, 1, 23, C.brown2);
    p.poly([[12, 41], [26, 41], [28, 43], [26, 45], [12, 45]], C.peach1);
    p.rect(13, 43, 10, 1, C.brown2);
    p.poly([[28, 47], [14, 47], [12, 49], [14, 51], [28, 51]], C.cream1);
    p.rect(16, 49, 10, 1, C.brown2);
  },
};

const picnic: Sprite = {
  ...ONE,
  draw(p) {
    p.shadow(22, 62, 11, 4);
    p.poly([[8, 54], [20, 48], [32, 54], [20, 60]], (x, y) => ((Math.floor(x / 2) + y) % 2 ? C.pink1 : C.white));
    p.iso(8, 54, 13, 1, C.pink3);
    p.isoUp(20, 60, 13, 1, C.pink2);
    for (const [x, y] of [[11, 56], [29, 56], [20, 61]] as const) p.rect(x, y, 1, 4, C.brown2);
    p.iso(5, 60, 10, 1, C.peach2);
    p.isoUp(27, 64, 10, 1, C.peach2);
  },
};

/* ---------------- flat ground pieces (one tile, 32×16) ---------------- */

export const GROUND_SIZE = { w: 32, h: 16, cx: 16, cy: 8 };

export function groundPiece(p: Painter, id: string, seed: number) {
  const r = rng(seed);
  if (id === 'path') {
    p.diamond(0, 0, (x, y) => {
      const a = (Math.floor(x / 2) + y) % 5 === 0, b = (Math.floor((32 - x) / 2) + y) % 5 === 0;
      if (a || b) return C.cream2;
      return r() < 0.06 ? C.cream0 : C.cream1;
    });
    return;
  }
  p.diamond(0, 0, () => { const v = r(); return v < 0.06 ? C.sage0 : v < 0.14 ? C.sage2 : C.grass; });
  const flowers = id === 'wildflowers' ? 9 : 1;
  for (let i = 0; i < 3 + flowers; i++) {
    const x = 7 + Math.floor(r() * 18), y = 4 + Math.floor(r() * 8);
    if (i < 3) { p.px(x, y, C.sage3); p.px(x - 1, y - 1, C.sage2); p.px(x + 1, y - 1, C.sage2); }
    else { p.px(x, y, [C.pink0, C.yel0, C.white, C.pink1, C.lav1][Math.floor(r() * 5)]!); p.px(x, y + 1, C.sage3); }
  }
}

export const SPRITES: Record<string, Sprite> = {
  ...WORKS,
  'pink-house': pinkHouse,
  cafe,
  'flower-shop': flowerShop,
  bakery,
  library,
  'clock-tower': clockTower,
  greenhouse,
  'tree-house': treeHouse,
  'beach-house': beachHouse,
  lighthouse,
  'hill-house': hillHouse,
  arcade,
  museum,
  observatory,
  gumball,
  cabinet,
  tree,
  bush,
  lamp,
  bench,
  fountain,
  'ice-cream': iceCream,
  pond,
  'flower-bed': flowerBed,
  swing,
  parasol,
  boat,
  pier,
  statue,
  balloon,
  carousel,
  gazebo,
  mailbox,
  signpost,
  picnic,
};

/* ---------------- upgrades and the building site ---------------- */

/** What an upgraded building gains: 2 flower boxes, 3 a white fence and shrubs, 4 a flag, 5 gold. */
export function upgrade(p: Painter, level: number, s: { cx: number; cy: number }, size: number, lit: boolean) {
  const hw = 15 * size, cx = s.cx, cy = s.cy;
  const L: Pt = [cx - hw, cy + 1], B: Pt = [cx, cy + 1 + hw / 2], R: Pt = [cx + hw, cy + 1];
  if (level >= 3) {
    for (let i = 0; i <= hw; i += 3) { p.rect(L[0] + i, L[1] + Math.floor(i / 2) - 3, 1, 4, C.white); p.rect(B[0] + i, B[1] - Math.floor(i / 2) - 3, 1, 4, C.white); }
    p.iso(L[0], L[1] - 2, hw, 1, C.white);
    p.isoUp(B[0], B[1] - 2, hw, 1, C.cream1);
    for (const [x, y] of [L, R]) { p.disc(x, y - 3, 3, 2, C.sage2); p.px(x - 1, y - 4, C.sage1); }
  }
  if (level >= 2) for (const [x, y] of [[cx - hw * 0.45, cy + hw * 0.32], [cx + hw * 0.45, cy + hw * 0.32]] as const) {
    p.rect(x - 3, y, 6, 2, C.brown1);
    for (let i = 0; i < 6; i++) p.px(x - 3 + i, y - 1, i % 2 ? C.pink1 : C.yel0);
  }
  if (level >= 4) {
    const fx = cx + hw * 0.7, fy = cy - 2;
    p.rect(fx, fy - 30, 1, 30, C.brown3);
    p.poly([[fx + 1, fy - 30], [fx + 8, fy - 27.5], [fx + 1, fy - 25]], C.pink2);
    p.px(fx, fy - 31, C.yel1);
    if (lit) { p.disc(L[0] + 4, L[1] - 6, 2, 2, 'rgba(255,243,194,.5)'); p.disc(R[0] - 4, R[1] - 6, 2, 2, 'rgba(255,243,194,.5)'); }
  }
  if (level >= 5) for (const [x, y] of [[cx - 10, cy - 40], [cx + 8, cy - 48], [cx - 2, cy - 54]] as const) {
    p.px(x, y, C.yel0); p.px(x - 1, y, C.yel1); p.px(x + 1, y, C.yel1); p.px(x, y - 1, C.yel1); p.px(x, y + 1, C.yel1);
  }
}

/**
 * The main project's site, before the building itself: 0 a fenced plot with a sign, 1 the
 * foundations and a frame in scaffolding, 2 walls up and half a roof. (3 is the building.)
 */
export function site(p: Painter, stage: number) {
  const cx = 20, cy = 60;
  const L: Pt = [cx - 12, cy], B: Pt = [cx, cy + 6], R: Pt = [cx + 12, cy], T: Pt = [cx, cy - 6];
  const r = rng(11);
  p.diamond(4, 52, () => (r() < 0.1 ? C.peach2 : r() < 0.1 ? C.peach0 : C.peach1));
  if (stage >= 1) {
    p.poly([L, B, R, T], C.cream2);
    p.poly([L, B, [B[0], B[1] + 2], [L[0], L[1] + 2]], C.cream3);
    p.iso(L[0], L[1], 13, 1, C.cream1);
  }
  if (stage === 1) {
    for (const [x, y] of [L, B, R, T]) p.rect(x, y - 13, 1, 13, C.peach2);
    p.iso(8, 47, 13, 1, C.peach2);
    p.iso(32, 47, 13, -1, C.peach2);
  }
  if (stage === 2) {
    const b = box(cx, cy, 12, 13);
    walls(p, b, { l: [C.cream0, C.cream1], r: [C.cream2, C.cream3] });
    const t = top(b);
    const M1: Pt = [(t.L[0] + t.T[0]) / 2, (t.L[1] + t.T[1]) / 2 - 9];
    const M2: Pt = [(t.B[0] + t.R[0]) / 2, (t.B[1] + t.R[1]) / 2 - 9];
    p.poly([M1, M2, t.R, t.T], C.pink3);
    p.poly([t.B, t.R, M2], C.cream2);
  }
  if (stage >= 1) {
    for (const [x, y] of [[3, 10], [16, 16], [29, 10]] as const) p.rect(4 + x, 52 + y - 24, 1, 24, C.brown2);
    for (const k of [9, 17]) { p.iso(7, 62 - k, 14, 1, C.brown1); p.iso(33, 62 - k, 14, -1, C.brown1); }
    p.line(7, 46, 19, 58, C.brown1);
  }
  // The fence and the sign.
  p.iso(6, 57, 15, 1, C.peach1); p.iso(34, 57, 15, -1, C.peach1);
  p.iso(6, 54, 15, 1, C.peach2); p.iso(34, 54, 15, -1, C.peach2);
  for (const [x, y] of [[6, 60], [20, 67], [34, 60], [20, 53]] as const) p.rect(x, y - 7, 1, 7, C.brown2);
  p.rect(31, 53, 1, 9, C.brown3);
  p.rect(27, 48, 9, 6, C.yel0);
  p.rect(27, 48, 9, 1, C.brown2);
  const n = [1, 3, 5][stage] ?? 7;
  p.rect(28, 51, 7, 1, C.cream2);
  p.rect(28, 51, n, 1, C.pink2);
}
