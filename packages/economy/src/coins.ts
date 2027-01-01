import type { Difficulty } from '@krazy/game-sdk';
import { CITY, type CityKind } from './cityConfig';
import { spentFor } from './journey';

/*
 * Arcade coins 🪙: what the games pay, and all there is to spend. They come from playing alone,
 * and can't be bought. The one to three stars of a puzzle stay a mark, and nothing more.
 *
 * Old saves are never rewritten. What was written in stars is read as a hundred coins a star;
 * a new record carries `coins`, and that is the number that counts.
 */
export const COINS_PER_STAR = 100;
export const inCoins = (r: { readonly coins?: number; readonly stars?: number; readonly price?: number }): number => r.coins ?? (r.stars ?? r.price ?? 0) * COINS_PER_STAR;

/** A finished puzzle: its mark, times its level. */
export const coinsForPuzzle = (rating: number, difficulty: Difficulty) => rating * difficulty * COINS_PER_STAR;

/* ---------- the city closes, and everything in it comes back ---------- */

/** Wood and stone, in stock or in the walls: a coin each. */
export const COINS_PER_MATERIAL = 1;
/** One bonus per account, by its id, however many phones it is worked out on. */
export const STOCK_ID = 'arcade:stock';
/** Got far enough in the city for the founder's jacket. */
/** The jacket of whoever built a town. */
export const FOUNDER_WEAR = 'founder';
export const FOUNDER_STARS = 100;

interface Bought {
  readonly id?: string;
  readonly itemId: string;
  readonly price: number;
  readonly coins?: number;
}
/** Clothes, packs and colours stay with whoever bought them. Everything else was the city's. */
const KEEPS = /^(wear|pack|palette):/;
const isCity = (p: Bought) => !KEEPS.test(p.itemId) && p.coins === undefined;
/**
 * Stars that went into the city. They simply stop counting as spent, so there is nothing to pay
 * out twice, and nothing to lose if two phones hear of it at different times.
 */
export const cityStars = (purchases: readonly Bought[]) => spentFor(purchases.filter(isCity).map((p) => ({ id: p.id ?? p.itemId, price: p.price }))).reduce((n, p) => n + p.price, 0);
/** Coins spent on what is still there. */
export const coinsSpent = (purchases: readonly Bought[]) => purchases.reduce((n, p) => n + (isCity(p) ? 0 : inCoins(p)), 0);

export interface CityStock {
  readonly wood: number;
  readonly stone: number;
  readonly levels: Readonly<Partial<Record<CityKind, number>>>;
}
/** Materials on the shelf and in every level built. */
export function materialsOf(c: CityStock): number {
  let n = c.wood + c.stone;
  for (const [k, level] of Object.entries(c.levels) as [CityKind, number][]) for (const l of CITY.buildings[k]?.levels.slice(0, level) ?? []) n += (l.wood ?? 0) + (l.stone ?? 0);
  return Math.round(n);
}
export const stockCoins = (c: CityStock) => materialsOf(c) * COINS_PER_MATERIAL;
