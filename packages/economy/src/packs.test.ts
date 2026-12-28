import { describe, expect, it } from 'vitest';
import { cleanAvatar, DEFAULT_AVATAR, wardrobe, WEAR } from './avatar';
import { openPack, packPool, PACKS, RARITIES } from './packs';

const rng = (s: number) => () => ((s = (s * 48271) % 2147483647) / 2147483647);
const rank = (r: string) => RARITIES.indexOf(r as never);

describe('packs', () => {
  it('shows odds that add up, and dearer packs are better', () => {
    for (const p of PACKS) expect(Object.values(p.odds).reduce((a, b) => a + b)).toBe(100);
    for (let i = 1; i < PACKS.length; i++) expect(PACKS[i]!.odds.legendary).toBeGreaterThan(PACKS[i - 1]!.odds.legendary);
  });
  it('keeps its word: the sure place, no repeats, nothing owned', () => {
    const owned = wardrobe([{ itemId: 'wear:cat' }]);
    for (const p of PACKS)
      for (let s = 1; s < 400; s++) {
        const got = openPack(p, owned, rng(s));
        expect(got).toHaveLength(p.count);
        expect(new Set(got.map((g) => g.id)).size).toBe(p.count);
        expect(got.some((g) => owned.has(g.id))).toBe(false);
        expect(rank(got[got.length - 1]!.rarity)).toBeGreaterThanOrEqual(rank(p.sure));
      }
  });
  it('matches the odds it shows', () => {
    const p = PACKS[1]!;
    const n = 20_000;
    const seen: Record<string, number> = { common: 0, rare: 0, epic: 0, legendary: 0 };
    const r = rng(5);
    const free = wardrobe([]);
    // An ordinary place alone: a pack whose sure place is ordinary too.
    for (let i = 0; i < n; i++) seen[openPack({ ...p, count: 1, sure: 'common' }, free, r)[0]!.rarity]!++;
    for (const k of RARITIES) expect((seen[k]! / n) * 100).toBeCloseTo(p.odds[k], -0.5);
  });
  it('can be opened until everything is owned, and then holds nothing', () => {
    const owned = wardrobe([]);
    let guard = 0;
    while (packPool(owned).length && guard++ < 500) openPack(PACKS[2]!, owned, rng(guard)).forEach((w) => owned.add(w.id));
    expect(packPool(owned)).toHaveLength(0);
    expect(openPack(PACKS[0]!, owned, rng(1))).toEqual([]);
  });
});

describe('the wardrobe', () => {
  it('has one piece per id, and packs hold only what the shop does not sell for nothing', () => {
    expect(new Set(WEAR.map((w) => w.id)).size).toBe(WEAR.length);
    for (const w of WEAR) if (w.pack) expect(wardrobe([]).has(w.id)).toBe(false);
  });
  it('dresses an older save, and drops what is not owned', () => {
    const old = { hair: 'bun', hairColor: '#76564E', skin: '#F7DCC9', top: 'hoodie', hat: 'crown', glasses: null, extra: null };
    expect(cleanAvatar(old, wardrobe([{ itemId: 'wear:hoodie' }]))).toEqual({ ...DEFAULT_AVATAR, hair: 'bun', top: 'hoodie' });
    expect(cleanAvatar({ skin: 'url(x)', eyes: 'nope' }, new Set()).skin).toBe(DEFAULT_AVATAR.skin);
  });
});
