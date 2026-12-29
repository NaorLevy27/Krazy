import { trickOf, type KTrick } from './krazyks';

/*
 * Two more things coins are for, and neither helps in a game: a view behind the board, and
 * treats for a Krazyk. A day of playing together brings it closer, and so does a treat; closer
 * ones show it, and learn another trick.
 */
export interface Scene {
  readonly id: string;
  readonly name: string;
  readonly price: number;
}
export const SCENES: readonly Scene[] = [
  { id: 'space', name: 'חלל', price: 3_000 },
  { id: 'forest', name: 'יער בלילה', price: 3_000 },
  { id: 'sea', name: 'מתחת למים', price: 5_000 },
  { id: 'town', name: 'עיר בגשם', price: 5_000 },
  { id: 'candy', name: 'ארץ הממתקים', price: 8_000 },
  { id: 'lava', name: 'הר געש', price: 8_000 },
];
export const sceneItem = (id: string) => `scene:${id}`;

export const TREAT_PRICE = 300;
/** One a day for each; the day in the id makes two phones agree. */
export const treatItem = (key: string, day: string) => `treat:${key}:${day}`;
/** A day they played together, for nothing. */
export const withItem = (key: string, day: string) => `with:${key}:${day}`;
export interface Bond {
  readonly name: string;
  readonly at: number;
  readonly icon: string;
}
export const BONDS: readonly Bond[] = [
  { name: 'מכרים', at: 1, icon: '💗' },
  { name: 'חברים', at: 3, icon: '🎀' },
  { name: 'חברים טובים', at: 7, icon: '⭐' },
  { name: 'החבר הכי טוב', at: 15, icon: '👑' },
];
export interface Bonded {
  readonly treats: number;
  readonly rank: number;
  readonly now: Bond | null;
  readonly next: Bond | null;
}
export function bondOf(purchases: readonly { readonly itemId: string }[], key: string): Bonded {
  const treats = new Set(purchases.filter((p) => p.itemId.startsWith(`treat:${key}:`) || p.itemId.startsWith(`with:${key}:`)).map((p) => p.itemId)).size;
  const rank = BONDS.filter((b) => treats >= b.at).length;
  return { treats, rank, now: BONDS[rank - 1] ?? null, next: BONDS[rank] ?? null };
}
/** The trick a Krazyk learns once it is a friend: never the one it came with. */
export const SECOND_AT = 2;
export function secondTrick(series: string, i: number): KTrick {
  const all: readonly KTrick[] = ['dance', 'bubbles', 'look', 'sneeze', 'dj', 'fire', 'lights'], own = all.filter((t) => t !== trickOf(series, i));
  return own[[...series].reduce((n, c) => n + c.charCodeAt(0), i * 3) % own.length]!;
}
/** How a won match ends, by how rare the companion is. */
export const WIN_FINISH = { common: '', rare: 'neon', epic: 'fireworks', wonderful: 'parade', legendary: 'gold' } as const;
