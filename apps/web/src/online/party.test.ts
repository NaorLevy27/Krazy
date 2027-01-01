import { describe, expect, it } from 'vitest';
import { startLocal, stepLocal } from './localParty';
import { outcomeIn, starsFor, table, type Party, type PartySeat } from './party';

const T = Date.parse('2026-12-30T18:00:00Z'), me = { name: 'אני', avatar: null };
const right = { base: 100, speed: 0, ms: 20_000, solved: true };
const seat = (n: number, base: number, x: Partial<PartySeat> = {}): PartySeat => ({ seat: n, id: String(n), name: String(n), avatar: null, bot: false, human: true, team: n % 2, ok: true, here: true, gone: false, rounds: [{ ...right, base, speed: 0 }], progress: 1, flames: null, flamesWas: null, ...x });
const party = (seats: PartySeat[], x: Partial<Party> = {}): Party => ({ ...startLocal(['zip'], [30_000], ['b'], 2, me, T).party, status: 'done', seats, ...x });

describe('a quick game with no net', () => {
  const start = () => startLocal(['zip', 'trivia'], [30_000, 40_000], ['a', 'b'], 2, me, T, () => 0.5);
  it('waits for the start, and the first to solve takes the round for both', () => {
    let l = stepLocal(start(), T + 3_000, { progress: 1, round: right });
    expect(l.party.seats[0]!.rounds).toHaveLength(0);
    l = stepLocal(l, T + 20_000, { progress: 1, round: right });
    expect(l.party.seats[0]!.rounds).toEqual([right]);
    expect(l.party.seats[1]!.rounds[0]).toMatchObject({ solved: false, cut: true });
    expect(l.party).toMatchObject({ round: 1, status: 'playing', draw: ['trivia'] });
  });
  it('the bot can be first too, and then my board stays as it was', () => {
    let l = start();
    for (let t = 7_000; t < 120_000 && !l.party.round; t += 500) l = stepLocal(l, T + t, { progress: 0.4 });
    expect(l.party.seats[1]!.rounds[0]!.solved).toBe(true);
    expect(l.party.seats[0]!.rounds[0]).toMatchObject({ solved: false, cut: true, at: 0.4 });
  });
  it('time runs out for whoever does nothing, and it always ends', () => {
    let l = start();
    for (let t = 0; t < 2_400_000 && l.party.status === 'playing'; t += 1_000) l = stepLocal(l, T + t, { progress: 0.5 });
    expect(l.party.status).toBe('done');
    expect(l.party.seats[0]!.rounds.every((r) => r.cut && r.at === 0.5)).toBe(true);
    expect(outcomeIn(l.party)).toBe('lost');
  });
});
describe('who won', () => {
  const games = (...rounds: number[][]) => rounds[0]!.map((_, n) => seat(n, 0, { rounds: rounds.map((r) => ({ ...right, base: r[n]!, solved: false, at: r[n]! / 100, ms: 1_000 * (n + 1) })) }));
  it('by rounds taken, with the same place for the same number', () => {
    const p = party(games([80, 100, 20], [100, 30, 0], [10, 50, 40]), { total: 3 });
    expect(table(p).map((l) => [l.key, l.wins, l.place])).toEqual([['1', 2, 1], ['0', 1, 2], ['2', 0, 3]]);
    expect(outcomeIn(p)).toBe('lost');
    expect(outcomeIn(party(games([100, 20], [20, 100]), { total: 2 }))).toBe('draw');
  });
  it('a round is a team’s when its best player took it', () => {
    const p = party(games([10, 60, 100, 30]), { teams: true, total: 1 });
    expect(table(p)[0]).toMatchObject({ mine: true, wins: 1, place: 1 });
    expect(outcomeIn(p)).toBe('won');
  });
  it('whoever left gets nothing, and in a ranked match whoever stayed has won', () => {
    expect(starsFor(party([seat(0, 100, { gone: true }), seat(1, 0)]))).toBe(0);
    expect(outcomeIn(party([seat(0, 0), seat(1, 100, { gone: true })], { mode: 'ranked' }))).toBe('won');
  });
});
