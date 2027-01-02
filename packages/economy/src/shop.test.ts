import { describe, expect, it } from 'vitest';
import { wearById } from './avatar';
import { dayDeal, FIRST_BUY, priceOf, weekShelf } from './shop';
import { ticketsOf } from './tickets';

const D = 86_400_000, T0 = new Date(2027, 0, 3, 12).getTime();
describe('the shelf', () => {
  it('changes every week, the deal every day, both say a price, and neither ever has anything rare', () => {
    expect(weekShelf(T0)).toEqual(weekShelf(T0 + 6 * D));
    expect(weekShelf(T0)).not.toEqual(weekShelf(T0 + 7 * D));
    const deals = Array.from({ length: 60 }, (_, i) => dayDeal(T0 + i * D));
    expect(new Set(deals.map((d) => d.w.id)).size).toBeGreaterThan(40);
    for (const d of deals) expect(d.price / d.was).toBeCloseTo(0.6, 1), expect(d.w.rarity).toBe('common');
    for (let i = 0; i < 60; i++) {
      const s = weekShelf(T0 + i * 7 * D);
      expect(new Set(s.map((w) => w.id)).size).toBe(3);
      for (const w of s) expect(priceOf(w)).toBeGreaterThan(0), expect(w.rarity).toBe('common');
      expect(s.map((w) => w.id)).not.toContain(dayDeal(T0 + i * 7 * D).w.id);
    }
    expect(wearById(FIRST_BUY.id)!.rarity).toBe('common');
  });
  it('tickets from doubles of old packs still count', () => {
    expect(ticketsOf([{ itemId: 'won:double:40' }, { itemId: 'won:double:7' }], [])).toBe(47);
  });
});
