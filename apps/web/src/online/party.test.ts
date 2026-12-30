import { describe, expect, it } from 'vitest';
import { startLocal, stepLocal } from './localParty';
import { outcomeIn, starsFor, table, type Party, type PartySeat } from './party';

const T = Date.parse('2026-12-30T18:00:00Z'), me = { name: 'אני', avatar: null };
const right = { base: 100, speed: 40, ms: 20_000, solved: true };
const seat = (n: number, base: number, x: Partial<PartySeat> = {}): PartySeat => ({ seat: n, id: String(n), name: String(n), avatar: null, bot: false, human: true, team: n % 2, ok: true, here: true, gone: false, rounds: [{ ...right, base, speed: 0 }], progress: 1, flames: null, flamesWas: null, ...x });
const party = (seats: PartySeat[], x: Partial<Party> = {}): Party => ({ ...startLocal(['zip'], [30_000], ['b'], 2, me, T).party, status: 'done', seats, ...x });

describe('a quick game with no net', () => {
  const start = () => startLocal(['zip', 'trivia'], [30_000, 40_000], ['a', 'b'], 2, me, T, () => 0.5);
  it('waits for the start, takes my round, waits for the bot, and goes on to the next', () => {
    let l = stepLocal(start(), T + 3_000, { progress: 1, round: right });
    expect(l.party.seats[0]!.rounds).toHaveLength(0);
    l = stepLocal(l, T + 20_000, { progress: 1, round: right });
    expect(l.party.seats[0]!.rounds).toEqual([right]);
    expect(l.party.seats[1]!.progress).toBeGreaterThan(0);
    l = stepLocal(l, T + 60_000);
    expect(l.party).toMatchObject({ round: 1, status: 'playing' });
    expect(l.party.seats[0]!.rounds).toHaveLength(1);
  });
  it('time runs out for whoever does nothing, and it always ends', () => {
    let l = start();
    for (let t = 0; t < 400_000 && l.party.status === 'playing'; t += 1_000) l = stepLocal(l, T + t, { progress: 0.5 });
    expect(l.party.status).toBe('done');
    expect(l.party.seats[0]!.rounds.every((r) => r.cut && r.base === 25)).toBe(true);
    expect(outcomeIn(l.party)).toBe('lost');
  });
});
describe('who won', () => {
  it('by points, with the same place for the same points', () => {
    const p = party([seat(0, 80), seat(1, 100), seat(2, 80), seat(3, 20)]);
    expect(table(p).map((l) => [l.key, l.place])).toEqual([['1', 1], ['0', 2], ['2', 2], ['3', 4]]);
    expect(outcomeIn(p)).toBe('lost');
    expect(outcomeIn(party([seat(0, 100), seat(1, 100)]))).toBe('draw');
  });
  it('a team wins together, and its weaker player too', () => {
    const p = party([seat(0, 10), seat(1, 60), seat(2, 100), seat(3, 30)], { teams: true });
    expect(table(p)[0]).toMatchObject({ mine: true, points: 110, place: 1 });
    expect(outcomeIn(p)).toBe('won');
  });
  it('whoever left gets nothing, and in a ranked match whoever stayed has won', () => {
    expect(starsFor(party([seat(0, 100, { gone: true }), seat(1, 0)]))).toBe(0);
    expect(outcomeIn(party([seat(0, 0), seat(1, 100, { gone: true })], { mode: 'ranked' }))).toBe('won');
  });
});
