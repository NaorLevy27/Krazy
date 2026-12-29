import { WEAR, type Rarity4, type WearItem } from './avatar';

/*
 * Packs: a few surprise pieces for the character, for coins won in the games. Coins cannot be
 * bought with money, so neither can a pack. Fair by rule: the odds are shown before buying,
 * nothing comes twice, and each pack has one place that is sure to be good.
 */

export interface Pack {
  readonly id: string;
  readonly name: string;
  readonly price: number;
  readonly count: number;
  /** Chance of each rarity in an ordinary place, percent. */
  readonly odds: Readonly<Record<Rarity4, number>>;
  /** The lowest rarity one of the pieces is sure to have. */
  readonly sure: Rarity4;
}

export const RARITIES: readonly Rarity4[] = ['common', 'rare', 'epic', 'legendary'];
export const RARITY_NAME: Readonly<Record<Rarity4, string>> = { common: 'רגיל', rare: 'נדיר', epic: 'אפי', legendary: 'אגדי' };

export const PACKS: readonly Pack[] = [
  { id: 'small', name: 'חבילה קטנה', price: 2_000, count: 2, odds: { common: 72, rare: 22, epic: 5, legendary: 1 }, sure: 'common' },
  { id: 'silver', name: 'חבילת כסף', price: 4_500, count: 3, odds: { common: 50, rare: 35, epic: 12, legendary: 3 }, sure: 'rare' },
  { id: 'gold', name: 'חבילת זהב', price: 11_000, count: 4, odds: { common: 20, rare: 45, epic: 25, legendary: 10 }, sure: 'epic' },
];

export const PACK_PREFIX = 'pack:';

/** What packs can still hold for someone. */
export const packPool = (owned: ReadonlySet<string>): WearItem[] => WEAR.filter((w) => !w.arcade && !owned.has(w.id));

/** One piece of a rarity, for a capsule: nothing owned, and the nearest rarity when that one is all owned. Null when everything is. */
export function openCapsule(rarity: WearItem['rarity'], owned: ReadonlySet<string>, rand: () => number): WearItem | null {
  const left = packPool(owned), at = RARITIES.indexOf(rarity);
  for (const d of [0, 1, -1, 2, -2, 3, -3]) {
    const pool = left.filter((w) => w.rarity === RARITIES[at + d]);
    if (pool.length) return pool[Math.floor(rand() * pool.length) % pool.length]!;
  }
  return null;
}

/**
 * What a pack holds: never something owned, never the same piece twice. A rarity with nothing
 * left gives way to the nearest one, the better one first. Empty when everything is owned.
 */
export function openPack(pack: Pack, owned: ReadonlySet<string>, rand: () => number): WearItem[] {
  const left = packPool(owned);
  const out: WearItem[] = [];
  const draw = (floor: number) => {
    const total = RARITIES.slice(floor).reduce((n, r) => n + pack.odds[r], 0);
    let roll = rand() * total;
    let want = RARITIES.length - 1;
    for (let i = floor; i < RARITIES.length; i++) {
      roll -= pack.odds[RARITIES[i]!];
      if (roll < 0) {
        want = i;
        break;
      }
    }
    const order = [want, ...[1, 2, 3].flatMap((d) => [want + d, want - d])].filter((i) => i >= 0 && i < RARITIES.length);
    for (const i of order) {
      const pool = left.filter((w) => w.rarity === RARITIES[i]);
      if (!pool.length) continue;
      const got = pool[Math.floor(rand() * pool.length) % pool.length]!;
      left.splice(left.indexOf(got), 1);
      out.push(got);
      return;
    }
  };
  for (let i = 0; i < pack.count - 1; i++) draw(0);
  draw(RARITIES.indexOf(pack.sure));
  // The best is opened last.
  return out.sort((a, b) => RARITIES.indexOf(a.rarity) - RARITIES.indexOf(b.rarity));
}
