import { describe, expect, it } from 'vitest';
import { BREW, EXTRA, LEGEND, POWDER, SEASONS, SET, SPARKS_FOR_NIGHT, WAVES } from './claw';
import { allDoubles, brewItem, clawItem, doublesOf, gaveItem, gotItem, meltItem, krazykItem, hasKrazyk, legendsLeft, SERIES, seriesById, NIGHT_ITEM, shelfOf } from './krazyks';

const DAY = 86_400_000, T = new Date(2027, 0, 1, 12).getTime();
const buy = (...ids: string[]) => ids.map((itemId, i) => ({ itemId, at: T + i }));

describe('the Krazyks', () => {
  it('every family has eight, all of different names', () => {
    for (const id of [...WAVES.flatMap((w) => w.families), ...SEASONS]) expect(seriesById(id)?.krazyks, id).toHaveLength(8);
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
  it('whoever filled a family while that still brought its seventh keeps it, and nobody else gets one so', () => {
    const six = SET.map((_, i) => krazykItem('s1', i));
    expect(hasKrazyk(shelfOf(buy(...six)), 's1', EXTRA)).toBe(false);
    expect(hasKrazyk(shelfOf(six.map((itemId) => ({ itemId, at: Date.UTC(2026, 11, 29, 17) }))), 's1', EXTRA)).toBe(true);
    expect(legendsLeft(shelfOf(buy(krazykItem('s2', LEGEND))), ['s1', 's2'])).toEqual(['s1']);
  });
  it('doubles wait on the shelf until they are melted, and powder brews what is missing', () => {
    const nine = Array.from({ length: 9 }, () => krazykItem('s1', 0));
    expect(shelfOf(buy(...nine))).toMatchObject({ powder: 0 });
    expect(doublesOf(shelfOf(buy(...nine)), 's1', 0)).toBe(8);
    const melted = [...nine, ...Array.from({ length: 8 }, () => meltItem('s1', 0))];
    expect(shelfOf(buy(...melted)).powder).toBe(8 * POWDER.common);
    expect(allDoubles(shelfOf(buy(...melted)))).toEqual([]);
    const s = shelfOf(buy(...melted, brewItem('s1', 1)));
    expect(s.powder).toBe(8 * POWDER.common - BREW.common);
    expect(hasKrazyk(s, 's1', 1)).toBe(true);
  });
  it('a gift given and a gift got count once, however many phones write it down', () => {
    const s = shelfOf(buy(krazykItem('s1', 0), krazykItem('s1', 0), gaveItem('s1:0', 'x'), gaveItem('s1:0', 'x'), gotItem('s2:4', 'x'), gotItem('s2:4', 'x')));
    expect(s.count.get('s1:0')).toBe(1);
    expect(s.count.get('s2:4')).toBe(1);
  });
  it('misses are counted in a row, and boxes since the last wonderful one', () => {
    const s = shelfOf(buy(clawItem('slip', ''), clawItem('air', ''), clawItem('hold', ''), krazykItem('s1', 5), clawItem('slip', ''), krazykItem('s2', 0), krazykItem('s4', 6)));
    expect(s).toMatchObject({ misses: 1, dry: 2, pulls: 4 });
  });
  it('a day is worth two sparks at most, whatever is spent on it', () => {
    const busy = Array.from({ length: 50 }, () => clawItem('hold', ''));
    expect(shelfOf(buy(...busy)).sparks).toBe(2);
    expect(shelfOf([{ itemId: clawItem('slip', 'free'), at: T }, { itemId: clawItem('slip', 'free'), at: T + DAY }]).sparks).toBe(2);
  });
  it('the free try comes back tomorrow', () => {
    const one = buy(clawItem('slip', 'free'));
    expect(shelfOf(one, T + 10).freeUsed).toBe(1);
    expect(shelfOf(one, T + DAY).freeUsed).toBe(0);
  });
  it('the legendary night takes its sparks, counts its own misses, and ends with the doll', () => {
    const days = Array.from({ length: 23 }, (_, i) => ({ itemId: clawItem('hold', ''), at: T + i * DAY }));
    expect(shelfOf(days).sparks).toBeGreaterThanOrEqual(SPARKS_FOR_NIGHT);
    const end = T + 40 * DAY;
    const open = [...days, { itemId: NIGHT_ITEM, at: end }, { itemId: clawItem('slip', 'night'), at: end + 1 }];
    expect(shelfOf(open)).toMatchObject({ sparks: 1, night: { misses: 1 } });
    const won = shelfOf([...open, { itemId: clawItem('hold', 'night'), at: end + 2 }, { itemId: krazykItem('s2', LEGEND), at: end + 2 }]);
    expect(won.night).toBeNull();
    expect(hasKrazyk(won, 's2', LEGEND)).toBe(true);
  });
});
