import type { GameCategory } from '@krazy/game-sdk';
import { describe, expect, it } from 'vitest';
import { DAY_CAP, heatByCategory, heatForDuel, heatForResults, heatAt, heatLevel, heatTotal, HEAT_TITLES, levelStars, TOP_LEVEL, winHeat, type HeatDuel, type HeatEvent, type HeatResult } from './heat';
import { HEAT_PLAYERS, simulateHeat } from './heatSim';

const cat = (g: string) => ({ crossword: 'words', sudoku: 'logic', zip: 'spatial' })[g] as GameCategory | undefined;
const at = (day: number, minute = 0) => new Date(2026, 5, day, 12, minute).getTime();
const r = (seed: string, difficulty: number, rating: number, finishedAt: number, hintsUsed = 0, solved = true): HeatResult => ({ gameId: seed.split(':')[1]!, seed, difficulty, rating, stars: rating * difficulty, finishedAt, result: { solved, hintsUsed } });
/** Without the day's streak, which has its own test. */
const own = (list: readonly HeatEvent[]) => list.map((e) => e.points - (e.streak ?? 0));
const daily = (n: number, difficulty: number, finishedAt: number) => ({ ...r(`daily:sudoku:${n}`, difficulty, 3, finishedAt) });

describe('heat for a puzzle', () => {
  it('follows the examples in the spec', () => {
    expect(own(heatForResults([r('stage:crossword:61', 3, 3, at(1))], [], cat))).toEqual([45]);
    expect(own(heatForResults([r('free:sudoku:a', 1, 0, at(1), 6)], [], cat))).toEqual([4]);
  });
  it('pays by level and by how it went, and something for every finish', () => {
    const pts = (d: number, rating: number, hints = 0) => own(heatForResults([r('free:zip:a', d, rating, at(1), hints)], [], cat))[0];
    expect([1, 2, 3, 4, 5].map((d) => pts(d, 3))).toEqual([10, 18, 30, 45, 65]);
    expect([pts(3, 3), pts(3, 2), pts(3, 1), pts(3, 0, 5)]).toEqual([30, 23, 15, 11]);
    expect(heatForResults([r('free:zip:a', 3, 0, at(1), 0, false)], [], cat)).toEqual([]);
  });
  it('half as much again for a daily', () => expect(own(heatForResults([daily(1, 3, at(1))], [], cat))).toEqual([45]));
  it('a stage solved before pays a tenth, whichever board it dealt', () => {
    expect(own(heatForResults([r('stage:zip:61', 3, 3, at(1)), r('stage:zip:61~1', 3, 3, at(2)), r('stage:zip:62', 3, 3, at(3))], [], cat))).toEqual([45, 3, 45]);
    // A stage lost first and then solved is still a first solve.
    expect(own(heatForResults([r('stage:zip:61', 3, 0, at(1), 0, false), r('stage:zip:61~1', 3, 3, at(1, 5))], [], cat))).toEqual([45]);
  });
  it('fades after five free games a day at one level of one game', () => {
    const many = Array.from({ length: 9 }, (_, i) => r(`free:zip:${i}`, 1, 3, at(1, i)));
    expect(own(heatForResults(many, [], cat))).toEqual([10, 10, 10, 10, 10, 5, 3, 1, 1]);
    // Another game, another level or another day starts from full.
    expect(own(heatForResults([...many, r('free:sudoku:x', 1, 3, at(1, 30)), r('free:zip:y', 2, 3, at(1, 31)), r('free:zip:z', 1, 3, at(2))], [], cat)).slice(9)).toEqual([10, 18, 10]);
  });
  it('a day of puzzles pays 300 in full, and a tenth after that', () => {
    const got = own(heatForResults(Array.from({ length: 6 }, (_, i) => r(`stage:zip:${200 + i}`, 5, 3, at(1, i))), [], cat));
    expect(got).toEqual([98, 98, 98, 15, 10, 10]);
    expect(got.slice(0, 3).reduce((a, b) => a + b, 0)).toBeLessThan(DAY_CAP);
  });
  it('days in a row add two each, up to ten, once a day', () => {
    const days = heatForResults([1, 2, 3, 4, 5, 6, 8].flatMap((d) => [r(`free:zip:${d}a`, 1, 3, at(d)), r(`free:zip:${d}b`, 1, 3, at(d, 9))]), [], cat);
    expect(days.filter((_, i) => i % 2 === 0).map((e) => e.streak)).toEqual([2, 4, 6, 8, 10, 10, 2]);
    expect(days.filter((_, i) => i % 2 === 1).every((e) => !e.streak)).toBe(true);
  });
  it('boards of a match are left to the match', () => expect(heatForResults([r('duel:zip:x', 3, 3, at(1))], [], cat)).toEqual([]));
});

describe('working out the past', () => {
  const past = [r('stage:zip:1', 1, 3, at(1)), r('free:sudoku:a', 3, 2, at(1, 5)), r('stage:zip:1~1', 1, 3, at(2)), r('daily:crossword:1', 3, 3, at(3)), r('free:crossword:q', 5, 0, at(9), 7)];
  it('happens once: asked again there is nothing to add', () => {
    const first = heatForResults(past, [], cat);
    expect(first).toHaveLength(5);
    expect(heatForResults(past, first, cat)).toEqual([]);
  });
  it('gives the same as playing one by one', () => {
    let live: HeatEvent[] = [];
    past.forEach((_, i) => (live = [...live, ...heatForResults(past.slice(0, i + 1), live, cat, 5)]));
    expect(live).toEqual(heatForResults(past, [], cat, 5));
  });
  it('an event already written is never changed, and still counts toward its day', () => {
    const have = heatForResults([r('stage:zip:200', 5, 3, at(1))], [], cat).map((e) => ({ ...e, points: 299 + e.streak! }));
    const more = heatForResults([r('stage:zip:200', 5, 3, at(1)), r('stage:zip:201', 5, 3, at(1, 4))], have, cat);
    expect(more.map((e) => [e.id, e.points, e.capped])).toEqual([['stage:zip:201', 11, true]]);
  });
  it('records from before ratings were kept', () => {
    const old = { ...r('free:zip:a', 3, 0, at(1)), rating: undefined, stars: 6 };
    expect(own(heatForResults([old], [], cat))).toEqual([23]);
  });
});

describe('heat for a match', () => {
  const duel = (id: string, outcome: HeatDuel['outcome'], gap = 0, more: Partial<HeatDuel> = {}): HeatDuel => ({ id: `duel:${id}`, at: at(1), difficulty: 3, outcome, quit: false, rival: 'k', gap, games: ['zip', 'sudoku', 'crossword'], ...more });
  it('a win over someone hotter is worth more, over someone milder less', () => {
    expect([0, 2, 8, 20, -1, -5, -12].map(winHeat)).toEqual([40, 50, 80, 80, 35, 15, 15]);
    expect([duel('a', 'won', 2), duel('b', 'lost'), duel('c', 'draw'), duel('d', 'lost', 0, { quit: true })].map((d) => heatForDuel(d, [], cat).points)).toEqual([50, 5, 15, 0]);
  });
  it('the same rival on the same day: half, then a quarter', () => {
    const have: HeatEvent[] = [];
    for (const id of ['a', 'b', 'c', 'd']) have.push(heatForDuel(duel(id, 'won'), have, cat));
    expect(have.map((e) => e.points)).toEqual([40, 20, 10, 10]);
    expect(heatForDuel(duel('e', 'won', 0, { rival: 'm' }), have, cat).points).toBe(40);
    expect(heatForDuel(duel('f', 'won', 0, { at: at(2) }), have, cat).points).toBe(40);
  });
});

describe('levels and categories', () => {
  it('climbs 250 levels, each a little further than the last', () => {
    expect([1, 2, 3, 10, 250].map(heatAt)).toEqual([0, 20, 45, 345, 148_555]);
    for (let l = 2; l <= TOP_LEVEL; l++) {
      expect(heatLevel(heatAt(l)).level).toBe(l);
      expect(heatLevel(heatAt(l) - 1).level).toBe(l - 1);
      if (l > 2) expect(heatAt(l) - heatAt(l - 1)).toBeGreaterThanOrEqual(heatAt(l - 1) - heatAt(l - 2) - 5);
    }
    expect(heatLevel(9_999_999)).toMatchObject({ level: 250, title: 'חריפות קרייזי', to: null });
  });
  it('twelve titles along the way, with a little more for each', () => {
    expect(HEAT_TITLES).toHaveLength(12);
    for (const [i, t] of HEAT_TITLES.entries()) expect(heatLevel(heatAt(t.level))).toMatchObject({ title: t.title, rank: i + 1 });
    expect([2, 5, 6, 45, 100, 250].map(levelStars)).toEqual([2, 10, 2, 30, 12, 135]);
    // What a level gives keeps up with what it asks: never less for more.
    const plain = Array.from({ length: TOP_LEVEL - 1 }, (_, i) => i + 2).filter((l) => !HEAT_TITLES.some((t) => t.level === l)).map(levelStars);
    expect([...plain].sort((a, b) => a - b)).toEqual(plain);
  });
  it('the categories add up to the whole', () => {
    const games = heatForResults([r('stage:zip:1', 1, 3, at(1)), r('free:sudoku:a', 3, 2, at(1, 5)), r('daily:crossword:1', 3, 3, at(3))], [], cat);
    const all = [...games, heatForDuel({ id: 'duel:x', at: at(3), difficulty: 2, outcome: 'won', quit: false, rival: 'k', gap: 0, games: ['zip', 'sudoku', 'crossword'] }, games, cat)];
    expect(Object.values(heatByCategory(all)).reduce((a, b) => a + b, 0)).toBe(heatTotal(all));
  });
  it('thirty days: a daily player passes level 5, and the busiest day never runs away', () => {
    const [rare, steady, busy] = HEAT_PLAYERS.map((p) => simulateHeat(p, 'test'));
    expect(rare!.reached[3]).toBeLessThanOrEqual(7);
    expect(steady!.reached[5]).toBeLessThanOrEqual(30);
    expect(busy!.reached[100]).toBeUndefined();
    expect(Math.max(...busy!.perDay)).toBeLessThan(DAY_CAP + 120);
  });
});
