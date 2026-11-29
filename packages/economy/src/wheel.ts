import { PRIZE_ITEMS } from './world';

/*
 * The daily spin: once a day, free. It lands on a few stars, a near miss, or a special
 * decoration. There is no paying for more spins: it is a small daily gift, not a game of chance.
 */

export const SPIN_PREFIX = 'spin:';

export type WheelPrize = { readonly kind: 'stars'; readonly stars: number } | { readonly kind: 'item' };

export interface WheelSlice {
  readonly prize: WheelPrize;
  readonly label: string;
  /** Relative chance. */
  readonly weight: number;
}

/** Clockwise from the top. */
export const WHEEL: readonly WheelSlice[] = [
  { prize: { kind: 'stars', stars: 5 }, label: '5 ★', weight: 26 },
  { prize: { kind: 'item' }, label: '🎁', weight: 8 },
  { prize: { kind: 'stars', stars: 0 }, label: 'כמעט', weight: 22 },
  { prize: { kind: 'stars', stars: 20 }, label: '20 ★', weight: 10 },
  { prize: { kind: 'stars', stars: 10 }, label: '10 ★', weight: 18 },
  { prize: { kind: 'item' }, label: '🎁', weight: 7 },
  { prize: { kind: 'stars', stars: 15 }, label: '15 ★', weight: 6 },
  { prize: { kind: 'stars', stars: 50 }, label: '50 ★', weight: 3 },
];

/** Which slice a roll in [0, 1) lands on. */
export function sliceFor(roll: number): number {
  const total = WHEEL.reduce((s, w) => s + w.weight, 0);
  let at = roll * total;
  for (let i = 0; i < WHEEL.length; i++) {
    at -= WHEEL[i]!.weight;
    if (at < 0) return i;
  }
  return WHEEL.length - 1;
}

/** Average stars a spin gives (decorations aside). */
export function expectedStars(): number {
  const total = WHEEL.reduce((s, w) => s + w.weight, 0);
  return WHEEL.reduce((s, w) => s + (w.prize.kind === 'stars' ? w.prize.stars * w.weight : 0), 0) / total;
}

/** A decoration to win: one she doesn't have yet if there is one. */
export function prizeItem(owned: ReadonlySet<string>, roll: number): string {
  const fresh = PRIZE_ITEMS.filter((i) => !owned.has(i.id));
  const pool = fresh.length ? fresh : PRIZE_ITEMS;
  return pool[Math.floor(roll * pool.length) % pool.length]!.id;
}

/** The free spin's id for a local day: spent once, it is a purchase with price 0. */
export const freeSpinId = (day: string) => `${SPIN_PREFIX}free:${day}`;
