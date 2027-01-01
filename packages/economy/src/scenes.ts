import { createRng } from '@krazy/game-sdk';
import { RARITY_ORDER, rarityOf, type DollRarity } from './claw';
import { trickOf, type KTrick } from './krazyks';

/*
 * Two more things coins are for, and neither helps in a game: a view behind the board, and
 * being close to a Krazyk. A day of playing together brings it closer, and closer ones learn another
 * trick. Food and coins did it too while there was a garden; what they gave still counts.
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

/* ---------- closer: food, days together, and coins ---------- */

export type SnackId = 'berry' | 'cookie' | 'pizza' | 'melon';
export const SNACKS: readonly { readonly id: SnackId; readonly name: string }[] = [
  { id: 'berry', name: 'תות' },
  { id: 'cookie', name: 'עוגייה' },
  { id: 'pizza', name: 'פיצה' },
  { id: 'melon', name: 'אבטיח' },
];
/** Each likes one snack best; which one is found out by trying. */
export const favourite = (key: string): SnackId => SNACKS[[...key].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % SNACKS.length]!.id;
/** The day and its place in it are in the id, so two phones agree. */
export const mealItem = (key: string, day: string, n: number, snack: SnackId) => `meal:${key}:${day}:${n}:${snack}`;
/** From before there was food: one a day, counted like a meal. */
export const treatItem = (key: string, day: string) => `treat:${key}:${day}`;
/** A day they played together, for nothing. */
export const withItem = (key: string, day: string) => `with:${key}:${day}`;
export interface Bond {
  readonly name: string;
  readonly at: number;
  readonly icon: string;
  /** What comes with it. */
  readonly gives: string;
}
export const BONDS: readonly Bond[] = [
  { name: 'מכרים', at: 1, icon: '💗', gives: 'היכרות: הלב שלו לידך' },
  { name: 'חברים', at: 3, icon: '🎀', gives: 'כוכב ראשון לידו וטריק שני' },
  { name: 'חברים טובים', at: 7, icon: '⭐', gives: 'כוכב שני לידו' },
  { name: 'החבר הכי טוב', at: 15, icon: '👑', gives: 'כוכב שלישי וצליל עשיר' },
  { name: 'אגדה משותפת', at: 30, icon: '🌟', gives: 'ארבעה כוכבים וטריק חתום כפול' },
];
export const growItem = (key: string, rank: number, points: number) => `grow:${key}:${rank}:${points}`;
export interface Bonded {
  readonly treats: number;
  readonly rank: number;
  readonly now: Bond | null;
  readonly next: Bond | null;
}
type Item = { readonly itemId: string; readonly at?: number };
/** How close everyone is, in one pass over the list. */
export function pointsOf(purchases: readonly Item[], before = Infinity): ReadonlyMap<string, number> {
  const out = new Map<string, number>(), seen = new Set<string>();
  for (const { itemId, at = 0 } of purchases) {
    const [kind, series, i, a, b, snack] = itemId.split(':');
    if ((kind !== 'treat' && kind !== 'with' && kind !== 'meal' && kind !== 'grow' && kind !== 'camp') || at >= before) continue;
    const id = kind === 'grow' ? `grow:${series}:${i}:${a}` : itemId, key = `${series}:${i}`;
    if (seen.has(id)) continue;
    seen.add(id);
    out.set(key, (out.get(key) ?? 0) + (kind === 'grow' ? Number(b) || 0 : kind === 'meal' && snack === favourite(key) ? 2 : 1));
  }
  return out;
}
export function bondAt(treats: number): Bonded {
  const rank = BONDS.filter((b) => treats >= b.at).length;
  return { treats, rank, now: BONDS[rank - 1] ?? null, next: BONDS[rank] ?? null };
}
/** How it looks when it is that close: identity and nothing more. See KrazykForm in the painter. */
export const formAt = (rank: number): 0 | 1 | 2 | 3 | 4 => Math.max(0, Math.min(4, rank - 1)) as 0 | 1 | 2 | 3 | 4;
export const bondOf = (purchases: readonly Item[], key: string): Bonded => bondAt(pointsOf(purchases).get(key) ?? 0);
/** The trick a Krazyk learns once it is a friend: never the one it came with. */
export const SECOND_AT = 2;
export function secondTrick(series: string, i: number): KTrick {
  const all: readonly KTrick[] = ['dance', 'bubbles', 'look', 'sneeze', 'dj', 'fire', 'lights'], own = all.filter((t) => t !== trickOf(series, i));
  return own[[...series].reduce((n, c) => n + c.charCodeAt(0), i * 3) % own.length]!;
}
/** How a won match ends, by how rare the companion is. */
export const WIN_FINISH = { common: '', rare: 'neon', epic: 'fireworks', wonderful: 'parade', legendary: 'gold' } as const;

/* ---------- what a companion does, by how rare ---------- */

/** Each rarity does all that the ones below it do. */
export const doesAsMuchAs = (i: number, r: DollRarity) => RARITY_ORDER.indexOf(rarityOf(i)) >= RARITY_ORDER.indexOf(r);
export const COMPANION: Readonly<Record<DollRarity, string>> = {
  common: 'מגיב לניצחון, לטעות ולהמתנה, לפי האופי שלו',
  rare: 'רוקד, עוקב אחרי האצבע, והרמז הראשון בכל משחק לבד לא מוריד כוכבים',
  epic: 'אוסף איתך את המטבעות, מביא לפעמים מתנה קטנה, ומציל רצף שנקטע פעם בחודש',
  wonderful: 'מרקיד את כולם, ומופיע בדואט עם קרייזיקים אחרים',
  legendary: 'הילה, כניסה לקרב וסיום ניצחון משלו, ופרצופים ליריב',
};
/** A small thing it brings from the hall after a game: once a day at most, and not every day. */
export const palGiftId = (day: string) => `palgift:${day}`;
export function palGift(day: string, key: string): { readonly coins: number; readonly tickets?: number } | null {
  const rng = createRng(`palgift:${day}:${key}`);
  if (rng.next() > 0.4) return null;
  return rng.next() < 0.6 ? { coins: 100 + 50 * rng.int(0, 3) } : { coins: 0, tickets: 5 + rng.int(0, 5) };
}
export const palMendItem = (day: string) => `palmend:${day.slice(0, 7)}`;
