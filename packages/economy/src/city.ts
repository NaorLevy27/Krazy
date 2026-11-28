import { CHAPTERS, isChapterOpen, itemById, type ChapterId, type WorldItem } from './world';

/*
 * The city is a square tile grid seen isometrically. Four districts sit in the quadrants,
 * split by a cross of roads; the beach quadrant ends in water along its outer edge.
 */

export const GRID = 14;
const ROAD = 6;

export type Terrain = 'street' | 'square' | 'garden' | 'beach' | 'road' | 'water';
export type District = Exclude<ChapterId, 'home'>;

export interface Placement {
  /** Unique per placed instance (repeatable decor has many). */
  readonly id: string;
  readonly itemId: string;
  readonly c: number;
  readonly r: number;
  readonly flip: boolean;
}

export type Layout = readonly Placement[];

export const inBounds = (c: number, r: number) => c >= 0 && r >= 0 && c < GRID && r < GRID;

export function districtOf(c: number, r: number): District | null {
  if (c === ROAD || r === ROAD) return null;
  if (c < ROAD) return r < ROAD ? 'street' : 'garden';
  return r < ROAD ? 'square' : 'beach';
}

export function terrainAt(c: number, r: number): Terrain {
  const d = districtOf(c, r);
  if (!d) return 'road';
  if (d === 'beach' && (c >= GRID - 2 || r >= GRID - 2)) return 'water';
  return d;
}

/** Tile at the middle of each district, for labels, locks and auto-placement. */
export const DISTRICT_CENTER: Readonly<Record<District, { c: number; r: number }>> = {
  street: { c: 2.5, r: 2.5 },
  square: { c: 9.5, r: 2.5 },
  garden: { c: 2.5, r: 9.5 },
  beach: { c: 9, r: 9 },
};

export function openDistricts(owned: ReadonlySet<string>): Set<District> {
  const open = new Set<District>();
  for (const ch of CHAPTERS) {
    if (ch.id !== 'home' && isChapterOpen(ch, owned)) open.add(ch.id);
  }
  return open;
}

export function footprint(item: WorldItem, c: number, r: number): [number, number][] {
  const tiles: [number, number][] = [];
  for (let dc = 0; dc < item.size; dc++) for (let dr = 0; dr < item.size; dr++) tiles.push([c + dc, r + dr]);
  return tiles;
}

export function occupancy(layout: Layout, exceptId?: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const p of layout) {
    if (p.id === exceptId) continue;
    const item = itemById(p.itemId);
    if (!item) continue;
    for (const [c, r] of footprint(item, p.c, p.r)) map.set(`${c},${r}`, p.id);
  }
  return map;
}

/** Every tile in bounds, free, in an open district, and on the right ground (water for boats). */
export function canPlace(layout: Layout, itemId: string, c: number, r: number, open: ReadonlySet<District>, exceptId?: string): boolean {
  const item = itemById(itemId);
  if (!item) return false;
  const taken = occupancy(layout, exceptId);
  return footprint(item, c, r).every(([tc, tr]) => {
    if (!inBounds(tc, tr) || taken.has(`${tc},${tr}`)) return false;
    const d = districtOf(tc, tr);
    if (!d || !open.has(d)) return false;
    return item.onWater ? terrainAt(tc, tr) === 'water' : terrainAt(tc, tr) !== 'water';
  });
}

/** The free spot nearest to the item's own district center (or the first open district). */
export function autoPlace(layout: Layout, itemId: string, open: ReadonlySet<District>): { c: number; r: number } | null {
  const item = itemById(itemId);
  if (!item) return null;
  const home: District = item.chapter !== 'home' && open.has(item.chapter) ? item.chapter : ([...open][0] ?? 'street');
  const target = item.onWater ? { c: GRID - 1.5, r: 9 } : DISTRICT_CENTER[home];
  const spots: { c: number; r: number; d: number }[] = [];
  for (let c = 0; c < GRID; c++) for (let r = 0; r < GRID; r++) spots.push({ c, r, d: (c - target.c) ** 2 + (r - target.r) ** 2 });
  spots.sort((a, b) => a.d - b.d);
  const spot = spots.find((s) => canPlace(layout, itemId, s.c, s.r, open));
  return spot ? { c: spot.c, r: spot.r } : null;
}

/** Purchases not yet placed on the map, oldest first. */
export function inventory(purchaseIds: readonly { id: string; itemId: string }[], layout: Layout) {
  const placed = new Set(layout.map((p) => p.id));
  return purchaseIds.filter((p) => !placed.has(p.id));
}

/** Painter's order: back tiles first, so nearer buildings overlap farther ones. */
export function depthSorted(layout: Layout): Placement[] {
  const depth = (p: Placement) => {
    const size = itemById(p.itemId)?.size ?? 1;
    return p.c + p.r + (size - 1) * 2;
  };
  return [...layout].sort((a, b) => depth(a) - depth(b) || a.c - b.c);
}
