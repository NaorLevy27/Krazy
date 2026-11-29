import { describe, expect, it } from 'vitest';
import { MACHINES, PRIZES, ticketBalance, ticketsFor } from './arcade';

describe('arcade', () => {
  it('keeps plays cheap next to a day of puzzles (about 23 stars)', () => {
    for (const m of MACHINES) expect(m.price).toBeLessThanOrEqual(5);
  });

  it('pays tickets by score and never negative', () => {
    expect(ticketsFor('whack', 0)).toBe(0);
    expect(ticketsFor('whack', 31)).toBe(10);
    expect(ticketsFor('hockey', 3, true)).toBe(16);
    expect(ticketsFor('claw', 0, false)).toBe(1);
  });

  it('balances tickets won against prizes taken', () => {
    const l = { plays: { a: { m: 'whack' as const, score: 30, tickets: 10, at: 1 }, b: { m: 'hoops' as const, score: 8, tickets: 8, at: 2 } }, spent: { x: { prize: 'plush-bear', tickets: 15, at: 3 } } };
    expect(ticketBalance(l)).toBe(3);
  });

  it('has a prize on the counter from the first level', () => {
    expect(PRIZES.filter((p) => p.level === 1).length).toBeGreaterThan(2);
  });
});
