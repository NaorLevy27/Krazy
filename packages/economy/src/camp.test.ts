import { describe, expect, it } from 'vitest';
import { CAMP_GAMES, campItem, othersAt, ribbonItem, ribbonsOf, SHOWS, STYLE_IDS, STYLES, styleOf, talentOf } from './camp';
import { GUESTS, SERIES } from './krazyks';
import { BONDS, bondOf, formAt } from './scenes';

const everyone = [...SERIES.flatMap((s) => s.krazyks.map((_, i) => `${s.id}:${i}`)), ...GUESTS.map((g) => `${g.series}:${g.i}`)];
describe('the camp', () => {
  it('everyone is good at something, and every game has its lovers', () => {
    expect(new Set(everyone.map(talentOf))).toEqual(new Set(CAMP_GAMES.map((g) => g.id)));
  });
  it('a day there counts once, and once more for what it loves', () => {
    const day = (d: string, loved = false) => ({ itemId: campItem('s1:3', d, loved) });
    expect(bondOf([day('a'), day('a'), day('a', true), day('a', true)], 's1:3').treats).toBe(2);
    expect(bondOf([day('a'), day('b')], 's1:3').treats).toBe(2);
    expect(bondOf([day('a')], 's1:2').treats).toBe(0);
  });
  it('growing changes the look a step at a time, up to a legend', () => {
    expect([0, 1, 2, 3, 4, 5].map(formAt)).toEqual([0, 0, 1, 2, 3, 4]);
    expect(BONDS).toHaveLength(5);
  });
});
describe('ribbons', () => {
  it('are kept one of each, the newest first, and nothing broken gets in', () => {
    const rows = [ribbonItem('rope', 's1:0', 0), ribbonItem('rope', 's1:0', 0), ribbonItem('rope', 's1:0', 2), ribbonItem('fashion', 's1:0', 'cozy'), 'ribbon:rope:s1:0:9', 'ribbon:nope:s1:0:1', 'ribbon:fashion:s1:0:toString', 'ribbon:rope:zz:0:1'].map((itemId, at) => ({ itemId, at }));
    const all = ribbonsOf(rows);
    expect(all.map((r) => r.name)).toEqual([STYLES.cozy.name, 'סרט הקסם', 'סרט הכיף']);
    expect(all[0]).toMatchObject({ from: 'תצוגת אופנה', key: 's1:0', color: 'orange' });
  });
});
describe('a show', () => {
  it('has something of every style at every step', () => {
    for (const s of SHOWS) for (const step of s.steps) expect(new Set(step.picks.map((p) => p.style)), `${s.id} ${step.ask}`).toEqual(new Set(STYLE_IDS));
  });
  it('is judged by style, and nobody goes home without a title of their own', () => {
    const [a, b, c] = SHOWS[0]!.steps.map((s) => s.picks) as [never[], never[], never[]];
    expect(styleOf([a[0]!, b[0]!, c[1]!])).toBe('shiny');
    expect(styleOf([a[0]!, b[1]!, c[2]!])).toBe('cozy');
    for (const mine of STYLE_IDS) {
      const others = othersAt(SHOWS[1]!, mine, `x${mine}`);
      expect(new Set([mine, ...others.map((o) => o.style)]).size).toBe(3);
      for (const o of others) expect(styleOf(o.picks)).toBe(o.style);
      expect(othersAt(SHOWS[1]!, mine, `x${mine}`)).toEqual(others);
    }
  });
});
