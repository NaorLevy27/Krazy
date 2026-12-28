import { describe, expect, it } from 'vitest';
import {
  autoPlace,
  autoBuild,
  canPlace,
  depthSorted,
  district,
  districtAt,
  inventory,
  landId,
  nextLand,
  workSpot,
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

  it('opens the story districts in order, then land without end', () => {
    expect(nextLand(new Set([0, 1]))).toBe(2);
    expect(nextLand(new Set([0]))).toBe(1);
    expect(nextLand(story)).toBe(4);
    const owned = new Set(['pink-house', 'tree', 'lamp', 'bakery', 'fountain', 'library', 'greenhouse', 'pond', 'swing', landId(1), landId(2), landId(3), landId(4), landId(5)]);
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

describe('workSpot', () => {
  it('leaves a tile between working buildings while there is room, and still finds a place after', () => {
    let layout: Layout = [{ id: 'hall', itemId: 'hall', c: 0, r: 0, flip: false }];
    const open = new Set([0]);
    for (const id of ['mill', 'quarry', 'warehouse']) {
      const s = workSpot(layout, id, open)!;
      for (const p of layout) expect(Math.max(Math.abs(p.c - s.c), Math.abs(p.r - s.r))).toBeGreaterThan(1);
      layout = [...layout, { id, itemId: id, ...s, flip: false }];
    }
    const full: Layout = Array.from({ length: 35 }, (_, i) => ({ id: `t${i}`, itemId: 'tree', c: i % 6, r: Math.floor(i / 6), flip: false }));
    expect(workSpot(full, 'mill', open)).toEqual({ c: 5, r: 5 });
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
