import { localDay } from '@krazy/game-sdk';
import { describe, expect, it } from 'vitest';
import { gradeArt, gradeOf, runs } from '../arcade/CampGames';
import { nooks } from '../arcade/campScene';
import { ART, foundFrom, goodArt } from './camp';
import { readCard } from './room';

const day = (n: number) => localDay(new Date(Date.now() - n * 86_400_000));
describe('a snack left at a friend’s camp', () => {
  it('is found once, and only while it is fresh', () => {
    const none = new Set<string>();
    expect(foundFrom({ left: { me: day(0) } }, 'dana', 'me', none)).toBe(`campgift:dana:${day(0)}`);
    expect(foundFrom({ left: { me: day(0) } }, 'dana', 'me', new Set([`campgift:dana:${day(0)}`]))).toBeNull();
    expect(foundFrom({ left: { me: day(9) } }, 'dana', 'me', none)).toBeNull();
    expect(foundFrom({ left: { other: day(0) } }, 'dana', 'me', none)).toBeNull();
    expect(foundFrom(null, 'dana', 'me', none)).toBeNull();
  });
  it('comes on the friend’s card, which may hold anything', () => {
    const card = readCard({ v: 1, name: 'x', avatar: {}, look: {}, decor: [], machines: [], dolls: [], camp: [{ key: 's1:5', form: 9, shine: true }, { key: 'zz:1' }, null], left: { me: day(0), bad: '<b>' } })!;
    expect(card.camp).toEqual([{ key: 's1:5', form: 4, shine: true }]);
    expect(card.left).toEqual({ me: day(0) });
    // A card from before there was a camp.
    expect(readCard({ v: 1, machines: [], dolls: [] })).toMatchObject({ camp: [], left: {} });
  });
});
describe('games at the camp', () => {
  it('every way they go has its ribbon', () => {
    expect([0, 0.44, 0.45, 0.74, 0.75, 1].map(gradeOf)).toEqual([0, 0, 1, 1, 2, 2]);
    const blank = 'a'.repeat(ART * ART);
    expect(goodArt(blank)).toBe(true);
    expect(goodArt(blank.slice(1) + 'z')).toBe(false);
    expect(gradeArt(blank)).toBe(0);
    expect(gradeArt('bcde'.repeat(16) + blank.slice(64))).toBe(2);
  });
  it('running all the time is slower than breathing in between', () => {
    const race = (hold: (e: number, on: boolean) => boolean) => {
      let d = 0, e = 1, tired = 0, t = 0, on = true;
      for (; d < 150 && t < 60; t += 0.05) {
        on = hold(e, on);
        d += runs(e, on, tired) * 0.05;
        tired = Math.max(0, tired - 0.05);
        e = Math.max(0, Math.min(1, e + (on && !tired ? -0.33 : 0.46) * 0.05));
        if (e === 0 && !tired) tired = 1.3;
      }
      return t;
    };
    const wild = race(() => true), wise = race((e, on) => (on ? e > 0.12 : e > 0.8)), lazy = race(() => false);
    expect(wise).toBeLessThan(wild);
    expect(wild).toBeLessThan(lazy);
    expect(wise).toBeLessThan(18.6);
    expect(lazy).toBeLessThan(30);
  });
  it('there are more places to hide than ever hide, on a small phone too', () => {
    for (const [w, h] of [[107, 110], [132, 190]] as const) {
      const all = nooks(w, h);
      expect(all.length).toBeGreaterThanOrEqual(6);
      for (const n of all) expect(n.x > 0 && n.x < w && n.y > 0 && n.y < h).toBe(true);
    }
  });
});
