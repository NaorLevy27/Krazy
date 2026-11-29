import { CHAPTERS, isChapterEarned, isChapterOpen, itemById, kindOf, type ChapterId, type WorldItem } from './world';

/*
 * The city grows without end. It is made of 6×6 districts with a road between neighbours,
 * laid out in a spiral around the first four story districts. The first four open by building
 * (street, square, garden, beach); every district after that is land bought with stars, at a
 * price that rises gently, with a rotating set of themes.
 */

export const CHUNK = 6;
const STRIDE = CHUNK + 1;

export type Theme = 'street' | 'square' | 'garden' | 'beach' | 'meadow' | 'forest' | 'lake' | 'market';
export type Terrain = Theme | 'road' | 'water';

export interface District {
  readonly index: number;
  /** Chunk coordinates. */
  readonly cx: number;
  readonly cy: number;
  readonly theme: Theme;
  /** The first four belong to a story chapter and open by building. */
  readonly chapter?: Exclude<ChapterId, 'home'>;
}

export interface Placement {
  /** Unique per placed instance. */
  readonly id: string;
  readonly itemId: string;
  readonly c: number;
  readonly r: number;
  readonly flip: boolean;
}

export type Layout = readonly Placement[];

const STORY: readonly { cx: number; cy: number; chapter: Exclude<ChapterId, 'home'> }[] = [
  { cx: 0, cy: 0, chapter: 'street' },
  { cx: 1, cy: 0, chapter: 'square' },
  { cx: 0, cy: 1, chapter: 'garden' },
  { cx: 1, cy: 1, chapter: 'beach' },
];

const LAND_THEMES: readonly Theme[] = ['meadow', 'forest', 'lake', 'market', 'garden', 'square', 'beach', 'street'];

/** Square rings around the central 2×2 block, nearest first, so the city grows evenly. */
const ORDER: readonly { cx: number; cy: number }[] = (() => {
  const out: { cx: number; cy: number }[] = STORY.map(({ cx, cy }) => ({ cx, cy }));
  const seen = new Set(out.map((p) => `${p.cx},${p.cy}`));
  for (let ring = 1; out.length < 400; ring++) {
    const cells: { cx: number; cy: number; d: number; a: number }[] = [];
    for (let cx = -ring; cx <= ring + 1; cx++)
      for (let cy = -ring; cy <= ring + 1; cy++) {
        if (seen.has(`${cx},${cy}`)) continue;
        const dx = cx - 0.5, dy = cy - 0.5;
        cells.push({ cx, cy, d: Math.max(Math.abs(dx), Math.abs(dy)), a: Math.atan2(dy, dx) });
      }
    cells.sort((p, q) => p.d - q.d || p.a - q.a);
    for (const p of cells) {
      if (p.d > ring + 0.5) continue;
      seen.add(`${p.cx},${p.cy}`);
      out.push({ cx: p.cx, cy: p.cy });
    }
  }
  return out;
})();

const INDEX = new Map(ORDER.map((p, i) => [`${p.cx},${p.cy}`, i]));

export function district(index: number): District {
  const pos = ORDER[index]!;
  const story = STORY[index];
  return story
    ? { index, ...pos, theme: story.chapter, chapter: story.chapter }
    : { index, ...pos, theme: LAND_THEMES[(index - STORY.length) % LAND_THEMES.length]! };
}

export const STORY_COUNT = STORY.length;

/** District index of a tile, or null for roads. */
export function districtAt(c: number, r: number): number | null {
  const cx = Math.floor(c / STRIDE), cy = Math.floor(r / STRIDE);
  const lc = c - cx * STRIDE, lr = r - cy * STRIDE;
  if (lc === CHUNK || lr === CHUNK) return null;
  return INDEX.get(`${cx},${cy}`) ?? null;
}

/** The district that owns a road tile: roads sit on the right and bottom of a district. */
export function districtOfRoad(c: number, r: number): number | null {
  const cx = Math.floor(c / STRIDE), cy = Math.floor(r / STRIDE);
  return INDEX.get(`${cx},${cy}`) ?? null;
}

const isBeach = (k: number | null) => k !== null && district(k).theme === 'beach';

/** Water of a beach district, its own road strip included: the sea runs out to the edge there. */
function beachWater(c: number, r: number): boolean {
  const k = districtAt(c, r);
  if (k === null) return isBeach(districtOfRoad(c, r));
  const d = district(k);
  if (d.theme !== 'beach') return false;
  const lc = c - d.cx * STRIDE, lr = r - d.cy * STRIDE;
  return lc >= CHUNK - 2 || lr >= CHUNK - 2;
}

export function terrainAt(c: number, r: number): Terrain {
  const k = districtAt(c, r);
  if (k === null) {
    // No road along the sea: a road square beside the beach's water is water too, so roads end at the shore.
    if (beachWater(c, r) || beachWater(c + 1, r) || beachWater(c - 1, r) || beachWater(c, r + 1) || beachWater(c, r - 1)) return 'water';
    return 'road';
  }
  const d = district(k);
  const lc = c - d.cx * STRIDE, lr = r - d.cy * STRIDE;
  if (d.theme === 'beach' && (lc >= CHUNK - 2 || lr >= CHUNK - 2)) return 'water';
  if (d.theme === 'lake' && lc >= 2 && lc <= 3 && lr >= 2 && lr <= 3) return 'water';
  return d.theme;
}

/** All tiles of a district, including its road strip on the right and bottom. */
export function districtTiles(index: number): { c: number; r: number }[] {
  const d = district(index);
  const out: { c: number; r: number }[] = [];
  for (let lc = 0; lc < STRIDE; lc++) for (let lr = 0; lr < STRIDE; lr++) out.push({ c: d.cx * STRIDE + lc, r: d.cy * STRIDE + lr });
  return out;
}

export function districtCenter(index: number): { c: number; r: number } {
  const d = district(index);
  return { c: d.cx * STRIDE + (CHUNK - 1) / 2, r: d.cy * STRIDE + (CHUNK - 1) / 2 };
}

/* ---------------- land ---------------- */

export const LAND_PREFIX = 'land:';
export const landId = (index: number) => `${LAND_PREFIX}${index}`;

/** 40, 50, 62, 78, 98… stars: each new district a little dearer. */
/** Each new district costs a little more than the last, gently, so the city can keep growing. */
export const landPrice = (index: number) => (index < STORY.length ? STORY_PRICES[index]! : 40 + 12 * (index - STORY.length));
/** The story districts after the first: the square, the garden and the beach. */
const STORY_PRICES = [0, 20, 30, 40];

export function openDistricts(owned: ReadonlySet<string>): Set<number> {
  const open = new Set<number>();
  STORY.forEach((s, i) => {
    const chapter = CHAPTERS.find((c) => c.id === s.chapter)!;
    if (isChapterOpen(chapter, owned)) open.add(i);
  });
  for (let k = STORY.length; owned.has(landId(k)); k++) open.add(k);
  return open;
}

/**
 * The next district she can buy, or null. A story district is for sale once its chapter is
 * earned by building; plain land comes after all four story districts are open.
 */
export function nextLand(open: ReadonlySet<number>, owned?: ReadonlySet<string>): number | null {
  for (let i = 0; i < STORY.length; i++) {
    if (open.has(i)) continue;
    const chapter = CHAPTERS.find((c) => c.id === STORY[i]!.chapter)!;
    return owned && isChapterEarned(chapter, owned) ? i : null;
  }
  let k = STORY.length;
  while (open.has(k)) k++;
  return k;
}

/** How built-up every open district must be before the next one can open. */
export const DISTRICT_FILL = { story: 4, land: 6 } as const;

export interface DistrictNeed {
  readonly index: number;
  readonly have: number;
  readonly need: number;
}

/**
 * Whether the city is built-up enough to open district `index`: every district already open
 * must hold a few things on the map (paths don't count; a building counts once). Returns the
 * districts still short, empty when ready.
 */
export function districtsShort(index: number, open: ReadonlySet<number>, layout: Layout): DistrictNeed[] {
  const need = index < STORY.length ? DISTRICT_FILL.story : DISTRICT_FILL.land;
  const count = new Map<number, number>();
  for (const p of layout) {
    if (p.itemId === 'path' || !itemById(p.itemId)) continue;
    const d = districtAt(p.c, p.r);
    if (d !== null) count.set(d, (count.get(d) ?? 0) + 1);
  }
  return [...open]
    .sort((a, b) => a - b)
    .map((d) => ({ index: d, have: count.get(d) ?? 0, need }))
    .filter((d) => d.have < d.need);
}

/** Districts drawn on the map: every open one, plus the next one waiting behind fog. */
export function visibleDistricts(open: ReadonlySet<number>): number[] {
  const out = [...open].sort((a, b) => a - b);
  const story = [...Array(STORY.length).keys()].find((i) => !open.has(i));
  const next = story ?? nextLand(open);
  if (next !== null && next !== undefined && !open.has(next)) out.push(next);
  return out;
}

/* ---------------- placement ---------------- */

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

/** Every tile free, in an open district, and on the right ground (water for boats). */
export function canPlace(layout: Layout, itemId: string, c: number, r: number, open: ReadonlySet<number>, exceptId?: string): boolean {
  const item = itemById(itemId);
  if (!item) return false;
  const taken = occupancy(layout, exceptId);
  return footprint(item, c, r).every(([tc, tr]) => {
    if (taken.has(`${tc},${tr}`)) return false;
    // Open sea where a road would be belongs to its beach, so boats can sail there too.
    const k = districtAt(tc, tr) ?? (terrainAt(tc, tr) === 'water' ? districtOfRoad(tc, tr) : null);
    if (k === null || !open.has(k)) return false;
    return item.onWater ? terrainAt(tc, tr) === 'water' : terrainAt(tc, tr) !== 'water';
  });
}

/** The free spot nearest the item's home district (or the newest open district). */
export function autoPlace(layout: Layout, itemId: string, open: ReadonlySet<number>): { c: number; r: number } | null {
  const item = itemById(itemId);
  if (!item || open.size === 0) return null;
  const home = STORY.findIndex((s) => s.chapter === item.chapter);
  const preferred = home >= 0 && open.has(home) ? home : Math.max(...open);
  const order = [preferred, ...[...open].filter((k) => k !== preferred)];
  for (const k of order) {
    const center = districtCenter(k);
    const spots = districtTiles(k).sort((a, b) => (a.c - center.c) ** 2 + (a.r - center.r) ** 2 - ((b.c - center.c) ** 2 + (b.r - center.r) ** 2));
    const spot = spots.find((s) => canPlace(layout, itemId, s.c, s.r, open));
    if (spot) return spot;
  }
  return null;
}

/**
 * Lays things out by area, the way a town grows: each thing goes to its own district (garden
 * things to the garden, beach things to the beach; the rest spread over the plain land),
 * buildings along the streets with a gap between them, trees and flower beds in the middle,
 * benches and lamps beside the buildings, paths last. Starts from `layout` and returns it with
 * everything that found a spot added; what didn't fit stays out.
 */
export function autoBuild(layout: Layout, things: readonly { id: string; itemId: string }[], open: ReadonlySet<number>): Placement[] {
  const out: Placement[] = [...layout];
  const rank = (itemId: string) => {
    const item = itemById(itemId);
    if (!item) return 9;
    const k = kindOf(item);
    return k === 'building' ? (item.size > 1 ? 0 : 1) : k === 'water' ? 2 : k === 'nature' ? 3 : k === 'decor' ? 4 : 5;
  };
  const queue = [...things].filter((t) => itemById(t.itemId)).sort((a, b) => rank(a.itemId) - rank(b.itemId));
  const perDistrict = () => {
    const m = new Map<number, number>();
    for (const p of out) {
      const d = districtAt(p.c, p.r);
      if (d !== null) m.set(d, (m.get(d) ?? 0) + 1);
    }
    return m;
  };
  const kindAt = (c: number, r: number) => {
    const hit = out.find((p) => {
      const it = itemById(p.itemId);
      return it && footprint(it, p.c, p.r).some(([x, y]) => x === c && y === r);
    });
    return hit ? kindOf(itemById(hit.itemId)!) : null;
  };
  for (const t of queue) {
    const item = itemById(t.itemId)!;
    const kind = kindOf(item);
    const home = STORY.findIndex((s) => s.chapter === item.chapter);
    const counts = perDistrict();
    const plain = [...open].filter((k) => k >= STORY.length).sort((a, b) => (counts.get(a) ?? 0) - (counts.get(b) ?? 0));
    const order = [...new Set([...(home >= 0 && open.has(home) && home > 0 ? [home] : []), ...(item.chapter === 'street' || home < 0 ? [0] : []), ...plain, ...[...open].sort((a, b) => (counts.get(a) ?? 0) - (counts.get(b) ?? 0))])];
    let placed: { c: number; r: number } | null = null;
    for (const k of order) {
      const d = district(k);
      const ox = d.cx * STRIDE, oy = d.cy * STRIDE;
      const score = (c: number, r: number) => {
        const lc = c - ox, lr = r - oy;
        const edge = Math.min(lc, lr, CHUNK - 1 - lc, CHUNK - 1 - lr - (item.size - 1), CHUNK - 1 - lc - (item.size - 1));
        const around = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => kindAt(c + dx!, r + dy!));
        const nextToBuilding = around.includes('building');
        if (kind === 'building') return edge * 10 + (nextToBuilding ? 6 : 0) + (lc + lr) * 0.1;
        if (kind === 'nature') return Math.abs(edge - 1.5) * 6 + (nextToBuilding ? 2 : 0) + ((lc + lr) % 2) * 0.5;
        if (kind === 'decor') return (nextToBuilding ? 0 : 8) + Math.abs(edge - 1) * 2 + (lc * 7 + lr) * 0.01;
        if (kind === 'ground') return (around.filter(Boolean).length ? 0 : 3) + edge;
        return 0;
      };
      const spots = districtTiles(k)
        .filter((s) => canPlace(out, t.itemId, s.c, s.r, open))
        .sort((a, b) => score(a.c, a.r) - score(b.c, b.r));
      if (spots[0]) {
        placed = spots[0];
        break;
      }
    }
    if (placed) out.push({ id: t.id, itemId: t.itemId, c: placed.c, r: placed.r, flip: false });
  }
  return out;
}

/** Purchases not yet placed on the map, oldest first. Land is never placed. */
export function inventory<T extends { id: string; itemId: string }>(purchases: readonly T[], layout: Layout): T[] {
  const placed = new Set(layout.map((p) => p.id));
  // Only things that stand in the city: not land, not wheel spins.
  return purchases.filter((p) => !placed.has(p.id) && itemById(p.itemId) !== undefined);
}

/** Painter's order: back tiles first, so nearer buildings overlap farther ones. */
export function depthSorted(layout: Layout): Placement[] {
  const depth = (p: Placement) => {
    const size = itemById(p.itemId)?.size ?? 1;
    return p.c + p.r + (size - 1) * 2;
  };
  return [...layout].sort((a, b) => depth(a) - depth(b) || a.c - b.c);
}
