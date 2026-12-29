import { describe, expect, it } from 'vitest';
import { BREW, EXTRA, HALLS, LEGEND, POWDER, SEASONS, SET, SPARKS_FOR_NIGHT } from './claw';
import { allDoubles, brewItem, clawItem, doublesOf, gaveItem, gotItem, meltItem, krazykItem, hasKrazyk, inSet, SERIES, seriesById, nightItem, shelfOf } from './krazyks';

const DAY = 86_400_000, T = new Date(2027, 0, 1, 12).getTime();
const buy = (...ids: string[]) => ids.map((itemId, i) => ({ itemId, at: T + i }));

describe('the Krazyks', () => {
  it('every machine of every hall and season has eight, all of different names', () => {
    for (const id of [...HALLS.flatMap((h) => h.machines), ...SEASONS]) expect(seriesById(id)?.krazyks, id).toHaveLength(8);
    const names = SERIES.flatMap((m) => m.krazyks.map((d) => d.name));
    expect(new Set(names).size).toBe(names.length);
    const lines = SERIES.flatMap((m) => m.krazyks.map((d) => d.line));
    expect(new Set(lines).size).toBe(lines.length);
  });
  it('no two are built alike', () => {
    const built = SERIES.flatMap((m) => m.krazyks.map((k) => `${k.body} ${k.eyes} ${k.mouth} ${k.top}`));
    expect(new Set(built).size).toBe(built.length);
    // Inside a series they don't even share a body.
    for (const m of SERIES) expect(new Set(m.krazyks.map((k) => k.body)).size, m.id).toBeGreaterThanOrEqual(7);
  });
});

describe('the shelf', () => {
  it('a full set brings its own doll', () => {
    const five = SET.slice(1).map((_, i) => krazykItem('s1', i));
    expect(hasKrazyk(shelfOf(buy(...five)), 's1', EXTRA)).toBe(false);
    const all = shelfOf(buy(...five, krazykItem('s1', 5)));
    expect(inSet(all, 's1')).toBe(SET.length);
    expect(hasKrazyk(all, 's1', EXTRA)).toBe(true);
  });
  it('doubles wait on the shelf until they are melted, and powder brews what is missing', () => {
    const five = Array.from({ length: 5 }, () => krazykItem('s1', 0));
    expect(shelfOf(buy(...five))).toMatchObject({ powder: 0 });
    expect(doublesOf(shelfOf(buy(...five)), 's1', 0)).toBe(4);
    const melted = [...five, ...Array.from({ length: 4 }, () => meltItem('s1', 0))];
    expect(shelfOf(buy(...melted)).powder).toBe(4 * POWDER.common);
    expect(allDoubles(shelfOf(buy(...melted)))).toEqual([]);
    const s = shelfOf(buy(...melted, brewItem('s1', 1)));
    expect(s.powder).toBe(4 * POWDER.common - BREW.common);
    expect(hasKrazyk(s, 's1', 1)).toBe(true);
  });
  it('a gift given and a gift got count once, however many phones write it down', () => {
    const s = shelfOf(buy(krazykItem('s1', 0), krazykItem('s1', 0), gaveItem('s1:0', 'x'), gaveItem('s1:0', 'x'), gotItem('s2:4', 'x'), gotItem('s2:4', 'x')));
    expect(s.count.get('s1:0')).toBe(1);
    expect(s.count.get('s2:4')).toBe(1);
  });
  it('misses are counted in a row, each machine for itself', () => {
    const s = shelfOf(buy(clawItem('s1', 'slip', ''), clawItem('s2', 'air', ''), clawItem('s1', 'hold', ''), clawItem('s1', 'slip', '')));
    expect(s.misses.get('s1')).toBe(1);
    expect(s.misses.get('s2')).toBe(1);
    expect(s.pulls).toBe(4);
  });
  it('a day is worth two sparks at most, whatever is spent on it', () => {
    const busy = Array.from({ length: 50 }, () => clawItem('s1', 'hold', ''));
    expect(shelfOf(buy(...busy)).sparks).toBe(2);
    expect(shelfOf([{ itemId: clawItem('s1', 'slip', 'free'), at: T }, { itemId: clawItem('s1', 'slip', 'free'), at: T + DAY }]).sparks).toBe(2);
  });
  it('the free try comes back tomorrow', () => {
    const one = buy(clawItem('s1', 'slip', 'free'));
    expect(shelfOf(one, T + 10).freeUsed).toBe(1);
    expect(shelfOf(one, T + DAY).freeUsed).toBe(0);
  });
  it('the legendary night takes its sparks, counts its own misses, and ends with the doll', () => {
    const days = Array.from({ length: 23 }, (_, i) => ({ itemId: clawItem('s1', 'hold', ''), at: T + i * DAY }));
    expect(shelfOf(days).sparks).toBeGreaterThanOrEqual(SPARKS_FOR_NIGHT);
    const end = T + 40 * DAY;
    const open = [...days, { itemId: nightItem('s2'), at: end }, { itemId: clawItem('s2', 'slip', 'night'), at: end + 1 }];
    expect(shelfOf(open)).toMatchObject({ sparks: 1, night: { machine: 's2', misses: 1 } });
    const won = shelfOf([...open, { itemId: clawItem('s2', 'hold', 'night'), at: end + 2 }, { itemId: krazykItem('s2', LEGEND), at: end + 2 }]);
    expect(won.night).toBeNull();
    expect(hasKrazyk(won, 's2', LEGEND)).toBe(true);
  });
});
