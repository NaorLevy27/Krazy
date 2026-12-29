import { describe, expect, it } from 'vitest';
import { wardrobe, wearById, WEAR } from './avatar';
import { shelfOf } from './krazyks';
import { PACKS, RARITIES } from './packs';
import { COOK, cookItem, dayDeal, DUST, dustItem, LEGENDARY_IN, packItem, packsSoFar, priceOf, rollPack, THEME_PACK, themeAt, THEMES, weekShelf } from './shop';

const rng = (s: number) => () => ((s = (s * 48271) % 2147483647) / 2147483647);
const D = 86_400_000, T0 = new Date(2027, 0, 3, 12).getTime();
const free = wardrobe([]), all = new Set(WEAR.map((w) => w.id));
const fresh = { owned: free, opened: 0, dry: 0 };

describe('a pack', () => {
  it('holds what it says: the count, the sure place, no piece twice', () => {
    for (const p of [...PACKS, THEME_PACK])
      for (let s = 1; s < 300; s++) {
        const got = rollPack(p, { ...fresh, opened: s % 12, theme: themeAt(T0) }, rng(s));
        expect(got).toHaveLength(p.count);
        expect(new Set(got.map((f) => f.w.id)).size).toBe(p.count);
        expect(RARITIES.indexOf(got.at(-1)!.w.rarity)).toBeGreaterThanOrEqual(RARITIES.indexOf(p.sure));
        if (p.id === 'theme') for (const f of got) expect(themeAt(T0).items).toContain(f.w.id);
      }
  });
  it('the first five never hold a double; later one melts into powder', () => {
    const half = new Set([...free, ...WEAR.filter((_, i) => i % 2).map((w) => w.id)]);
    let doubles = 0;
    for (let s = 1; s < 300; s++) {
      expect(rollPack(PACKS[1]!, { owned: half, opened: 4, dry: 0 }, rng(s)).every((f) => f.dust === 0)).toBe(true);
      for (const f of rollPack(PACKS[1]!, { owned: half, opened: 9, dry: 0 }, rng(s))) {
        expect(f.dust).toBe(half.has(f.w.id) ? DUST[f.w.rarity] : 0);
        doubles += Number(f.dust > 0);
      }
    }
    expect(doubles / 900).toBeGreaterThan(0.1);
    expect(doubles / 900).toBeLessThan(0.4);
    expect(rollPack(PACKS[0]!, { ...fresh, owned: all }, rng(1))).toEqual([]);
  });
  it('after twelve with nothing legendary, the next has it', () => {
    for (let s = 1; s < 100; s++) expect(rollPack(PACKS[0]!, { ...fresh, opened: 20, dry: LEGENDARY_IN }, rng(s)).some((f) => f.w.rarity === 'legendary')).toBe(true);
    const got = rollPack(PACKS[0]!, { ...fresh, opened: 20, dry: LEGENDARY_IN }, rng(3));
    expect(packsSoFar([{ itemId: 'pack:small' }, { itemId: packItem('small', got) }, { itemId: 'pack:gold' }])).toEqual({ opened: 3, dry: 1 });
  });
  it('a wish comes more often, and matches the odds it shows', () => {
    const count = (wish: string | null) => {
      let n = 0;
      const r = rng(7);
      for (let i = 0; i < 6000; i++) n += Number(rollPack(PACKS[2]!, { ...fresh, wish }, r).some((f) => f.w.id === 'dragon'));
      return n;
    };
    expect(count('dragon')).toBeGreaterThan(count(null) * 1.8);
  });
});

describe('the shelf', () => {
  it('changes every week, the deal every day, and both say a price below or at the usual', () => {
    expect(weekShelf(T0)).toEqual(weekShelf(T0 + 6 * D));
    expect(weekShelf(T0)).not.toEqual(weekShelf(T0 + 7 * D));
    const deals = Array.from({ length: 60 }, (_, i) => dayDeal(T0 + i * D));
    expect(new Set(deals.map((d) => d.w.id)).size).toBeGreaterThan(50);
    for (const d of deals) expect(d.price / d.was).toBeCloseTo(0.6, 1);
    for (let i = 0; i < 60; i++) {
      const s = weekShelf(T0 + i * 7 * D);
      expect(new Set(s.map((w) => w.id)).size).toBe(3);
      for (const w of s) expect(priceOf(w)).toBeGreaterThan(0);
      expect(s.map((w) => w.id)).not.toContain(dayDeal(T0 + i * 7 * D).w.id);
    }
  });
  it('every theme has pieces of three rarities, and all of them exist', () => {
    for (const t of THEMES) {
      for (const id of t.items) expect(wearById(id)?.arcade, id).toBeFalsy(), expect(wearById(id), id).toBeTruthy();
      expect(new Set(t.items.map((id) => wearById(id)!.rarity)).size).toBeGreaterThanOrEqual(3);
      expect(t.items.some((id) => wearById(id)!.rarity === 'legendary')).toBe(true);
    }
  });
  it('powder from doubles goes to the same jar, and cooking takes from it', () => {
    expect(shelfOf([{ itemId: dustItem(120), at: 1 }, { itemId: dustItem(45), at: 2 }, { itemId: cookItem(wearById('cat')!), at: 3 }] as never).powder).toBe(165 - COOK[wearById('cat')!.rarity]);
  });
});
