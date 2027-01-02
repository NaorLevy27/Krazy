import { packPool } from './packs';
import { WEAR, type Rarity4, type WearItem } from './avatar';
import { drawGood, type RoomGood } from './dolls';

/*
 * What a box of the claw holds: coins, or something rare, to wear or for the arcade. What is simple
 * is in the shop and never here. The odds are written on the machine. Nothing that is owned comes
 * again; with nothing new left of a rarity, coins come instead.
 */
/** 'common' is a box of coins. */
export const BOX_ODDS: Readonly<Record<Rarity4, number>> = { common: 72, rare: 20, epic: 6, legendary: 2 };
/** Of what is not coins: to wear, or for the arcade. */
export const BOX_KIND: Readonly<Record<'wear' | 'piece', number>> = { wear: 55, piece: 45 };
export const BOX_COINS: Readonly<Record<Rarity4, number>> = { common: 500, rare: 1_000, epic: 2_000, legendary: 4_000 };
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
  return holds(roll(BOX_ODDS, rand), owned, things, rand);
}
/** One thing of a rarity: of the kind that was drawn, or of the other when that one has nothing new. */
function holds(rarity: Rarity4, owned: ReadonlySet<string>, things: ReadonlySet<string>, rand: () => number): Loot {
  const none = { rarity, wear: null, piece: null, coins: 0 }, coins = { ...none, coins: BOX_COINS[rarity] };
  if (rarity === 'common') return coins;
  const wear = wearOf(rarity, owned, rand), piece = drawGood(rarity, things, rand), first = roll(BOX_KIND, rand);
  return wear && (first === 'wear' || !piece) ? { ...none, wear } : piece ? { ...none, piece } : coins;
}
export function openGold(owned: ReadonlySet<string>, things: ReadonlySet<string>, rand: () => number): Loot {
  const none = { rarity: 'legendary' as const, wear: null, piece: null, coins: 0 }, wear = wearOf('legendary', owned, rand), piece = wear ? null : drawGood('legendary', things, rand);
  return wear ? { ...none, wear } : piece ? { ...none, piece } : { ...none, coins: GOLD_COINS };
}
/** The colour of a capsule says how rare what is in it is; a plain one holds coins. */
export const openBall = (rarity: Rarity4, owned: ReadonlySet<string>, things: ReadonlySet<string>, rand: () => number): Loot => holds(rarity, owned, things, rand);

/** At the counter, in tickets: exactly what was picked, out of what is simple. */
export const WEAR_TICKETS = 50;
export const counterWear = (owned: ReadonlySet<string>): readonly WearItem[] => packPool(owned);
