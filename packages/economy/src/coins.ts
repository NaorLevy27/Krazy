import type { Difficulty } from '@krazy/game-sdk';
import { CITY, type CityKind } from './cityConfig';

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
/** One bonus each per account, by its id, however many phones it is worked out on. */
export const REFUND_ID = 'arcade:city', STOCK_ID = 'arcade:stock';
/** Got far enough in the city for the founder's jacket. */
export const FOUNDER_STARS = 100;

const KEEPS = /^(wear:|pack:)/;
/** Stars spent on the city: buildings, levels, land, decorations. Clothes and packs stay, so they are not paid back. */
export const cityStars = (purchases: readonly { readonly itemId: string; readonly price: number; readonly coins?: number }[]) =>
  purchases.reduce((n, p) => n + (KEEPS.test(p.itemId) || p.coins !== undefined ? 0 : p.price), 0);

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
export function refund(purchases: Parameters<typeof cityStars>[0], stock: CityStock | null): { readonly coins: number; readonly stock: number; readonly founder: boolean } {
  const stars = cityStars(purchases);
  return { coins: stars * COINS_PER_STAR, stock: stock ? materialsOf(stock) * COINS_PER_MATERIAL : 0, founder: stars >= FOUNDER_STARS };
}
