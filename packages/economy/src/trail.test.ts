import { describe, expect, it } from 'vitest';
import { dayRow, FREEZE, MEND_PREFIX } from './days';
import { DROP_ODDS, DROP_ORDER, dropsWaiting, dropSteps, rollDrop } from './drops';
import { doneOf, exclusiveOf, stationId, STATIONS, trailAt, trailOf, trailsUntil, trailStart, trailState, type TrailResult } from './trail';
import { wearById } from './avatar';

const MONTHS = Array.from({ length: 18 }, (_, i) => `${2027 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`);
const at = (day: string, h = 12) => new Date(`${day}T${String(h).padStart(2, '0')}:00:00`).getTime();
const win = (gameId: string, difficulty: number, finishedAt: number, x: Partial<TrailResult> = {}): TrailResult => ({ gameId, difficulty, finishedAt, seed: `free:${gameId}:${finishedAt}`, rating: 3, result: { solved: true, hintsUsed: 0 }, ...x });
const none = { results: [], duels: [], counts: () => true };

describe('the trail', () => {
  it('is the same for everyone, 3 to 5 tasks a station, and never a game twice in one', () => {
    for (const m of MONTHS) {
      const t = trailOf(m);
      expect(t).toEqual(trailOf(m));
      expect(t).toHaveLength(STATIONS);
      for (const s of t) {
        expect(s.tasks.length).toBeGreaterThanOrEqual(3);
        expect(s.tasks.length).toBeLessThanOrEqual(5);
        const games = s.tasks.flatMap((x) => (x.kind === 'solve' ? [x.game] : []));
        expect(new Set(games).size).toBe(games.length);
      }
      // It goes round: most games are met in a month.
      expect(new Set(t.flatMap((s) => s.tasks.flatMap((x) => (x.kind === 'solve' ? [x.game] : [])))).size).toBeGreaterThanOrEqual(24);
      expect(wearById(exclusiveOf(m))?.arcade).toBe(true);
    }
    expect(trailOf('2027-01')).not.toEqual(trailOf('2027-02'));
  });
  it('gets harder on the way', () => {
    const hard = (n: number) => Math.max(...trailOf('2027-01')[n - 1]!.tasks.map((t) => ('level' in t ? t.level : 0)));
    expect(hard(1)).toBe(1);
    expect(hard(15)).toBe(5);
  });
  it('starts now, keeps the old ones, and begins a new one each month', () => {
    expect(trailAt(at('2026-12-29'))).toBe('2027-01');
    expect(trailAt(at('2027-02-03'))).toBe('2027-02');
    expect(trailsUntil(at('2027-03-10'))).toEqual(['2027-01', '2027-02', '2027-03']);
    expect(trailStart('2027-01')).toBe(at('2026-12-29', 0));
  });
  it('counts a station only from when the one before it was taken', () => {
    const t = '2027-01', from = trailStart(t), st = trailOf(t);
    const play = (n: number, when: number) =>
      st[n - 1]!.tasks.flatMap((x, i) =>
        x.kind === 'solve' ? Array.from({ length: x.times }, (_, k) => win(x.game, x.level, when + i * 100 + k)) : x.kind === 'variety' ? ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((g, k) => win(g, 1, when + 50 + k)) : x.kind === 'stars' ? Array.from({ length: x.times }, (_, k) => win('sudoku', x.level, when + 70 + k)) : [],
      );
    const results = play(1, from + 1000);
    const s1 = trailState(t, new Map(), { ...none, results });
    expect(s1).toMatchObject({ passed: 0, ready: true });
    const s2 = trailState(t, new Map([[stationId(t, 1), from + 50_000]]), { ...none, results });
    expect(s2.passed).toBe(1);
    expect(s2.progress.every((n) => n === 0)).toBe(true);
    const all = new Map(st.map((s) => [stationId(t, s.n), from + s.n]));
    expect(trailState(t, all, none)).toMatchObject({ over: true, ready: false, passed: STATIONS });
  });
  it('a hint spoils only the tasks that ask for none, and three of the hardest stand for a match', () => {
    const clean = { kind: 'solve', game: 'zip', level: 3, times: 1, clean: true } as const;
    const hinted = win('zip', 4, 10, { result: { solved: true, hintsUsed: 1 } });
    expect(doneOf(clean, 0, { ...none, results: [hinted] })).toBe(0);
    expect(doneOf({ ...clean, clean: false }, 0, { ...none, results: [hinted] })).toBe(1);
    expect(doneOf({ kind: 'duel', times: 1 }, 0, { ...none, results: [1, 2, 3].map((n) => win('zip', 5, n)) })).toBe(1);
    expect(doneOf({ kind: 'duel', times: 1 }, 5, { ...none, duels: [4] })).toBe(0);
  });
});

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
  const now = at('2027-01-10');
  const row = ['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08'];
  it('counts as it always did when nothing was bought', () => {
    expect(dayRow(days(...row, '2027-01-09'), [], now)).toMatchObject({ days: 6, today: false, mend: null });
    expect(dayRow(days(...row, '2027-01-09', '2027-01-10'), [], now)).toMatchObject({ days: 7, today: true });
    expect(dayRow([], [], now)).toMatchObject({ days: 0, mend: null });
  });
  it('a freeze covers a missed day by itself, once', () => {
    const p = [{ itemId: FREEZE, at: at('2027-01-05') }];
    expect(dayRow(days(...row, '2027-01-10'), p, now)).toMatchObject({ days: 6, freezes: 0 });
    expect(dayRow(days(...row), p, at('2027-01-08', 20))).toMatchObject({ days: 5, freezes: 1 });
    expect(dayRow(days(...row), p, at('2027-01-11'))).toMatchObject({ days: 0 });
  });
  it('a row that just broke can be mended, and an old one cannot', () => {
    const r = dayRow(days(...row), [], now);
    expect(r).toMatchObject({ days: 0, mend: { missed: ['2027-01-09'], days: 5 } });
    expect(dayRow(days(...row), [{ itemId: `${MEND_PREFIX}2027-01-09`, at: now }], now)).toMatchObject({ days: 5, mend: null });
    expect(dayRow(days(...row), [], at('2027-01-12')).mend).toBeNull();
    expect(dayRow(days('2027-01-07', '2027-01-08'), [], now).mend).toBeNull();
  });
});
