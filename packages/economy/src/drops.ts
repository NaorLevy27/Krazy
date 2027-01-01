import { localDay } from '@krazy/game-sdk';
import type { CapsuleRarity } from './claw';

/*
 * A drop of heat: a little chili that comes after the day's challenge, and after the first match
 * of a day. It is free. Tapping cracks it, and with every tap it may turn into something rarer.
 * What it holds is settled by its own id, so a closed app or a second phone changes nothing.
 */
export const DROPS_FROM = '2026-12-29';
/** It waits this many days, and then it is gone. */
export const DROP_KEEPS = 3;
export const DROP_ORDER = ['common', 'rare', 'epic', 'wonderful', 'legendary'] as const;
export type DropRarity = (typeof DROP_ORDER)[number];
/** Percent. Shown beside the drop. */
export const RARITY_LABEL: Readonly<Record<DropRarity, string>> = { common: 'רגיל', rare: 'נדיר', epic: 'אפי', wonderful: 'מופלא', legendary: 'אגדי' };
export const DROP_ODDS: Readonly<Record<DropRarity, number>> = { common: 50, rare: 28, epic: 14, wonderful: 6, legendary: 2 };
export interface DropPrize {
  readonly coins: number;
  readonly tickets?: number;
  /** A piece for the character, of that rarity. */
  readonly wear?: CapsuleRarity;
}
export const DROP_PRIZE: Readonly<Record<DropRarity, DropPrize>> = {
  common: { coins: 150 },
  rare: { coins: 300, tickets: 5 },
  epic: { coins: 500, tickets: 15 },
  wonderful: { coins: 500, wear: 'rare' },
  legendary: { coins: 1_000, wear: 'legendary' },
};
export const dropId = (why: 'day' | 'duel', day: string) => `drop:${why}:${day}`;

/** The drops that wait: earned, not opened, and not too old. */
export function dropsWaiting(fullDays: readonly string[], duelDays: readonly string[], opened: ReadonlySet<string>, now: number): readonly string[] {
  const oldest = localDay(new Date(now - (DROP_KEEPS - 1) * 86_400_000));
  const from = oldest > DROPS_FROM ? oldest : DROPS_FROM;
  const of = (why: 'day' | 'duel', days: readonly string[]) => [...new Set(days)].filter((d) => d >= from).map((d) => dropId(why, d));
  return [...of('day', fullDays), ...of('duel', duelDays)].filter((id) => !opened.has(id));
}

export function rollDrop(rand: () => number): DropRarity {
  let x = rand() * 100;
  for (const r of DROP_ORDER) if ((x -= DROP_ODDS[r]) < 0) return r;
  return 'common';
}
/** What each tap shows on the way there: it starts plain, and climbs. */
export function dropSteps(r: DropRarity, rand: () => number): readonly DropRarity[] {
  const top = DROP_ORDER.indexOf(r), taps = 3;
  // Where the climbs fall is luck, and the last tap always lands on it.
  const at = Array.from({ length: taps - 1 }, () => Math.round(rand() * top)).sort((a, b) => a - b);
  return [...at, top].map((i) => DROP_ORDER[i]!);
}
