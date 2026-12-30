import { describe, expect, it } from 'vitest';
import { wearById } from './avatar';
import { LEAGUES, leagueOf, leaguePrizes, nextLeague, placesOf } from './league';
import { HEAT_PLAYERS, simulateHeat } from './heatSim';

const DAY = 86_400_000, MON = new Date(2027, 0, 4, 12).getTime();
const weeks = (...heat: number[]) => heat.flatMap((points, i) => (points ? [{ at: MON + i * 7 * DAY, points }] : []));
describe('the league', () => {
  it('a good week moves up, a weak one down, a week away changes nothing', () => {
    const at = (...h: number[]) => leagueOf(weeks(...h), MON + h.length * 7 * DAY).league;
    expect(at()).toBe(0);
    expect(at(150)).toBe(1);
    expect(at(150, 10)).toBe(0);
    expect(at(150, 0, 0, 0)).toBe(1);
    expect(at(150, 400, 800, 1_400, 9_999)).toBe(4);
    expect(at(1)).toBe(0);
  });
  it('the week that is on counts only when it ends', () => {
    expect(leagueOf(weeks(500), MON + DAY)).toMatchObject({ league: 0, heat: 500, weeks: [] });
  });
  it('someone who plays the same every week finds a league and stays in it or near it', () => {
    for (const p of HEAT_PLAYERS) {
      const day = simulateHeat(p, 'a').perDay, week = [0, 1, 2, 3].map((w) => day.slice(w * 7, w * 7 + 7).reduce((a, b) => a + b, 0));
      const avg = week.reduce((a, b) => a + b, 0) / 4;
      let l = 0;
      const seen = Array.from({ length: 30 }, (_, i) => (l = nextLeague(l, week[i % 4]!))).slice(12);
      expect(Math.max(...seen) - Math.min(...seen), `${p.name} ${avg}`).toBeLessThanOrEqual(1);
    }
    for (const l of LEAGUES) expect(l.up === null || l.stay < l.up).toBe(true);
  });
  it('places, with ties sharing one', () => {
    const rows = [['me', 5], ['a', 9], ['b', 5]].map(([id, heat]) => ({ id: id as string, week: '2027-01-04', heat: heat as number }));
    expect(placesOf(rows, 'me', MON + 7 * DAY)).toEqual({ '2027-01-04': [2, 3] });
    expect(placesOf(rows, 'me', MON)).toEqual({});
  });
});
describe('what a league gives', () => {
  it('one prize for each league ever reached, none for the first, and a fall takes nothing back', () => {
    const at = (...h: number[]) => leaguePrizes(leagueOf(weeks(...h), MON + h.length * 7 * DAY).weeks);
    expect(at(10)).toEqual([]);
    expect(at(150, 400, 10)).toEqual(['league-silver', 'league-gold']);
    for (const l of LEAGUES) if (l.prize) expect(wearById(l.prize)?.arcade, l.name).toBe(true);
  });
});
