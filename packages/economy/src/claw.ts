import { createRng } from '@krazy/game-sdk';

/*
 * The claw machine. Whether it holds is skill alone, and after three tries with nothing it holds
 * whatever it touches. What comes up is a closed box, and what is in it is seen only when it opens:
 * the odds are written on the machine.
 *
 * The golden box stands behind glass until enough sparks are gathered, and sparks come from days,
 * not from coins: the night it opens is about as near for someone who plays a little as for
 * someone who plays all day.
 */
/* ---------- the claw ---------- */

/** What the claw may close on: a box, the golden box of the golden night, or a capsule with something to wear. */
export type CapsuleRarity = 'common' | 'rare' | 'epic' | 'legendary';
export type Target = 'box' | 'gold' | CapsuleRarity;
/**
 * How good a grip each needs, from 0 to 1: rarer capsules are heavier. The grip itself is what the
 * player did: how near the middle, how level, how still. There is no luck in it.
 */
export const NEED: Readonly<Record<Target, number>> = { box: 0.52, gold: 0.55, common: 0.52, rare: 0.68, epic: 0.77, legendary: 0.86 };
/** After this many tries in a row with nothing, the claw is tight: whatever box it touches, it holds. A coloured capsule has to be caught well even then. */
export const TIGHT_AFTER = 3;
export const isTight = (misses: number) => misses >= TIGHT_AFTER;
const COLOURED: ReadonlySet<Target> = new Set(['rare', 'epic', 'legendary']);
export const needFor = (t: Target, misses: number) => (COLOURED.has(t) ? NEED[t] * (1 - 0.04 * Math.min(misses, TIGHT_AFTER)) : isTight(misses) ? 0.01 : NEED[t] * (1 - 0.12 * misses));
export type Pull = 'hold' | 'slip' | 'air';
/** 'slip': it was up in the air, and the grip gave. `grip` 0: nothing between the prongs. */
export function pull(t: Target, grip: number, misses: number, first = false): Pull {
  if (grip <= 0) return 'air';
  return (first && !COLOURED.has(t)) || grip >= needFor(t, misses) ? 'hold' : 'slip';
}
/** Free tries for someone new, all at once; from then on one a day. */
export const WELCOME = 3;

/* ---------- the stock ---------- */

/** Every three hours, by the clock, the machine is filled again and what is inside changes. */
export const STOCK_HOURS = 3;
export const STOCK_BOXES = 8, STOCK_CAPSULES = 1;
const STOCK_MS = STOCK_HOURS * 3_600_000;
export const stockRound = (now: number) => Math.floor(now / STOCK_MS);
export const refillAt = (now: number) => (stockRound(now) + 1) * STOCK_MS;
/** Of a hundred capsules. */
export const CAPSULES: Readonly<Record<CapsuleRarity, number>> = { common: 80, rare: 14, epic: 4, legendary: 2 };
/** The capsules of one filling: the same whoever looks, and however often. */
export function capsulesOf(round: number): readonly CapsuleRarity[] {
  const rng = createRng(`capsules:${round}`);
  return Array.from({ length: STOCK_CAPSULES }, () => {
    let roll = rng.next() * 100;
    return (['common', 'rare', 'epic', 'legendary'] as const).find((r) => (roll -= CAPSULES[r]) < 0) ?? 'common';
  });
}

/* ---------- the golden night ---------- */

/** One for the first try of a day, one for its first catch. */
export const SPARKS_A_DAY = 2;
export const SPARKS_FOR_NIGHT = 45;

/**
 * Coins for a try: what a short game or two bring, so a small purse is never emptied by one. After
 * a box that slipped the next try costs half, and a try that closed on nothing costs nothing at
 * all: it is not even written down.
 */
export const PULL_PRICE = 1_500;
export const pullPrice = (misses: number) => (misses > 0 ? PULL_PRICE / 2 : PULL_PRICE);
/** The same try in tickets, for whoever has them to spare. */
export const PULL_TICKETS = 80;
export const pullTickets = (misses: number) => (misses > 0 ? PULL_TICKETS / 2 : PULL_TICKETS);
/* ---------- what the list of purchases says ---------- */

export interface Bought {
  readonly itemId: string;
  readonly at: number;
}
/** claw:all:<hold|slip|air>[:free|:night] */
export const clawItem = (result: string, kind: '' | 'free' | 'night') => `claw:all:${result}${kind ? `:${kind}` : ''}`;
/** capsule:all:<place in the pile>, next to the piece of clothing that was in it. */
export const capsuleItem = (slot: number) => `capsule:all:${slot}`;
export const NIGHT_ITEM = 'night:all';
/** The golden box was opened, and with it the night is over. */
export const NIGHT_OVER = 'night:over';
export interface ClawLog {
  /** Tries so far, and those in a row without a catch. */
  readonly pulls: number;
  readonly misses: number;
  /** The free tries used today, and ever. */
  readonly freeUsed: number;
  readonly freeEver: number;
  readonly sparks: number;
  /** The golden night is open now; and the tries used in it. */
  readonly night: { readonly misses: number } | null;
}
const dayOf = (at: number) => {
  const d = new Date(at);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
};
/** What ended a night while there were characters in the boxes: the legendary one was caught. */
const OLD_END = /^(krazyk|brew|prize|got):[^:]+:7(:|$)/;
export function clawLog(purchases: readonly Bought[], now = Date.now()): ClawLog {
  const days = new Map<string, number>(), today = dayOf(now);
  let misses = 0, pulls = 0, nights = 0, freeUsed = 0, freeEver = 0, night: { misses: number } | null = null;
  const mine = purchases.map((p, i) => ({ p, i })).filter(({ p }) => /^(claw|night):/.test(p.itemId) || OLD_END.test(p.itemId)).sort((a, b) => a.p.at - b.p.at || a.i - b.i);
  for (const { p } of mine) {
    const [kind, , what, how] = p.itemId.split(':') as [string, string, string, string | undefined];
    if (p.itemId === NIGHT_OVER || OLD_END.test(p.itemId)) night = null;
    else if (kind === 'night') (night = { misses: 0 }), nights++;
    else if (how === 'night') {
      if (night && what !== 'hold') night.misses++;
    } else {
      pulls++;
      const day = dayOf(p.at);
      if (how === 'free') freeEver++, day === today && freeUsed++;
      days.set(day, Math.max(days.get(day) ?? 0, what === 'hold' ? 2 : 1));
      misses = what === 'hold' ? 0 : misses + 1;
    }
  }
  const sparks = [...days.values()].reduce((n, x) => n + x, 0) - nights * SPARKS_FOR_NIGHT;
  return { pulls, misses, freeUsed, freeEver, sparks: Math.max(0, sparks), night };
}
/** What is still in the machine in this filling. */
export function stockOf(purchases: readonly Bought[], now = Date.now()): { readonly boxes: number; readonly capsules: readonly { readonly slot: number; readonly rarity: CapsuleRarity }[] } {
  const round = stockRound(now), took = new Set<number>();
  let caught = 0;
  for (const p of purchases) {
    if (stockRound(p.at) !== round) continue;
    const [kind, , what, how] = p.itemId.split(':');
    if (kind === 'claw' && what === 'hold' && how !== 'night') caught++;
    if (kind === 'capsule') took.add(Number(what));
  }
  return { boxes: Math.max(0, STOCK_BOXES - (caught - took.size)), capsules: capsulesOf(round).flatMap((rarity, slot) => (took.has(slot) ? [] : [{ slot, rarity }])) };
}
