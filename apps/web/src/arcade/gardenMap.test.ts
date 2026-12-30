import { describe, expect, it } from 'vitest';
import { ALL_KRAZYKS } from '../app/wallet';
import { gardenSolid, homes, PLACES, ROWS } from './gardenMap';
import { COLS, free, path } from './walk';

const m = gardenSolid();
describe('the garden', () => {
  it('every free tile can be reached from the way in, so nobody is ever shut off', () => {
    const from = PLACES[1]!.stand, cut: string[] = [];
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (free(m, x, y) && !(x === from[0] && y === from[1]) && !path(m, from, [x, y]).length) cut.push(`${x},${y}`);
    expect(cut).toEqual([]);
    for (const p of PLACES) expect(free(m, ...p.stand), p.id).toBe(true);
  });
  it('has a place of its own for every Krazyk there is', () => {
    const all = homes(m, Array.from({ length: ALL_KRAZYKS }, (_, i) => `k${i}`));
    expect(new Set([...all.values()].map(String)).size).toBe(ALL_KRAZYKS);
    for (const at of all.values()) expect(free(m, ...at)).toBe(true);
  });
});
