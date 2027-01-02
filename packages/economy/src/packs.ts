import { WEAR, type Rarity4, type WearItem } from './avatar';

/*
 * A pack: a few simple pieces for the character, for coins won in the games. Coins cannot be bought
 * with money, so neither can a pack. What is rare is never sold, in a pack or out of it: it comes
 * from the claw machine, and a little of it from the journey and the month's pass. Nothing that is
 * owned comes again.
 */

export interface Pack {
  readonly id: string;
  readonly name: string;
  readonly price: number;
  readonly count: number;
}

export const RARITIES: readonly Rarity4[] = ['common', 'rare', 'epic', 'legendary'];
export const RARITY_NAME: Readonly<Record<Rarity4, string>> = { common: 'רגיל', rare: 'נדיר', epic: 'אפי', legendary: 'אגדי' };

export const PACKS: readonly Pack[] = [{ id: 'small', name: 'חבילת בגדים', price: 2_000, count: 2 }];

export const PACK_PREFIX = 'pack:';

/** Sold: in the shop, in packs and at the counter. All the rest has to be won. */
export const isSimple = (w: WearItem) => !w.arcade && w.rarity === 'common';
/** What packs can still hold for someone. */
export const packPool = (owned: ReadonlySet<string>): WearItem[] => WEAR.filter((w) => isSimple(w) && !owned.has(w.id));
/** What can only be won. */
export const rarePool = (owned: ReadonlySet<string>): WearItem[] => WEAR.filter((w) => !w.arcade && !isSimple(w) && !owned.has(w.id));

/** One piece of a rarity, for a capsule: nothing owned, and the nearest rarity when that one is all owned, but never something simple. Null when everything is. */
export function openCapsule(rarity: WearItem['rarity'], owned: ReadonlySet<string>, rand: () => number): WearItem | null {
  const left = rarePool(owned), at = RARITIES.indexOf(rarity);
  for (const d of [0, 1, -1, 2, -2, 3, -3]) {
    const pool = left.filter((w) => w.rarity === RARITIES[at + d]);
    if (pool.length) return pool[Math.floor(rand() * pool.length) % pool.length]!;
  }
  return null;
}

/** What a pack holds: never something owned, never the same piece twice. Empty when everything is owned. */
export function openPack(pack: Pack, owned: ReadonlySet<string>, rand: () => number): WearItem[] {
  const left = packPool(owned), out: WearItem[] = [];
  while (out.length < pack.count && left.length) out.push(...left.splice(Math.floor(rand() * left.length) % left.length, 1));
  return out;
}
