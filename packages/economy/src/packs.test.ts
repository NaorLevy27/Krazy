import { describe, expect, it } from 'vitest';
import { cleanAvatar, DEFAULT_AVATAR, wardrobe, WEAR } from './avatar';
import { openCapsule, openPack, packPool, PACKS, rarePool } from './packs';

const rng = (s: number) => () => ((s = (s * 48271) % 2147483647) / 2147483647);

describe('packs', () => {
  it('keeps its word: as many as it says, no repeats, nothing owned and nothing rare', () => {
    const owned = wardrobe([{ itemId: 'wear:cat' }]);
    for (const p of PACKS)
      for (let s = 1; s < 400; s++) {
        const got = openPack(p, owned, rng(s));
        expect(got).toHaveLength(p.count);
        expect(new Set(got.map((g) => g.id)).size).toBe(p.count);
        expect(got.some((g) => owned.has(g.id) || g.rarity !== 'common')).toBe(false);
      }
  });
  it('can be opened until everything simple is owned, and then holds nothing', () => {
    const owned = wardrobe([]);
    let guard = 0;
    while (packPool(owned).length && guard++ < 500) openPack(PACKS[0]!, owned, rng(guard)).forEach((w) => owned.add(w.id));
    expect(packPool(owned)).toHaveLength(0);
    expect(openPack(PACKS[0]!, owned, rng(1))).toEqual([]);
  });
  it('a capsule never holds something simple, and nothing once all of it is owned', () => {
    for (let s = 1; s < 300; s++) expect(openCapsule('rare', new Set(), rng(s))!.rarity).toBe('rare');
    const rares = new Set(rarePool(new Set()).map((w) => w.id));
    expect(openCapsule('rare', rares, rng(1))).toBeNull();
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
