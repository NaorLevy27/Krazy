import { SETS } from './sets';
import { describe, expect, it } from 'vitest';
import { allDolls, dollsOf, drawGood, goodRarity, ROOM_GOODS, roomItem, SKILL_DOLLS, type DollInput } from './dolls';
import { STATIONS, STORY } from './story';

const DAY = 86_400_000, T0 = Date.UTC(2027, 0, 1, 12);
const r = (i: number, x: Partial<DollInput['results'][number]> = {}): DollInput['results'][number] => ({ gameId: 'zip', seed: `free:zip:${i}`, difficulty: 3, stars: 9, finishedAt: T0 + i * DAY, result: { solved: true, mistakes: 0, hintsUsed: 0 }, ...x });
const of = (results: DollInput['results'], x: Partial<DollInput> = {}) => new Map(dollsOf({ results, duels: [], passed: STORY.map(() => 0), ...x }).map((d) => [d.id, d]));

describe('dolls', () => {
  it('nobody has one before they did anything', () => expect(of([]).size).toBe(0));
  it('a game\'s doll comes with its badge, on the day the badge was reached, and looks better with each', () => {
    const some = of(Array.from({ length: 5 }, (_, i) => r(i)));
    expect(some.get('game:zip')).toMatchObject({ tier: 1, n: 45, next: 120, at: T0 + 3 * DAY });
    expect(of(Array.from({ length: 14 }, (_, i) => r(i))).get('game:zip')!.tier).toBe(2);
  });
  it('precision counts only clean ones from the third level up', () => {
    const list = [r(0), r(1), r(2), r(3), r(4, { difficulty: 2 }), r(5, { result: { solved: true, mistakes: 1, hintsUsed: 0 } }), r(6, { result: { solved: true, mistakes: 0, hintsUsed: 1 } })];
    expect(of(list).has('skill:clean')).toBe(false);
    expect(of([...list, r(7)]).get('skill:clean')).toMatchObject({ tier: 1, at: T0 + 7 * DAY });
  });
  it('all three of a day, a win over a friend, and a chapter to its end', () => {
    const day = (d: number) => ['zip', 'flow', 'wordle'].map((g, i) => r(d + i / 10, { gameId: g, seed: `daily:2027-01-0${d + 1}:${g}:3` }));
    expect(of([...day(0), ...day(1)]).has('skill:daily')).toBe(false);
    expect(of([...day(0), ...day(1), ...day(2)]).get('skill:daily')!.tier).toBe(1);
    expect(of([], { duels: [{ at: 5, won: true }, { at: 1, won: false }] }).get('skill:duel')).toMatchObject({ n: 1, at: 5, next: 10 });
    expect(of([], { passed: [STATIONS, STATIONS - 1, 0, 0, 0, 0] }).get('story:0')).toMatchObject({ kind: 'story' });
    expect(of([], { passed: [STATIONS, STATIONS - 1, 0, 0, 0, 0] }).has('story:1')).toBe(false);
  });
  it('a cup for each season that ended high enough', () => {
    expect(of([], { cups: [{ id: 'season:2027-01:3', at: 9 }, { id: 'heat:x', at: 1 }] }).get('season:2027-01')).toMatchObject({ kind: 'season', tier: 3, at: 9 });
  });
  it('the best week of a month, with its place', () => {
    const w = (key: string, league: number, to: number) => ({ key, heat: 500, league, to });
    const got = of([], { weeks: [w('2027-01-04', 0, 1), w('2027-01-11', 1, 2), w('2027-01-18', 2, 2), w('2027-02-01', 0, 0)], places: { '2027-01-11': [2, 3], '2027-01-18': [1, 3] } });
    expect(got.get('league:2027-01')!.week).toEqual({ key: '2027-01-18', league: 2, place: 1, of: 3 });
    expect(got.has('league:2027-02')).toBe(false);
  });
  it('those still to earn say how far along they are, and never count as earned', () => {
    const x: DollInput = { results: [r(0)], duels: [], passed: STORY.map((_, i) => (i ? 0 : 7)) }, all = allDolls(x, ['zip', 'flow'], '2027-01');
    expect(all).toHaveLength(2 + STORY.length + SKILL_DOLLS.length + 1 + SETS.length);
    expect(all.find((d) => d.id === 'game:zip')).toMatchObject({ tier: 0, n: 9, next: 30 });
    expect(all.find((d) => d.id === 'story:0')).toMatchObject({ tier: 0, n: 7, next: STATIONS });
    expect(all.every((d) => d.tier === 0)).toBe(true);
    expect(dollsOf(x)).toEqual([]);
  });
  it('every step of every kind is further than the one before', () => {
    for (const s of SKILL_DOLLS) expect([...s.at].sort((a, b) => a - b)).toEqual([...s.at]);
  });
});

describe('things for the room', () => {
  it('a capsule gives one of its rarity that is not owned, and nothing when there is none', () => {
    const all = new Set(ROOM_GOODS.map((g) => roomItem(g.kind, g.id)));
    for (const r of ['common', 'rare', 'epic', 'legendary'] as const) {
      expect(goodRarity(drawGood(r, new Set(), () => 0.99)!)).toBe(r);
      expect(drawGood(r, all, () => 0)).toBeNull();
    }
  });
});
