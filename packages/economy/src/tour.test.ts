import { createRng, localDay } from '@krazy/game-sdk';
import { describe, expect, it } from 'vitest';
import { wearById } from './avatar';
import { poolOf, SEASONS, WAVES } from './claw';
import { HEAT_PLAYERS, type HeatPlayer } from './heatSim';
import { krazykAt, readKrazyk, SERIES, storytellers, tourers } from './krazyks';
import * as T from './tour';

const none: T.TourInput = { results: [], duels: [], swaps: new Set() };
const nothing = new Set<string>();
const at = (day: string, h = 12) => new Date(`${day}T${String(h).padStart(2, '0')}:00:00`).getTime();
const play = (gameId: string, when: number, x: Partial<T.TourResult> = {}): T.TourResult => ({ gameId, seed: `free:${gameId}:${when}`, difficulty: 2, rating: 2, finishedAt: when, result: { solved: true, timeMs: 60_000, hintsUsed: 1 }, ...x });
const MONTHS = Array.from({ length: 24 }, (_, i) => `${2027 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`);

describe('the month’s journey', () => {
  it('has thirty nodes that all give something, five of them a choice, and one Krazyk at the end', () => {
    for (const m of MONTHS) {
      const nodes = Array.from({ length: 30 }, (_, i) => T.tourNode(m, i + 1));
      expect(nodes.flatMap((n, i) => (n.choice.length > 1 ? [i + 1] : []))).toEqual([1, 7, 14, 21, 30]);
      for (const n of nodes) for (const p of [...n.choice, ...(n.also ? [n.also] : [])]) {
        if (p.kind === 'wear') expect(wearById(p.id)?.arcade, p.id).toBe(true);
        else if (p.kind === 'krazyk') expect(krazykAt(readKrazyk(p.id)!.series, readKrazyk(p.id)!.i).name).toBeTruthy();
        else if ('n' in p) expect(p.n).toBeGreaterThan(0);
      }
      const wears = nodes.flatMap((n) => n.choice).flatMap((p) => (p.kind === 'wear' ? [p.id] : []));
      expect(new Set(wears).size).toBe(4);
    }
    // Everything that was in the trail and the season comes round within six months.
    expect(new Set(MONTHS.slice(0, 6).flatMap((m) => [14, 30].flatMap((n) => T.tourNode(m, n).choice.map((p) => 'id' in p && p.id)))).size).toBe(12);
    expect(new Set(MONTHS.slice(0, 6).map(T.tourerOf)).size).toBe(tourers.length);
  });
  it('its Krazyks are like no other, and never in the machine', () => {
    const all = [...SERIES.flatMap((s) => s.krazyks), ...tourers, ...storytellers];
    for (const k of [...tourers, ...storytellers]) expect(all.some((o) => o !== k && (o.name === k.name || o.line === k.line || (o.body === k.body && o.eyes === k.eyes && o.mouth === k.mouth && o.top === k.top))), k.name).toBe(false);
    expect(poolOf([...WAVES.flatMap((w) => w.families), ...SEASONS]).some((k) => k.startsWith('tour'))).toBe(false);
    expect(readKrazyk('tour:3')).toBeNull();
  });
  it('goes by the month, and the first takes in the end of December', () => {
    expect(T.tourAt(at('2026-12-29'))).toBe('2027-01');
    expect(T.tourAt(at('2027-02-01', 0))).toBe('2027-02');
    expect(T.tourEnd('2027-01')).toBe(T.tourStart('2027-02'));
    expect(T.toursBefore(at('2027-03-10'))).toEqual(['2027-01', '2027-02']);
    expect(T.toursBefore(at('2026-12-30'))).toEqual([]);
    expect(T.tourDaysLeft(at('2027-01-31', 23))).toBe(1);
  });
  it('one ordinary game moves it, more when solved, and nothing for one given up at once or for a board of a match', () => {
    const now = at('2027-01-05', 20), of = (r: T.TourResult[]) => T.tourState('2027-01', { ...none, results: r }, nothing, now).points;
    const lost = (ms: number) => play('wordle', now, { result: { solved: false, timeMs: ms, hintsUsed: 0 } });
    const group = (id: string) => (T.groupOf('2027-01-05').games as readonly string[]).includes(id);
    const other = T.GROUPS.flatMap((g) => g.games).find((g) => !group(g))!;
    // The first of a day also does its first task.
    expect(of([play(other, now)])).toBe(20);
    expect(of([{ ...lost(60_000), gameId: other }])).toBe(15);
    expect(of([lost(3_000)])).toBe(0);
    expect(of([play('zip', now, { seed: 'duel:1:0' })])).toBe(0);
  });
  it('past a day’s fill a game still pays a little, and in the last week everything is worth half as much again', () => {
    const base = (day: string, n: number) => T.tourState('2027-01', { ...none, results: Array.from({ length: n }, (_, i) => play('none', at(day) + i)) }, nothing, at(day, 23)).points;
    expect(base('2027-01-05', 3)).toBe(40);
    expect(base('2027-01-05', 6)).toBe(46);
    expect(base('2027-01-24', 1)).toBe(20);
    expect(base('2027-01-25', 1)).toBe(30);
  });
  it('the day’s kind goes round and never comes twice running; three shortcuts, and a swap loses nothing', () => {
    let last = '';
    const seen = new Set<string>();
    for (let i = 0; i < 400; i++) {
      const d = localDay(new Date(2026, 11, 29 + i, 12)), g = T.groupOf(d);
      expect(g.id).not.toBe(last);
      expect(T.groupOf(d, true).id).not.toBe(g.id);
      expect(new Set(T.shortcuts(d, g)).size).toBe(3);
      seen.add((last = g.id));
    }
    expect(seen.size).toBe(T.GROUPS.length);
    const d = '2027-01-05', x = { ...none, results: [play(T.groupOf(d).games[0], at(d))] };
    expect(T.dayTasks(d, x).done[1]).toBe(true);
    const swapped = { ...x, swaps: new Set([T.swapItem(d, 'group')]) };
    expect(T.dayTasks(d, swapped)).toMatchObject({ swapped: 'group', done: [true, true, false] });
    expect(T.dayTasks(d, { ...swapped, results: [play(T.groupOf(d, true).games[0], at(d))] }).done[1]).toBe(true);
  });
  it('a match does the third task, whoever won, and so does playing well alone', () => {
    const d = '2027-01-05';
    expect(T.dayTasks(d, { ...none, duels: [{ at: at(d), won: false }] }).done[2]).toBe(true);
    expect(T.dayTasks(d, { ...none, results: [play('zip', at(d), { difficulty: 4, rating: 3, result: { solved: true, hintsUsed: 0 } })] }).done[2]).toBe(true);
    expect(T.dayTasks(d, none).done).toEqual([false, false, false]);
  });
  it('weekly tasks open a week at a time and stay to the end of the month', () => {
    for (const m of MONTHS) for (let w = 0; w < 4; w++) expect(new Set(T.weeklyTasks(m, w).map((t) => t.kind)).size).toBe(2);
    expect(T.tourState('2027-01', none, nothing, at('2026-12-29')).weekly).toHaveLength(2);
    expect(T.tourState('2027-01', none, nothing, at('2027-01-31')).weekly).toHaveLength(8);
    expect(T.weeklyDone({ kind: 'games', times: 3 }, 0, at('2027-02-01'), { ...none, results: ['zip', 'zip', 'flow', 'loops'].map((g, i) => play(g, at('2027-01-30') + i)) })).toBe(3);
  });
  it('tells what waits, how far the next is in games, and turns what is over into coins', () => {
    const now = at('2027-01-05', 20), first = T.tourState('2027-01', none, nothing, now);
    expect(first).toMatchObject({ step: 0, left: 25, games: 2, open: [] });
    const results = Array.from({ length: 31 }, (_, d) => Array.from({ length: 6 }, (_, i) => play(['wordle', 'zip', 'sudoku', 'trivia', 'pairs', 'globle'][i]!, at(`2027-01-${String(d + 1).padStart(2, '0')}`) + i, { rating: 3 }))).flat();
    const all = T.tourState('2027-01', { ...none, results }, new Set([T.nodeId('2027-01', 1)]), at('2027-02-03'));
    expect(all.step).toBe(30);
    expect(all.open[0]).toBe(2);
    expect(all.bank.length).toBe(Math.floor((all.points - 750) / 25));
  });
  it('chili powder comes from every game, up to a day’s fill', () => {
    const d = at('2027-01-05');
    expect(T.gameDust([play('zip', d)])).toBe(2);
    expect(T.gameDust(Array.from({ length: 30 }, (_, i) => play('zip', d + i)))).toBe(12);
    expect(T.gameDust([play('zip', at('2026-11-01'))])).toBe(0);
  });
});

/** A month of a player who never looks at the tasks. */
function month(p: HeatPlayer, seed: string, tour: string): { points: number; done: number | null } {
  const rng = createRng(`tour:${p.name}:${seed}`), ids = T.GROUPS.flatMap((g) => g.games), results: T.TourResult[] = [];
  const pick = (odds: readonly number[]) => {
    let x = rng.next();
    const i = odds.findIndex((o) => (x -= o) < 0);
    return i < 0 ? odds.length - 1 : i;
  };
  const from = T.tourStart(tour);
  let done: number | null = null;
  const duels: { at: number; won: boolean }[] = [];
  for (let d = 0; from + d * 86_400_000 < T.tourEnd(tour); d++) {
    const evening = new Date(new Date(from).getFullYear(), new Date(from).getMonth(), new Date(from).getDate() + d, 19).getTime();
    for (let i = 0; i < p.games(d); i++) {
      const mark = pick(p.marks), solved = rng.next() > 0.1;
      results.push(play(rng.pick(ids), evening + i * 600_000, { difficulty: pick(p.levels) + 1, rating: 3 - mark, result: { solved, timeMs: 90_000, hintsUsed: mark === 0 ? 0 : mark } }));
    }
    if (rng.next() < p.duels) duels.push({ at: evening, won: rng.next() < 0.5 });
    if (done === null && T.tourState(tour, { ...none, results, duels }, nothing, evening + 3_600_000 * 3).step === 30) done = d + 1;
  }
  return { points: T.tourState(tour, { ...none, results, duels }, nothing, T.tourEnd(tour) - 1).points, done };
}
describe('a month of three players', () => {
  it('three days a week finish it, also in the shortest month, without looking at a task', () => {
    const threeDays: HeatPlayer = { ...HEAT_PLAYERS[0]!, name: '3 ימים', games: (d) => [4, 0, 4, 0, 4, 0, 0][d % 7]! };
    const lines = [threeDays, ...HEAT_PLAYERS].flatMap((p) => ['2027-02', '2027-03'].map((m) => {
      const runs = Array.from({ length: 30 }, (_, i) => month(p, `${i}`, m)), points = runs.map((r) => r.points).sort((a, b) => a - b), days = runs.flatMap((r) => (r.done ? [r.done] : [])).sort((a, b) => a - b);
      return { who: p.name, m, low: points[0]!, mid: points[15]!, high: points.at(-1)!, finished: days.length, day: days[Math.floor(days.length / 2)] ?? null };
    }));
    console.table(lines);
    for (const l of lines.filter((x) => x.who === '3 ימים')) expect(l.finished).toBeGreaterThanOrEqual(27);
  });
});
