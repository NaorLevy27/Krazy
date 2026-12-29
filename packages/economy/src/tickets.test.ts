import { describe, expect, it } from 'vitest';
import { LEGEND } from './claw';
import { prizeItemId } from './krazyks';
import { funItem, PERKS, perkItem, prizeFor, ticketsOf, wonItem } from './tickets';

const buy = (...ids: string[]) => ids.map((itemId) => ({ itemId }));
describe('tickets', () => {
  it('come from machines and matches, and go at the counter', () => {
    const duels = [{ id: 'duel:1', why: 'won', base: 40 }, { id: 'duel:2', why: 'lost', base: 0 }, { id: 'free:x', why: 'won', base: 10 }];
    expect(ticketsOf(buy(funItem('wheel'), wonItem('wheel', 20), wonItem('push', 150)), duels)).toBe(182);
    expect(ticketsOf(buy(wonItem('push', 150), prizeItemId('s1', 2), perkItem('flip')), [])).toBe(0);
    expect(ticketsOf(buy(wonItem('push', 150), prizeItemId('s1', 2)), [])).toBe(80);
  });
  it('a dearer hall is dearer at the counter too, and the legendary is never sold', () => {
    expect(prizeFor('s4', 5)).toBeGreaterThan(prizeFor('s1', 5));
    expect(prizeFor('s7', 5)).toBeGreaterThan(prizeFor('s4', 5));
    expect(prizeFor('s1', LEGEND)).toBe(Infinity);
    expect(new Set(PERKS.map((p) => p.id)).size).toBe(PERKS.length);
  });
});
