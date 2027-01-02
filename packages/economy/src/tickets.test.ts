import { describe, expect, it } from 'vitest';
import { funItem, GAME_TICKETS_FROM, gameTickets, PERKS, perkItem, ticketsOf, tixItem, wonItem } from './tickets';

const buy = (...ids: string[]) => ids.map((itemId) => ({ itemId }));
describe('tickets', () => {
  it('come from machines and matches, and go at the counter', () => {
    const duels = [{ id: 'duel:1', why: 'won', base: 40 }, { id: 'duel:2', why: 'lost', base: 0 }, { id: 'free:x', why: 'won', base: 10 }];
    expect(ticketsOf(buy(funItem('wheel'), wonItem('wheel', 20), wonItem('pins', 150)), duels)).toBe(182);
    expect(ticketsOf(buy(wonItem('pins', 200), 'prize:s1:2'), [])).toBe(50);
    expect(ticketsOf(buy(wonItem('pins', 200), wonItem('pins', 200), perkItem('fireworks')), [])).toBe(400 - PERKS.find((p) => p.id === 'fireworks')!.tickets);
  });
  it('things for the arcade take what they cost', () => expect(ticketsOf(buy(wonItem('pins', 90), tixItem(40, 'room:item:rug')), [])).toBe(50));
  it('what was bought with coins takes no tickets', () => {
    const paid = { itemId: perkItem('flip'), coins: 2_000 };
    expect(ticketsOf([...buy(wonItem('pins', 90)), paid], [])).toBe(90);
  });
  it('what the old collection paid still counts: every ten different ones, once', () => {
    const met = (n: number) => Array.from({ length: n }, (_, i) => `krazyk:s${1 + Math.floor(i / 7)}:${i % 7}`);
    expect(ticketsOf(buy(...met(9), ...met(9)), [])).toBe(0);
    expect(ticketsOf(buy(...met(20)), [])).toBe(120);
  });
  it('a little comes from every finished game, up to a day’s fill, and only since it began', () => {
    const at = GAME_TICKETS_FROM + 60_000, play = (finishedAt: number, solved = true, timeMs = 60_000) => ({ finishedAt, result: { solved, timeMs } });
    expect(gameTickets([play(at), play(at, false), play(at, false, 3_000)])).toBe(3);
    expect(gameTickets(Array.from({ length: 30 }, (_, i) => play(at + i)))).toBe(12);
    expect(gameTickets([play(GAME_TICKETS_FROM - 1)])).toBe(0);
  });
  it('a match in a room or with a friend pays like any other, and practice against a bot does not', () => {
    const e = (id: string, rival: string) => ({ id, why: 'won', base: 40, rival });
    expect(ticketsOf([], [e('party:1', 'u1'), e('duel:2', 'u1'), e('party:local-3', 'bot')])).toBe(24);
  });
});
