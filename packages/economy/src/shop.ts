import { createRng, localDay } from '@krazy/game-sdk';
import { WEAR, type WearItem } from './avatar';
import { isSimple, PACKS, type Pack } from './packs';

/*
 * The character's shop sells what is simple, and only that. A few pieces change every week, one a
 * day is cheaper, and all of them say their price.
 */

const DAY = 86_400_000;
/** Whole days since a Sunday, by the calendar of the phone. */
const dayNo = (now: number) => {
  const [y, m, d] = localDay(new Date(now)).split('-').map(Number) as [number, number, number];
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(2026, 11, 27)) / DAY);
};
export const weekNo = (now: number) => Math.floor(dayNo(now) / 7);
export const packById = (id: string): Pack | undefined => PACKS.find((p) => p.id === id);
/** The record of an opened pack. */
export const packItem = (id: string) => `pack:${id}`;

const ALL = WEAR.filter((w) => isSimple(w) && (w.pack || w.price > 0));
/** What a piece that has no price of its own costs. */
const PACK_PIECE = 1_200;
export const priceOf = (w: WearItem) => (w.pack ? PACK_PIECE : w.price);
/** Three pieces a week, the same for everyone. */
export function weekShelf(now: number): readonly WearItem[] {
  const week = weekNo(now), all = createRng('shelf').shuffle(ALL), n = all.length;
  return [0, 1, 2].map((i) => all[(((week * 3 + i) % n) + n) % n]!);
}
/** The first thing bought is within reach of the first day's coins, once. */
export const FIRST_BUY = { id: 'tee-star', price: 250 } as const;
export const DEAL_OFF = 0.4;
/** One piece a day at 40% off, never one of the week's. It goes round everything that is sold. */
export function dayDeal(now: number): { readonly w: WearItem; readonly price: number; readonly was: number } {
  const day = dayNo(now), all = createRng('deals').shuffle(ALL), week = new Set(weekShelf(now).map((w) => w.id));
  let i = ((day % all.length) + all.length) % all.length;
  while (week.has(all[i]!.id)) i = (i + 1) % all.length;
  const w = all[i]!, was = priceOf(w);
  return { w, was, price: Math.round((was * (1 - DEAL_OFF)) / 50) * 50 };
}
