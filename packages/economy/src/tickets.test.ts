import { describe, expect, it } from 'vitest';
import { LEGEND } from './claw';
import { EVERY_TICKETS, prizeItemId } from './krazyks';
import { funItem, PERKS, perkItem, prizeFor, ticketsOf, tixItem, wonItem } from './tickets';

const buy = (...ids: string[]) => ids.map((itemId) => ({ itemId }));
describe('tickets', () => {
  it('come from machines and matches, and go at the counter', () => {
    const duels = [{ id: 'duel:1', why: 'won', base: 40 }, { id: 'duel:2', why: 'lost', base: 0 }, { id: 'free:x', why: 'won', base: 10 }];
    expect(ticketsOf(buy(funItem('wheel'), wonItem('wheel', 20), wonItem('pins', 150)), duels)).toBe(182);
    expect(ticketsOf(buy(wonItem('pins', 200), prizeItemId('s1', 2)), [])).toBe(200 - prizeFor(2));
    expect(ticketsOf(buy(wonItem('pins', 90), perkItem('flip')), [])).toBe(10);
  });
  it('things for the arcade take what they cost', () => expect(ticketsOf(buy(wonItem('pins', 90), tixItem(40, 'room:item:rug')), [])).toBe(50));
  it('what was bought with coins takes no tickets', () => {
    const paid = { itemId: perkItem('flip'), coins: 2_000 };
    expect(ticketsOf([...buy(wonItem('pins', 90)), paid], [])).toBe(90);
  });
  it('every ten different Krazyks pay once, and doubles don’t count', () => {
    const met = (n: number) => Array.from({ length: n }, (_, i) => `krazyk:s${1 + Math.floor(i / 7)}:${i % 7}`);
    expect(ticketsOf(buy(...met(9), ...met(9)), [])).toBe(0);
    expect(ticketsOf(buy(...met(20)), [])).toBe(2 * EVERY_TICKETS);
  });
  it('the rarer the dearer, and the legendary is never sold', () => {
    expect(prizeFor(5)).toBeGreaterThan(prizeFor(4));
    expect(prizeFor(6)).toBe(prizeFor(4));
    expect(prizeFor(LEGEND)).toBe(Infinity);
    expect(new Set(PERKS.map((p) => p.id)).size).toBe(PERKS.length);
  });
});
