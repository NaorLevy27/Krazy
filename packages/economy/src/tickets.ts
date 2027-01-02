import { localDay } from '@krazy/game-sdk';

/*
 * Coins play, tickets buy. Three small machines take coins and give tickets by how well they were
 * played: the easy one gives little, the hard one more. There is no daily limit. At the counter
 * tickets buy exactly what was chosen, with no luck in it.
 */
export type FunId = 'wheel' | 'shoot' | 'pins';
export interface Fun {
  readonly id: FunId;
  readonly name: string;
  readonly icon: string;
  readonly price: number;
  readonly hard: string;
  readonly line: string;
}
export const FUN: readonly Fun[] = [
  { id: 'wheel', name: 'גלגל האורות', icon: '🎡', price: 100, hard: 'קל', line: 'לעצור את האור על המספר הגבוה' },
  { id: 'shoot', name: 'קליעה', icon: '🎯', price: 200, hard: 'בינוני', line: '20 שניות, 10 כדורים, מטרות בתנועה' },
  { id: 'pins', name: 'פצ׳ינקו', icon: '📍', price: 150, hard: 'קשה', line: 'לשגר כדורים בכוח הנכון, אל הכיס שזז' },
];
export const funById = (id: string) => FUN.find((f) => f.id === id);
/** Tickets round the wheel of lights. */
export const LIGHTS: readonly number[] = [1, 3, 1, 5, 2, 3, 1, 8, 1, 3, 1, 5, 2, 3, 1, 20];
/** What a target is worth: the small and quick ones more. */
export const TARGETS = { slow: 1, quick: 2, tiny: 3 } as const;
export const SHOTS = 10, SHOOT_SECONDS = 20;
/** The pins: balls to a go, and what the pockets give, from the wall in. The middle one moves. */
export const BALLS = 3, POCKETS: readonly number[] = [1, 3, 0, 7, 0, 3, 1];

/** `fun:<game>` when it is paid for, `won:<game>:<tickets>` when it ends. */
export const funItem = (id: FunId) => `fun:${id}`;
export const wonItem = (id: FunId, tickets: number) => `won:${id}:${Math.max(0, Math.min(200, Math.round(tickets)))}`;

/** A match against someone: with a friend, ranked, or in a room. Practice against the phone is not one. */
export const isMatch = (e: { readonly id: string; readonly base: number; readonly rival?: string }) => e.base > 0 && (e.id.startsWith('duel:') || (e.id.startsWith('party:') && e.rival !== 'bot'));
/** Tickets from matches. */
export const TICKETS = { won: 12, draw: 6, lost: 4 } as const;
/** And a few from every finished game, up to so many a day. They took the place of chili powder. */
export const GAME_TICKETS = { solved: 2, finished: 1, aDay: 12 } as const;
export const GAME_TICKETS_FROM = Date.UTC(2027, 0, 1, 17, 30);
export function gameTickets(results: readonly { readonly finishedAt: number; readonly result: { readonly solved: boolean; readonly timeMs?: number } }[]): number {
  const day = new Map<string, number>();
  for (const r of results) {
    if (r.finishedAt < GAME_TICKETS_FROM || (!r.result.solved && (r.result.timeMs ?? 0) < 20_000)) continue;
    const d = localDay(new Date(r.finishedAt));
    day.set(d, Math.min(GAME_TICKETS.aDay, (day.get(d) ?? 0) + (r.result.solved ? GAME_TICKETS.solved : GAME_TICKETS.finished)));
  }
  return [...day.values()].reduce((n, x) => n + x, 0);
}
/** What the counter once took for a character, by its place: those tickets were spent. */
const OLD_PRIZE = [60, 60, 150, 150, 340, 750, 340];

/* ---------- prizes that do something ---------- */

export type PerkKind = 'finish' | 'sound';
export interface Perk {
  readonly id: string;
  readonly kind: PerkKind;
  readonly name: string;
  readonly icon: string;
  readonly tickets: number;
  readonly line: string;
}
export const PERK_KIND: Readonly<Record<PerkKind, string>> = { finish: 'סיומי ניצחון', sound: 'חבילות צליל' };
export const PERKS: readonly Perk[] = [
  { id: 'neon', kind: 'finish', name: 'הבזק ניאון', icon: '⚡', tickets: 90, line: 'קרני אור כשפותרים' },
  { id: 'gold', kind: 'finish', name: 'גשם מטבעות', icon: '🪙', tickets: 160, line: 'מטבעות נופלים מלמעלה כשפותרים' },
  { id: 'fireworks', kind: 'finish', name: 'זיקוקים', icon: '🎆', tickets: 240, line: 'זיקוקי פיקסלים כשפותרים' },
  { id: 'parade', kind: 'finish', name: 'מצעד פסלים', icon: '🗿', tickets: 400, line: 'הפסלים שלך עוברים בריצה' },
  { id: 'drip', kind: 'sound', name: 'טיפות', icon: '💧', tickets: 3, line: 'כל צליל כמו טיפה במים' },
  { id: 'chip', kind: 'sound', name: '8־ביט', icon: '🕹️', tickets: 120, line: 'צלילי קונסולה ישנה' },
  { id: 'xylo', kind: 'sound', name: 'קסילופון', icon: '🎶', tickets: 120, line: 'צלילים עגולים ורכים' },
  { id: 'space', kind: 'sound', name: 'חלל', icon: '🛸', tickets: 200, line: 'הד רחוק מהחלל' },
];
export const perkById = (id: string) => PERKS.find((p) => p.id === id);
export const perkItem = (id: string) => `perk:${id}`;

/** Sold once, and given back with the rest: see farewell.ts. */
const OLD_PERKS: Readonly<Record<string, number>> = { flip: 80, bubbles: 130, dance: 180 };

export const tixItem = (tickets: number, what: string) => `tix:${tickets}:${what}`;
/** Songs that are only at the counter. */
export const SONG_TICKETS = 150;
export const songItem = (id: string) => `song:${id}`;

/** Tickets now: from matches and machines, less what the counter took. */
/** For a few hours the counter took coins (version 8.9): what was bought then is paid for, and takes no tickets. */
export function ticketsOf(purchases: readonly { readonly itemId: string; readonly coins?: number }[], duels: readonly { readonly id: string; readonly why: string; readonly base: number; readonly rival?: string }[]): number {
  let n = duels.reduce((s, e) => s + (isMatch(e) ? (TICKETS[e.why as keyof typeof TICKETS] ?? 0) : 0), 0);
  for (const { itemId, coins } of purchases) {
    const [kind, a, b] = itemId.split(':');
    if (kind === 'won') n += Number(b) || 0;
    // `tix:<tickets>:<what>`: something for the arcade or a song, taken at the counter.
    else if (kind === 'tix') n -= Number(a) || 0;
    else if (coins) continue;
    else if (kind === 'perk') n -= perkById(a!)?.tickets ?? OLD_PERKS[a!] ?? 0;
    else if (kind === 'prize') n -= OLD_PRIZE[Number(b)] ?? 0;
  }
  // The old collection paid too: every ten different ones, once.
  const met = new Set(purchases.flatMap(({ itemId }) => (/^(krazyk|brew|prize|got):/.test(itemId) ? [itemId.split(':').slice(1, 3).join(':')] : [])));
  return Math.max(0, n + Math.floor(met.size / 10) * 60);
}
