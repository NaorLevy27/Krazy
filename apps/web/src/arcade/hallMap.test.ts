import { describe, expect, it } from 'vitest';
import { COLS, free, inWing, nearest, path, PEDESTALS, ROWS, solidMap, SPOTS } from './hallMap';

const shut = solidMap({ neon: false, gold: false }), open = solidMap({ neon: true, gold: true });

describe('the hall', () => {
  it('every machine can be reached from every other, and stood at', () => {
    for (const a of SPOTS)
      for (const b of SPOTS) {
        expect(free(shut, ...a.stand), a.id).toBe(true);
        if (a !== b) expect(path(shut, a.stand, b.stand).at(-1), `${a.id} to ${b.id}`).toEqual([...b.stand]);
      }
  });
  it('a wing is closed until its level, and open after', () => {
    for (const w of ['neon', 'gold'] as const) {
      const [x, y] = PEDESTALS[w][0]!;
      const inside = nearest(open, x, y + 2)!;
      expect(inWing(...inside)).toBe(w);
      expect(path(shut, [12, 12], inside)).toEqual([]);
      expect(path(open, [12, 12], inside).length).toBeGreaterThan(5);
    }
  });
  it('never walks through anything, nor cuts a corner', () => {
    for (let n = 0; n < 400; n++) {
      const pick = (): readonly [number, number] => nearest(open, 1 + Math.floor(Math.random() * (COLS - 2)), 4 + Math.floor(Math.random() * (ROWS - 6)))!;
      const from = pick(), to = pick();
      let at = from;
      for (const p of path(open, from, to)) {
        const [dx, dy] = [p[0] - at[0], p[1] - at[1]];
        expect(Math.max(Math.abs(dx), Math.abs(dy))).toBe(1);
        expect(free(open, ...p) && free(open, at[0] + dx, at[1]) && free(open, at[0], at[1] + dy)).toBe(true);
        at = p;
      }
      expect(at).toEqual(from[0] === to[0] && from[1] === to[1] ? from : to);
    }
  });
});
