import { clear, offWalls } from './roomMap';
import { DECOR } from '@krazy/economy';
import { describe, expect, it } from 'vitest';
import { registry } from '../app/games';
import { arrange, doorOf, fits, frontOf, roomSolid, sizeOf } from './roomMap';
import { ROWS, solidMap } from './hallMap';
import { free, path } from './walk';

const all = registry.list().map((g) => `m:${g.meta.id}`), decor = DECOR.map((d) => `d:${d.id}`);
describe('a player\'s own arcade', () => {
  it('has room for every machine and all the furniture at any size, and each machine can be reached', () => {
    for (const n of [0, 1, 4, 5, 10, 11, 18, 19, all.length]) {
      const ids = [...all.slice(0, n), ...decor], s = sizeOf(n), at = arrange(s, ids, {}), solid = roomSolid(s, at);
      expect(Object.keys(at).length, `${n} machines`).toBe(ids.length);
      for (const id of all.slice(0, n)) {
        const front = frontOf(at[id]!);
        expect(free(solid, ...front)).toBe(true);
        expect(path(solid, doorOf(s), front).length, id).toBeGreaterThan(0);
      }
    }
  });
  it('is reached from the hall above, all the way to each machine', () => {
    const s = sizeOf(9), ids = all.slice(0, 9), at = arrange(s, ids, {}), hall = solidMap({ neon: false, gold: false }), own = roomSolid(s, at), whole = new Uint8Array(hall.length + own.length);
    whole.set(hall), whole.set(own, hall.length);
    for (const id of ids) expect(path(whole, [12, 10], [frontOf(at[id]!)[0], frontOf(at[id]!)[1] + ROWS]).length, id).toBeGreaterThan(20);
  });
  it('keeps what the player moved, and refuses a place that shuts a machine off', () => {
    const s = sizeOf(3), ids = [...all.slice(0, 3), 'd:sofa'], at = arrange(s, ids, { [all[0]!]: [15, 9] });
    expect(at[all[0]!]).toEqual([15, 9]);
    expect(fits(s, at, 'd:sofa', frontOf(at[all[1]!]!))).toBe(false);
    expect(fits(s, at, 'd:sofa', [0, 0])).toBe(false);
    expect(fits(s, arrange(s, all.slice(0, 3), {}), 'd:rug', [9, 8])).toBe(true);
  });
  it('a new piece starts in the open, off the walls, in a room of any size', () => {
    for (const n of [0, 3, 9, 14]) {
      const s = sizeOf(n), machines = all.slice(0, n);
      for (const d of decor) {
        const at = arrange(s, [...machines, d], {});
        expect(offWalls(s, d, at[d]!), `${d} with ${n}`).toBe(true);
        if (n <= 3) expect(clear(at, d, at[d]!), d).toBe(true);
      }
    }
  });
});
