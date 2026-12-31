import { rarityOf } from './claw';
import { EVERY, EVERY_COINS, PRIZE, TICKETS } from './krazyks';

/*
 * There is one thing to spend: coins. Three small machines give them by how well they were played,
 * the first go of each day, and after it they are there to play for nothing. At the counter coins
 * buy exactly what was chosen, with no luck in it.
 *
 * There used to be tickets between the two. Whoever had some has their worth in coins: it is worked
 * out from the same old records, which are never rewritten.
 */
export const COINS_PER_TICKET = 25;
export type FunId = 'wheel' | 'shoot' | 'pins';
export interface Fun {
  readonly id: FunId;
  readonly name: string;
  readonly icon: string;
  readonly hard: string;
  readonly line: string;
}
export const FUN: readonly Fun[] = [
  { id: 'wheel', name: 'גלגל האורות', icon: '🎡', hard: 'קל', line: 'לעצור את האור על המספר הגבוה' },
  { id: 'shoot', name: 'קליעה', icon: '🎯', hard: 'בינוני', line: '20 שניות, 10 כדורים, מטרות בתנועה' },
  { id: 'pins', name: 'פצ׳ינקו', icon: '📍', hard: 'קשה', line: 'לשגר כדורים בכוח הנכון, אל הכיס שזז' },
];
export const funById = (id: string) => FUN.find((f) => f.id === id);
/** Coins round the wheel of lights. */
export const LIGHTS: readonly number[] = [25, 75, 25, 125, 50, 75, 25, 200, 25, 75, 25, 125, 50, 75, 25, 500];
/** What a target is worth: the small and quick ones more. */
export const TARGETS = { slow: 25, quick: 50, tiny: 75 } as const;
export const SHOTS = 10, SHOOT_SECONDS = 20;
/** The pins: balls to a go, and what the pockets give, from the wall in. The middle one moves. */
export const BALLS = 3, POCKETS: readonly number[] = [25, 75, 0, 175, 0, 75, 25];

/** The go of a day that pays: its bonus has this id, so it counts once on every phone. */
export const funId = (id: FunId, day: string) => `fun:${id}:${day}`;
/** The most one go can pay, whatever happened in it. */
export const FUN_MOST = 1_000;

/** What a Krazyk costs at the counter, in coins. */
export const prizeFor = (i: number) => PRIZE[rarityOf(i)] * COINS_PER_TICKET;

/* ---------- prizes that do something ---------- */

export type PerkKind = 'finish' | 'sound' | 'trick';
export interface Perk {
  readonly id: string;
  readonly kind: PerkKind;
  readonly name: string;
  readonly icon: string;
  /** In coins. */
  readonly price: number;
  readonly line: string;
}
export const PERK_KIND: Readonly<Record<PerkKind, string>> = { finish: 'סיומי ניצחון', sound: 'חבילות צליל', trick: 'טריקים למלווה' };
export const PERKS: readonly Perk[] = [
  { id: 'neon', kind: 'finish', name: 'הבזק ניאון', icon: '⚡', price: 2_250, line: 'קרני אור כשפותרים' },
  { id: 'gold', kind: 'finish', name: 'גשם מטבעות', icon: '🪙', price: 4_000, line: 'מטבעות נופלים מלמעלה כשפותרים' },
  { id: 'fireworks', kind: 'finish', name: 'זיקוקים', icon: '🎆', price: 6_000, line: 'זיקוקי פיקסלים כשפותרים' },
  { id: 'parade', kind: 'finish', name: 'מצעד קרייזיקים', icon: '👾', price: 10_000, line: 'כל הקרייזיקים שלך עוברים בריצה' },
  { id: 'drip', kind: 'sound', name: 'טיפות', icon: '💧', price: 75, line: 'כל צליל כמו טיפה במים' },
  { id: 'chip', kind: 'sound', name: '8־ביט', icon: '🕹️', price: 3_000, line: 'צלילי קונסולה ישנה' },
  { id: 'xylo', kind: 'sound', name: 'קסילופון', icon: '🎶', price: 3_000, line: 'צלילים עגולים ורכים' },
  { id: 'space', kind: 'sound', name: 'חלל', icon: '🛸', price: 5_000, line: 'הד רחוק מהחלל' },
  { id: 'flip', kind: 'trick', name: 'סלטה', icon: '🤸', price: 2_000, line: 'המלווה מתהפך כשנוגעים בו' },
  { id: 'bubbles', kind: 'trick', name: 'בועות', icon: '🫧', price: 3_250, line: 'המלווה מפריח בועות על כל פתרון' },
  { id: 'dance', kind: 'trick', name: 'ריקוד', icon: '🕺', price: 4_500, line: 'המלווה רוקד בסיום' },
];
export const perkById = (id: string) => PERKS.find((p) => p.id === id);
export const perkItem = (id: string) => `perk:${id}`;

interface Bought { readonly itemId: string; readonly coins?: number }
/**
 * What the tickets of old are worth in coins: from machines and matches, less what the counter took
 * while it took tickets. A thing bought there with coins has its price in its own record. Matches
 * since then pay all of it in coins at the end. Every ten different Krazyks still pay, once.
 */
export const TICKETS_UNTIL = Date.UTC(2026, 11, 31, 17);
export function ticketCoins(purchases: readonly Bought[], duels: readonly { readonly id: string; readonly why: string; readonly base: number; readonly at: number }[]): number {
  let n = duels.reduce((s, e) => s + (e.id.startsWith('duel:') && e.base > 0 && e.at < TICKETS_UNTIL ? (TICKETS[e.why as keyof typeof TICKETS] ?? 0) : 0), 0) * COINS_PER_TICKET;
  for (const { itemId, coins } of purchases) {
    const [kind, a, b] = itemId.split(':');
    if (kind === 'won') n += (Number(b) || 0) * COINS_PER_TICKET;
    else if (coins) continue;
    else if (kind === 'perk') n -= perkById(a!)?.price ?? 0;
    else if (kind === 'prize') n -= prizeFor(Number(b));
  }
  // The collection pays too: every ten different ones, once.
  const met = new Set(purchases.flatMap(({ itemId }) => (/^(krazyk|brew|prize|got):/.test(itemId) ? [itemId.split(':').slice(1, 3).join(':')] : [])));
  return Math.max(0, n + Math.floor(met.size / EVERY) * EVERY_COINS);
}
