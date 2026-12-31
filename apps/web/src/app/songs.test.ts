import { describe, expect, it } from 'vitest';
import { furthest, isOpen, keyOf, SONGS, stepOf } from './songs';

describe('the tunes', () => {
  it('are eight full bars each, inside what a phone can play, and no two alike', () => {
    for (const s of SONGS) {
      expect(s.tune, s.id).toHaveLength(64);
      expect(s.chords, s.id).toHaveLength(8);
      for (const c of s.tune) {
        const at = stepOf(c);
        if (at === null) continue;
        expect(at, s.id).toBeGreaterThanOrEqual(0);
        expect(keyOf(s, at), s.id).toBeLessThan(96);
      }
    }
    for (const of of [SONGS.map((s) => s.id), SONGS.map((s) => s.name), SONGS.map((s) => s.tune)]) expect(new Set(of).size).toBe(SONGS.length);
  });
  it('open with the journey, the pass and the dolls, and some are open to all', () => {
    const open = (story: number, trail: number, dolls: number) => SONGS.filter((s) => isOpen(s, { story, trail, dolls })).map((s) => s.id);
    expect(open(0, 0, 0)).toHaveLength(4);
    expect(open(1, 0, 0)).toContain('corridor');
    expect(open(0, 10, 5)).toEqual(expect.arrayContaining(['stars', 'medal']));
    expect(open(6, 30, 99)).toHaveLength(SONGS.filter((s) => s.from?.kind !== 'counter').length);
    expect(isOpen(SONGS.find((s) => s.from?.kind === 'counter')!, { story: 0, trail: 0, dolls: 0, songs: new Set(SONGS.map((s) => s.id)) })).toBe(true);
    for (const kind of ['story', 'trail', 'dolls']) expect(SONGS.some((s) => s.from?.kind === kind)).toBe(true);
  });
  it('reads the furthest station of any month, and nothing else', () => {
    expect(furthest(['tour:2026-12:9', 'tour:2027-01:21', 'tour:2027-01:bank:30', 'tourbox:40', 'heat:3'])).toBe(21);
    expect(furthest([])).toBe(0);
  });
});
