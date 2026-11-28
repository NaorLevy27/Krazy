import { describe, expect, it } from 'vitest';
import { autoPlace, canPlace, depthSorted, districtOf, GRID, inventory, openDistricts, terrainAt, type Layout } from './city';

const all = new Set(['street', 'square', 'garden', 'beach'] as const);

describe('city grid', () => {
  it('splits into four districts by a cross of roads', () => {
    expect(districtOf(0, 0)).toBe('street');
    expect(districtOf(10, 1)).toBe('square');
    expect(districtOf(1, 10)).toBe('garden');
    expect(districtOf(10, 10)).toBe('beach');
    expect(districtOf(6, 3)).toBeNull();
    expect(terrainAt(GRID - 1, 9)).toBe('water');
  });

  it('places only on free land in open districts', () => {
    const layout: Layout = [{ id: 'a', itemId: 'pink-house', c: 2, r: 2, flip: false }];
    const streetOnly = new Set(['street'] as const);
    expect(canPlace(layout, 'cafe', 2, 2, streetOnly)).toBe(false); // taken
    expect(canPlace(layout, 'cafe', 3, 2, streetOnly)).toBe(true);
    expect(canPlace(layout, 'cafe', 9, 2, streetOnly)).toBe(false); // square locked
    expect(canPlace(layout, 'cafe', 6, 2, all)).toBe(false); // road
    expect(canPlace(layout, 'pink-house', 2, 2, streetOnly, 'a')).toBe(true); // moving onto itself
  });

  it('keeps boats on water and houses off it', () => {
    expect(canPlace([], 'boat', GRID - 1, 9, all)).toBe(true);
    expect(canPlace([], 'boat', 9, 9, all)).toBe(false);
    expect(canPlace([], 'beach-house', GRID - 1, 9, all)).toBe(false);
  });

  it('fits a 2×2 footprint only where all four tiles are free', () => {
    const layout: Layout = [{ id: 't', itemId: 'tree', c: 4, r: 4, flip: false }];
    expect(canPlace(layout, 'hill-house', 3, 3, all)).toBe(false);
    expect(canPlace(layout, 'hill-house', 1, 1, all)).toBe(true);
    expect(canPlace([], 'hill-house', 5, 1, all)).toBe(false); // would spill onto the road
  });

  it('auto-places near the item district and finds water for boats', () => {
    const spot = autoPlace([], 'bakery', all)!;
    expect(districtOf(spot.c, spot.r)).toBe('square');
    const boat = autoPlace([], 'boat', all)!;
    expect(terrainAt(boat.c, boat.r)).toBe('water');
  });

  it('tracks unplaced purchases and sorts back to front', () => {
    const layout: Layout = [
      { id: 'p2', itemId: 'cafe', c: 4, r: 4, flip: false },
      { id: 'p1', itemId: 'tree', c: 0, r: 1, flip: false },
    ];
    expect(inventory([{ id: 'p1', itemId: 'tree' }, { id: 'p3', itemId: 'lamp' }], layout)).toEqual([{ id: 'p3', itemId: 'lamp' }]);
    expect(depthSorted(layout).map((p) => p.id)).toEqual(['p1', 'p2']);
  });

  it('opens districts as the street fills up', () => {
    expect([...openDistricts(new Set())]).toEqual(['street']);
    expect(openDistricts(new Set(['pink-house', 'tree', 'lamp'])).has('square')).toBe(true);
  });
});
