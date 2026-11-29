import { describe, expect, it } from 'vitest';
import {
  autoPlace,
  districtsShort,
  autoBuild,
  DISTRICT_FILL,
  canPlace,
  depthSorted,
  district,
  districtAt,
  inventory,
  landId,
  landPrice,
  nextLand,
  openDistricts,
  terrainAt,
  visibleDistricts,
  type Layout,
} from './city';

const story = new Set([0, 1, 2, 3]);

describe('endless city', () => {
  it('keeps the four story districts where they always were', () => {
    expect(district(0)).toMatchObject({ cx: 0, cy: 0, theme: 'street' });
    expect(district(1)).toMatchObject({ cx: 1, cy: 0, theme: 'square' });
    expect(district(2)).toMatchObject({ cx: 0, cy: 1, theme: 'garden' });
    expect(district(3)).toMatchObject({ cx: 1, cy: 1, theme: 'beach' });
    expect(districtAt(2, 2)).toBe(0);
    expect(districtAt(6, 2)).toBeNull(); // road
    expect(districtAt(9, 2)).toBe(1);
  });

  it('grows in rings around the centre, with every district at a new spot', () => {
    const spots = new Set<string>();
    for (let k = 0; k < 40; k++) {
      const d = district(k);
      spots.add(`${d.cx},${d.cy}`);
      if (k >= 4) expect(Math.max(Math.abs(d.cx - 0.5), Math.abs(d.cy - 0.5))).toBeLessThanOrEqual(Math.ceil(Math.sqrt(k)) + 1);
    }
    expect(spots.size).toBe(40);
  });

  it('sells land only after the story districts are open, at rising prices', () => {
    expect(nextLand(new Set([0, 1]))).toBeNull();
    // A story district goes on sale once its chapter is earned.
    expect(nextLand(new Set([0]), new Set(['pink-house', 'tree', 'lamp']))).toBe(1);
    expect(nextLand(new Set([0]), new Set(['pink-house', 'tree']))).toBeNull();
    expect(landPrice(1)).toBe(20);
    expect(nextLand(story)).toBe(4);
    expect(landPrice(5)).toBeGreaterThan(landPrice(4));
    const owned = new Set(['pink-house', 'tree', 'lamp', 'bakery', 'fountain', 'library', 'greenhouse', 'pond', 'swing', landId(3), landId(4), landId(5)]);
    expect([...openDistricts(owned)].sort()).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it('shows open districts plus one waiting behind fog', () => {
    expect(visibleDistricts(new Set([0]))).toEqual([0, 1]);
    expect(visibleDistricts(new Set([0, 1, 2, 3, 4]))).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it('places only on free land in open districts, boats on water', () => {
    const layout: Layout = [{ id: 'a', itemId: 'pink-house', c: 2, r: 2, flip: false }];
    expect(canPlace(layout, 'cafe', 2, 2, new Set([0]))).toBe(false);
    expect(canPlace(layout, 'cafe', 3, 2, new Set([0]))).toBe(true);
    expect(canPlace(layout, 'cafe', 9, 2, new Set([0]))).toBe(false);
    expect(canPlace(layout, 'pink-house', 2, 2, new Set([0]), 'a')).toBe(true);
    const water = { c: 12, r: 12 };
    expect(terrainAt(water.c, water.r)).toBe('water');
    expect(canPlace([], 'boat', water.c, water.r, story)).toBe(true);
    expect(canPlace([], 'beach-house', water.c, water.r, story)).toBe(false);
  });

  it('fits a 2×2 footprint only on four free land tiles', () => {
    expect(canPlace([], 'hill-house', 4, 4, story)).toBe(true);
    expect(canPlace([], 'hill-house', 5, 4, story)).toBe(false); // spills onto the road
  });

  it('auto-places in the item district, or the newest open one', () => {
    const spot = autoPlace([], 'bakery', story)!;
    expect(districtAt(spot.c, spot.r)).toBe(1);
    const boat = autoPlace([], 'boat', story)!;
    expect(terrainAt(boat.c, boat.r)).toBe('water');
  });

  it('keeps land out of the storage list and sorts back to front', () => {
    const layout: Layout = [
      { id: 'p2', itemId: 'cafe', c: 4, r: 4, flip: false },
      { id: 'p1', itemId: 'tree', c: 0, r: 1, flip: false },
    ];
    expect(inventory([{ id: 'p1', itemId: 'tree' }, { id: 'p3', itemId: 'lamp' }, { id: 'l', itemId: landId(4) }], layout)).toEqual([{ id: 'p3', itemId: 'lamp' }]);
    expect(depthSorted(layout).map((p) => p.id)).toEqual(['p1', 'p2']);
  });
});

describe('districtsShort', () => {
  it('asks for a few things in every open district before the next opens', () => {
    const open = new Set([0]);
    const empty = districtsShort(1, open, []);
    expect(empty).toEqual([{ index: 0, have: 0, need: DISTRICT_FILL.story }]);
    const layout = [0, 1, 2, 3].map((i) => ({ id: `t${i}`, itemId: 'tree', c: i, r: 0, flip: false }));
    expect(districtsShort(1, open, layout)).toEqual([]);
    // Paths don't count.
    const paths = [0, 1, 2, 3].map((i) => ({ id: `p${i}`, itemId: 'path', c: i, r: 1, flip: false }));
    expect(districtsShort(1, open, paths)).toHaveLength(1);
  });
});

describe('autoBuild', () => {
  it('places everything that fits, each in a free valid tile, never on top of another', () => {
    const things = ['pink-house', 'cafe', 'tree', 'tree', 'bench', 'lamp', 'flower-bed', 'path'].map((itemId, i) => ({ id: `${itemId}:${i}`, itemId }));
    const open = new Set([0]);
    const out = autoBuild([], things, open);
    expect(out).toHaveLength(things.length);
    const occ = new Set<string>();
    for (const p of out) {
      const key = `${p.c},${p.r}`;
      expect(occ.has(key)).toBe(false);
      occ.add(key);
      expect(canPlace(out.filter((x) => x !== p), p.itemId, p.c, p.r, open)).toBe(true);
    }
  });
});
