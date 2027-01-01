import { RARITIES, openCapsule } from './packs';
import { WEAR, type Rarity4, type WearItem } from './avatar';
import { drawGood, type RoomGood } from './dolls';

/*
 * What a box of the claw holds: something to wear, something for the arcade, or coins. The odds
 * are written on the machine. Nothing that is owned comes again; where a rarity has nothing new
 * left, coins come instead.
 */
export const BOX_ODDS: Readonly<Record<Rarity4, number>> = { common: 52, rare: 30, epic: 14, legendary: 4 };
export const BOX_KIND: Readonly<Record<'wear' | 'piece' | 'coins', number>> = { wear: 50, piece: 30, coins: 20 };
export const BOX_COINS: Readonly<Record<Rarity4, number>> = { common: 250, rare: 500, epic: 1_000, legendary: 3_000 };
/** The golden box: something legendary, or this when all of it is owned. */
export const GOLD_COINS = 8_000;
export interface Loot {
  readonly rarity: Rarity4;
  readonly wear: WearItem | null;
  readonly piece: RoomGood | null;
  readonly coins: number;
}
function roll<K extends string>(odds: Readonly<Record<K, number>>, rand: () => number): K {
  const all = Object.keys(odds) as K[];
  let x = rand() * all.reduce((n, k) => n + odds[k], 0);
  return all.find((k) => (x -= odds[k]) < 0) ?? all[0]!;
}
/** Clothes that are found and not only earned, of one rarity. */
const wearOf = (rarity: Rarity4, owned: ReadonlySet<string>, rand: () => number): WearItem | null => {
  const pool = WEAR.filter((w) => !w.arcade && w.rarity === rarity && !owned.has(w.id));
  return pool[Math.floor(rand() * pool.length)] ?? null;
};
/** `owned`: wear ids; `things`: item ids of what the arcade has. */
export function openLoot(owned: ReadonlySet<string>, things: ReadonlySet<string>, rand: () => number): Loot {
  const rarity = roll(BOX_ODDS, rand), kind = roll(BOX_KIND, rand), none = { rarity, wear: null, piece: null, coins: 0 };
  const wear = kind === 'wear' ? wearOf(rarity, owned, rand) : null, piece = kind === 'piece' ? drawGood(rarity, things, rand) : null;
  return wear ? { ...none, wear } : piece ? { ...none, piece } : { ...none, coins: BOX_COINS[rarity] };
}
export function openGold(owned: ReadonlySet<string>, things: ReadonlySet<string>, rand: () => number): Loot {
  const none = { rarity: 'legendary' as const, wear: null, piece: null, coins: 0 }, wear = wearOf('legendary', owned, rand), piece = wear ? null : drawGood('legendary', things, rand);
  return wear ? { ...none, wear } : piece ? { ...none, piece } : { ...none, coins: GOLD_COINS };
}
/** The colour of a capsule says how rare what is in it is, so it goes to the nearest rarity before coins. */
export function openBall(rarity: Rarity4, owned: ReadonlySet<string>, rand: () => number): Loot {
  const wear = openCapsule(rarity, owned, rand);
  return { rarity: wear?.rarity ?? rarity, wear, piece: null, coins: wear ? 0 : BOX_COINS[rarity] };
}

/** At the counter, in tickets: exactly what was picked. */
export const WEAR_TICKETS: Readonly<Record<Rarity4, number>> = { common: 50, rare: 130, epic: 320, legendary: 800 };
/** What the counter has to wear, the cheapest first. */
export const counterWear = (owned: ReadonlySet<string>): readonly WearItem[] => WEAR.filter((w) => !w.arcade && !owned.has(w.id)).sort((a, b) => RARITIES.indexOf(a.rarity) - RARITIES.indexOf(b.rarity));

/** A newcomer's companion: one of these, once, for nothing. */
export const STARTERS: readonly string[] = ['s1:0', 's2:1', 's3:0', 's4:1', 's5:0', 's6:1'];
