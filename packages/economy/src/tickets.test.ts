import { describe, expect, it } from 'vitest';
import { LEGEND } from './claw';
import { EVERY_COINS, prizeItemId } from './krazyks';
import { coinsSpent } from './coins';
import { COINS_PER_TICKET, PERKS, perkItem, prizeFor, ticketCoins, TICKETS_UNTIL } from './tickets';

const buy = (...ids: string[]) => ids.map((itemId) => ({ itemId, price: 0, coins: 0 }));
describe('the tickets of old', () => {
  it('are worth their coins, less what the counter took for them', () => {
    const at = TICKETS_UNTIL - 1, duels = [{ id: 'duel:1', why: 'won', base: 40, at }, { id: 'duel:2', why: 'lost', base: 0, at }, { id: 'free:x', why: 'won', base: 10, at }, { id: 'duel:3', why: 'won', base: 40, at: TICKETS_UNTIL }];
    expect(ticketCoins(buy('won:wheel:20', 'won:pins:150'), duels)).toBe(182 * COINS_PER_TICKET);
    expect(ticketCoins(buy('won:pins:200', prizeItemId('s1', 2)), [])).toBe(200 * COINS_PER_TICKET - prizeFor(2));
    expect(ticketCoins(buy('won:pins:90', perkItem('flip')), [])).toBe(10 * COINS_PER_TICKET);
  });
  it('what is bought with coins is paid for once', () => {
    const all = [...buy('won:pins:200'), { itemId: perkItem('flip'), price: 0, coins: 2_000 }];
    expect(ticketCoins(all, []) - coinsSpent(all)).toBe(200 * COINS_PER_TICKET - 2_000);
  });
  it('every ten different Krazyks pay once, and doubles don’t count', () => {
    const met = (n: number) => Array.from({ length: n }, (_, i) => `krazyk:s${1 + Math.floor(i / 7)}:${i % 7}`);
    expect(ticketCoins(buy(...met(9), ...met(9)), [])).toBe(0);
    expect(ticketCoins(buy(...met(20)), [])).toBe(2 * EVERY_COINS);
  });
  it('the rarer the dearer, and the legendary is never sold', () => {
    expect(prizeFor(5)).toBeGreaterThan(prizeFor(4));
    expect(prizeFor(6)).toBe(prizeFor(4));
    expect(prizeFor(LEGEND)).toBe(Infinity);
    expect(new Set(PERKS.map((p) => p.id)).size).toBe(PERKS.length);
  });
});
