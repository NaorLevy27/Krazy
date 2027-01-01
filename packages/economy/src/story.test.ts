import { describe, expect, it } from 'vitest';
import { HEAT_PLAYERS, simulateHeat } from './heatSim';
import { krazykAt, readKrazyk } from './krazyks';
import { STORY, chapterFriend, readStory, reached, skipItem, STATIONS, stationLevel, storyBonus, storyPrizes, storySeed, storyState } from './story';
import { GROUPS, type TourResult } from './tour';

const no = new Set<string>();
const win = (c: number, s: number, x: Partial<TourResult> = {}, v = 0): TourResult => ({ gameId: STORY[c]!.stations[s]!.game, seed: storySeed(c, s, 2, v), difficulty: 2, rating: 3, finishedAt: 1, result: { solved: true, hintsUsed: 0 }, ...x });
const chapter = (c: number) => Array.from({ length: STATIONS }, (_, s) => win(c, s));

describe('the journey', () => {
  it('six chapters of ten, each opening later, never a game twice in one, of every kind of game', () => {
    const ids = new Set<string>(GROUPS.flatMap((g) => g.games));
    expect(STORY).toHaveLength(6);
    STORY.forEach((c, i) => {
      expect(c.stations).toHaveLength(STATIONS);
      expect(new Set(c.stations.map((s) => s.game)).size, c.name).toBe(STATIONS);
      for (const s of c.stations) expect(ids.has(s.game), s.game).toBe(true);
      if (i) expect(c.heat).toBeGreaterThan(STORY[i - 1]!.heat);
      expect(krazykAt(readKrazyk(chapterFriend(i))!.series, readKrazyk(chapterFriend(i))!.i).name).toBeTruthy();
      expect(storyPrizes(i, STATIONS - 1).some((p) => p.kind === 'capsule')).toBe(true);
    });
  });
  it('stations open one after another, and a chapter with heat', () => {
    expect(storyState([], no, no, 1)).toMatchObject({ next: { chapter: 0, station: 0 }, waits: null });
    expect(storyState([win(0, 0), win(0, 1), win(0, 3)], no, no, 1)).toMatchObject({ next: { chapter: 0, station: 2 }, owed: [{ chapter: 0, station: 0 }, { chapter: 0, station: 1 }] });
    expect(storyState(chapter(0), no, no, 4)).toMatchObject({ next: null, waits: 1, over: false });
    expect(storyState(chapter(0), no, no, 5)).toMatchObject({ next: { chapter: 1, station: 0 }, waits: null });
    expect(storyState(STORY.flatMap((_, c) => chapter(c)), no, no, 38)).toMatchObject({ over: true, next: null, waits: null });
  });
  it('a goal that was missed is a try, and a skip goes on without a prize', () => {
    const at = STORY[0]!.stations.findIndex((s) => s.goal === 'two');
    const before = Array.from({ length: at }, (_, s) => win(0, s)), weak = [0, 1].map((v) => win(0, at, { rating: 1 }, v));
    expect(storyState([...before, ...weak], no, no, 1)).toMatchObject({ next: { chapter: 0, station: at }, tries: 2 });
    const s = storyState([...before, ...weak], new Set([skipItem(0, at)]), no, 1);
    expect(s.next).toEqual({ chapter: 0, station: at + 1 });
    expect(s.owed).toHaveLength(at);
    expect(storyState(before, no, new Set([storyBonus(0, 0)]), 1).owed).toHaveLength(at - 1);
  });
  it('goals, seeds and levels', () => {
    const r = (rating: number, hintsUsed = 0, solved = true) => ({ rating, result: { solved, hintsUsed } });
    expect([reached('solve', r(1, 3)), reached('two', r(1)), reached('two', r(2)), reached('three', r(2)), reached('clean', r(3, 1)), reached('clean', r(1)), reached('solve', r(3, 0, false))]).toEqual([true, false, true, false, false, true, false]);
    expect(readStory(storySeed(2, 9, 3, 4))).toEqual({ chapter: 2, station: 9, level: 3, variant: 4 });
    expect(readStory('story:7:0:1:0')).toBeNull();
    expect(stationLevel(0, 0, 1)).toBe(1);
    expect(stationLevel(0, 0, 40)).toBe(2);
  });
  it('heat opens the chapters at a pace that can be walked', () => {
    const days = HEAT_PLAYERS.map((p) => ({ who: p.name, ...Object.fromEntries(STORY.map((c, i) => [`פרק ${i + 1}`, simulateHeat(p, 's', 120).reached[c.heat] ?? null])) }));
    console.table(days);
    expect(simulateHeat(HEAT_PLAYERS[0]!, 's', 120).reached[STORY[2]!.heat]).toBeLessThanOrEqual(45);
    expect(simulateHeat(HEAT_PLAYERS[1]!, 's', 120).reached[STORY[5]!.heat]).toBeLessThanOrEqual(90);
  });
});
