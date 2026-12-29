import { describe, expect, it } from 'vitest';
import { wearById } from './avatar';
import { simulateHeat, HEAT_PLAYERS } from './heatSim';
import { MASTERY, masteries, masteryOf } from './mastery';
import { PASS_DAYS, PASS_STEP, PASS_STEPS, passAt, passBonus, passDaysLeft, passPrize, passStart, passState, passTasks, passTheme, TASK_POINTS } from './pass';

const none = { results: [], duels: [], counts: () => true };
const D = 86_400_000;

describe('the season’s pass', () => {
  it('begins on a fixed day, and lasts four weeks', () => {
    expect(passAt(passStart(1))).toBe(1);
    expect(passAt(passStart(2) - 1)).toBe(1);
    expect(passAt(passStart(2))).toBe(2);
    expect(passDaysLeft(passStart(1))).toBe(PASS_DAYS);
    expect(passDaysLeft(passStart(2) - 1)).toBe(1);
  });
  it('every step gives something in both rows, and its own pieces are nowhere else', () => {
    for (let s = 1; s <= 4; s++) {
      for (let n = 1; n <= PASS_STEPS; n++) for (const row of ['free', 'gold'] as const) expect(passPrize(s, n, row)).toBeTruthy();
      expect(wearById(passTheme(s).mid)?.arcade && wearById(passTheme(s).last)?.arcade).toBe(true);
    }
  });
  it('three tasks a week, of different games, and others the week after', () => {
    for (let s = 1; s < 6; s++)
      for (let w = 0; w < 4; w++) {
        const t = passTasks(s, w);
        expect(t).toHaveLength(3);
        expect(t).toEqual(passTasks(s, w));
        const games = t.flatMap((x) => (x.kind === 'solve' ? [x.game] : []));
        expect(new Set(games).size).toBe(2);
      }
    expect(passTasks(1, 0)).not.toEqual(passTasks(1, 1));
  });
  it('heat moves it, only of its own weeks; a task adds once; gold opens the second row, also for steps passed', () => {
    const at = passStart(1) + D, heat = [{ at: at - 5 * D, points: 999 }, { at, points: PASS_STEP * 2 + 10 }];
    const s = passState(1, heat, none, new Set([passBonus(1, 'free', 1)]), false, at);
    expect(s).toMatchObject({ step: 2, points: 410 });
    expect(s.open).toEqual([{ row: 'free', step: 2 }]);
    expect(passState(1, heat, none, new Set(), true, at).open).toHaveLength(4);
    const t = passTasks(1, 0)[0]!;
    if (t.kind !== 'solve') throw new Error('a game first');
    const results = Array.from({ length: 5 }, (_, i) => ({ gameId: t.game, seed: `free:${i}`, difficulty: 5, rating: 3, finishedAt: at + i, result: { solved: true } }));
    expect(passState(1, [], { ...none, results }, new Set(), false, at + 9).points).toBe(TASK_POINTS);
    // The season after, it still stands.
    expect(passState(1, heat, { ...none, results }, new Set(), false, passStart(2) + D).points).toBe(410 + TASK_POINTS);
  });
  it('a regular player finishes it in the season without the tasks or nearly, a casual one gets part of the way', () => {
    const steps = HEAT_PLAYERS.map((p) => Math.min(PASS_STEPS, Math.floor([1, 2, 3, 4, 5].reduce((n, i) => n + simulateHeat(p, `s${i}`, 28).total, 0) / 5 / PASS_STEP)));
    console.log('steps in a season without tasks', steps);
    expect(steps[0]).toBeGreaterThanOrEqual(3);
    expect(steps[1]).toBeGreaterThanOrEqual(14);
    expect(steps[2]).toBe(PASS_STEPS);
  });
});

describe('mastery', () => {
  it('climbs with stars, and only of solved puzzles of that game', () => {
    const r = (gameId: string, stars: number, solved = true) => ({ gameId, stars, result: { solved } });
    const m = masteries([r('zip', 15), r('zip', 15), r('zip', 90, false), r('wordle', 3)]);
    expect(m.get('zip')).toMatchObject({ points: 30, rank: 1 });
    expect(m.get('wordle')).toMatchObject({ rank: 0, step: null });
    expect(masteryOf(5_000)).toMatchObject({ rank: MASTERY.length, next: null });
  });
});
