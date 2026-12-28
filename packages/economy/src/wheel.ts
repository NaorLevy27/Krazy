import { CITY } from './cityConfig';
import { PRIZE_ITEMS } from './world';

/*
 * The daily spin: once a day, free. It lands on a little wood or stone, or on a special
 * decoration. The server turns it, and keeps the day. No stars: those come from the games
 * alone. There is no paying for more spins: it is a small gift, not a game of chance.
 */

/** Clockwise from the top. */
export const WHEEL = CITY.gifts.wheel;

/** A decoration to win: one she doesn't have yet if there is one. */
export function prizeItem(owned: ReadonlySet<string>, roll: number): string {
  const fresh = PRIZE_ITEMS.filter((i) => !owned.has(i.id));
  const pool = fresh.length ? fresh : PRIZE_ITEMS;
  return pool[Math.floor(roll * pool.length) % pool.length]!.id;
}
