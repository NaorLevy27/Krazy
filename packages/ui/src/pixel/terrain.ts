import { C, rng, type Painter } from './paint';

/*
 * Ground tiles in pixels: one 32×16 diamond per tile, its texture by district, plus the
 * island's rim where a tile has no neighbour in front. Water knows which sides touch land
 * (foam) and how far out it is (deeper blue).
 */

export type Terrain = 'street' | 'square' | 'garden' | 'beach' | 'meadow' | 'forest' | 'lake' | 'market' | 'road' | 'water';

export const TILE_SIZE = { w: 32, h: 24, cx: 16, cy: 8 };

/** The colour set's tint for the square (two paving tones). */
export interface Tint {
  readonly a: string;
  readonly b: string;
}

export interface TileOpts {
  readonly terrain: Terrain;
  readonly variant: number;
  /** Water: sides touching land (1: c+1, 2: c−1, 4: r+1, 8: r−1). Beach: wet sand if set. */
  readonly shore: number;
  readonly depth: number;
  readonly left: boolean;
  readonly right: boolean;
  /** Roads: which way they run. */
  readonly along: 'c' | 'r';
  readonly tint: Tint;
}

const SEA = [C.blue1, C.blue2, C.blue3] as const;

export function tile(p: Painter, o: TileOpts) {
  const r = rng(o.variant * 7919 + 13);
  const t = o.terrain;
  const fill = (x: number, y: number): string => {
    const v = r();
    switch (t) {
      case 'street':
        return v < 0.06 ? C.sage0 : v < 0.13 ? C.sage2 : C.grass;
      case 'garden':
        return v < 0.07 ? C.sage0 : v < 0.16 ? C.sage3 : C.sage1;
      case 'meadow':
        return v < 0.08 ? C.yel0 : v < 0.16 ? C.sage1 : C.sage0;
      case 'forest':
        return v < 0.12 ? C.sage4 : v < 0.25 ? C.sage2 : C.sage3;
      case 'lake':
        return v < 0.07 ? C.sage0 : v < 0.14 ? C.sage2 : C.grass;
      case 'square': {
        // Paving in two tones, laid on the grid.
        const k = (Math.floor((x + 2 * y) / 8) + Math.floor((2 * y - x + 64) / 8)) % 2;
        const edge = (x + 2 * y) % 8 === 0 || (2 * y - x + 64) % 8 === 0;
        return edge ? C.cream2 : k ? o.tint.a : o.tint.b;
      }
      case 'market': {
        const row = Math.floor((x + 2 * y) / 4);
        const brick = (row % 2 ? Math.floor((2 * y - x + 64) / 6) : Math.floor((2 * y - x + 67) / 6)) % 2;
        const mortar = (x + 2 * y) % 4 === 0;
        return mortar ? C.peach0 : brick ? C.peach1 : C.peach2;
      }
      case 'beach':
        if (o.shore) return v < 0.1 ? C.peach1 : C.cream2;
        return v < 0.08 ? C.cream0 : v < 0.14 ? C.peach0 : C.cream1;
      case 'road':
        return v < 0.025 ? C.stone2 : v < 0.04 ? C.stone0 : C.stone1;
      case 'water': {
        const d = Math.min(2, o.depth);
        return y > 11 && d < 2 ? SEA[d + 1]! : SEA[d]!;
      }
    }
  };
  p.diamond(0, 0, fill);

  if (t === 'road') {
    // A dashed centre line along the road, and kerbs.
    if (o.along === 'r') for (let i = 0; i < 12; i++) { if (i % 6 < 3) p.px(22 - i, 5 + Math.floor(i / 2) + 0, C.cream0); }
    else for (let i = 0; i < 12; i++) { if (i % 6 < 3) p.px(10 + i, 5 + Math.floor(i / 2), C.cream0); }
  }
  if (t === 'water') {
    for (let i = 0; i < 3; i++) {
      const x = 8 + Math.floor(r() * 16), y = 4 + Math.floor(r() * 8);
      p.rect(x, y, 3, 1, o.depth >= 1 ? C.blue1 : C.blue0);
    }
    const s = o.shore;
    // Foam just inside each side that meets land.
    if (s & 1) p.iso(28, 8, 12, -1, C.white);
    if (s & 2) p.iso(13, 2, 12, -1, C.white);
    if (s & 4) p.iso(3, 8, 12, 1, C.white);
    if (s & 8) p.iso(18, 2, 12, 1, C.white);
  }
  if (t === 'garden' || t === 'meadow' || t === 'street') {
    const n = t === 'meadow' ? 3 : t === 'garden' ? 2 : r() < 0.5 ? 1 : 0;
    for (let i = 0; i < n; i++) {
      const x = 9 + Math.floor(r() * 14), y = 5 + Math.floor(r() * 6);
      p.px(x, y, [C.pink0, C.yel0, C.white, C.pink1][Math.floor(r() * 4)]!);
    }
    for (let i = 0; i < 2; i++) {
      const x = 8 + Math.floor(r() * 16), y = 4 + Math.floor(r() * 8);
      p.px(x, y, C.sage3); p.px(x - 1, y - 1, C.sage2); p.px(x + 1, y - 1, C.sage2);
    }
  }
  if (t === 'forest' && r() < 0.5) {
    const x = 12 + Math.floor(r() * 8), y = 6 + Math.floor(r() * 4);
    p.px(x, y - 2, C.sage4); p.px(x - 1, y - 1, C.sage4); p.px(x, y - 1, C.sage3); p.px(x + 1, y - 1, C.sage4); p.px(x, y, C.brown2);
  }
  if (t === 'beach' && !o.shore && r() < 0.4) p.px(10 + Math.floor(r() * 12), 5 + Math.floor(r() * 6), C.white);

  // The rim: earth under the front edges.
  const wet = t === 'water';
  const lip = wet ? C.blue3 : t === 'road' ? C.stone2 : t === 'beach' ? C.peach1 : t === 'square' || t === 'market' ? C.cream3 : C.sage3;
  const lipR = wet ? C.blue4 : t === 'road' ? C.stone3 : t === 'beach' ? C.peach2 : t === 'square' || t === 'market' ? C.stone2 : C.sage4;
  const soil = wet ? C.blue3 : C.peach2, soilR = wet ? C.blue4 : C.brown1;
  if (o.left) for (let x = 0; x < 16; x++) { const y = 8 + Math.floor(x / 2) + 1; p.rect(x, y, 1, 1, lip); p.rect(x, y + 1, 1, 5, soil); p.px(x, y + 6, wet ? C.blue4 : C.brown1); }
  if (o.right) for (let x = 16; x < 32; x++) { const y = 16 - Math.floor((x - 16) / 2); p.rect(x, y, 1, 1, lipR); p.rect(x, y + 1, 1, 5, soilR); p.px(x, y + 6, wet ? C.blue4 : C.brown2); }
}
