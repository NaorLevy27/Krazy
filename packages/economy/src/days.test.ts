import { describe, expect, it } from 'vitest';
import { dayRow, FREEZE, MEND_PREFIX } from './days';
import { DROP_ODDS, DROP_ORDER, dropsWaiting, dropSteps, rollDrop } from './drops';

const at = (day: string, h = 12) => new Date(`${day}T${String(h).padStart(2, '0')}:00:00`).getTime();

describe('a drop of heat', () => {
  it('has odds that add up, and lands on what was rolled', () => {
    expect(Object.values(DROP_ODDS).reduce((a, b) => a + b)).toBe(100);
    const seen: Record<string, number> = {};
    for (let i = 0; i < 20_000; i++) {
      const r = rollDrop(Math.random);
      seen[r] = (seen[r] ?? 0) + 1;
      const steps = dropSteps(r, Math.random).map((s) => DROP_ORDER.indexOf(s));
      expect(steps.at(-1)).toBe(DROP_ORDER.indexOf(r));
      expect([...steps].sort((a, b) => a - b)).toEqual(steps);
    }
    for (const r of DROP_ORDER) expect(Math.abs(seen[r]! / 200 - DROP_ODDS[r])).toBeLessThan(1.5);
  });
  it('waits three days, is opened once, and never comes for days before there were any', () => {
    const now = at('2027-01-10');
    expect(dropsWaiting(['2027-01-10', '2027-01-08', '2027-01-07'], ['2027-01-10', '2027-01-10'], new Set(['drop:day:2027-01-08']), now)).toEqual(['drop:day:2027-01-10', 'drop:duel:2027-01-10']);
    expect(dropsWaiting(['2026-12-28'], [], new Set(), at('2026-12-29'))).toEqual([]);
  });
});

describe('days in a row', () => {
  const days = (...d: string[]) => d.map((x) => at(x));
  const now = at('2026-11-10');
  const row = ['2026-11-04', '2026-11-05', '2026-11-06', '2026-11-07', '2026-11-08'];
  it('counts as it always did when nothing was bought', () => {
    expect(dayRow(days(...row, '2026-11-09'), [], now)).toMatchObject({ days: 6, today: false, mend: null });
    expect(dayRow(days(...row, '2026-11-09', '2026-11-10'), [], now)).toMatchObject({ days: 7, today: true });
    expect(dayRow([], [], now)).toMatchObject({ days: 0, mend: null });
  });
  it('a freeze covers a missed day by itself, once', () => {
    const p = [{ itemId: FREEZE, at: at('2026-11-05') }];
    expect(dayRow(days(...row, '2026-11-10'), p, now)).toMatchObject({ days: 6, freezes: 0 });
    expect(dayRow(days(...row), p, at('2026-11-08', 20))).toMatchObject({ days: 5, freezes: 1 });
    expect(dayRow(days(...row), p, at('2026-11-11'))).toMatchObject({ days: 0 });
  });
  it('a row that just broke can be mended, and an old one cannot', () => {
    const r = dayRow(days(...row), [], now);
    expect(r).toMatchObject({ days: 0, mend: { missed: ['2026-11-09'], days: 5 } });
    expect(dayRow(days(...row), [{ itemId: `${MEND_PREFIX}2026-11-09`, at: now }], now)).toMatchObject({ days: 5, mend: null });
    expect(dayRow(days(...row), [], at('2026-11-12')).mend).toBeNull();
    expect(dayRow(days('2026-11-07', '2026-11-08'), [], now).mend).toBeNull();
  });
  it('two freezes come with every month, by themselves, and what is left does not pile up', () => {
    const jan = (...d: number[]) => days(...d.map((n) => `2027-01-${String(n).padStart(2, '0')}`));
    expect(dayRow(jan(1, 2, 3), [], at('2027-01-03'))).toMatchObject({ days: 3, freezes: 2 });
    // Two days off in a month cost nothing; a third ends the row.
    expect(dayRow(jan(1, 2, 4, 6), [], at('2027-01-06'))).toMatchObject({ days: 4, freezes: 0 });
    expect(dayRow(jan(1, 2, 4, 6, 8), [], at('2027-01-08'))).toMatchObject({ days: 1, freezes: 0 });
    expect(dayRow(jan(29, 30, 31), [], at('2027-02-01'))).toMatchObject({ days: 3, freezes: 2 });
    expect(dayRow(jan(20), [], at('2027-01-20'))).toMatchObject({ freezes: 2 });
  });
});
