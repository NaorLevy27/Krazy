/*
 * The claw machine. Where the claw comes down is skill, whether it holds is luck, and luck has
 * an end: every miss tightens the claw, and for each rarity there is a known number of tries
 * after which it can't slip. Chances and that number are shown on the machine.
 */
export type DollRarity = 'common' | 'rare' | 'epic' | 'wonderful' | 'legendary';
export const RARITY_ORDER: readonly DollRarity[] = ['common', 'rare', 'epic', 'wonderful', 'legendary'];
export const RARITY_LABEL: Readonly<Record<DollRarity, string>> = { common: 'רגיל', rare: 'נדיר', epic: 'אפי', wonderful: 'מופלא', legendary: 'אגדי' };

/** Chance to hold, right over the doll with a cold claw. */
export const HOLD: Readonly<Record<DollRarity, number>> = { common: 0.55, rare: 0.36, epic: 0.18, wonderful: 0.07, legendary: 0.03 };
/** On this try in a row without a catch, a well-aimed claw holds for certain. */
export const SURE: Readonly<Record<DollRarity, number>> = { common: 3, rare: 6, epic: 12, wonderful: 24, legendary: 45 };
/** From this aim up the claw is over the doll. */
export const ON_TARGET = 0.35;

/** `aim`: 1 right over the middle, 0 at the edge of the doll or past it. `misses`: in a row, before this try. */
export function holdChance(rarity: DollRarity, aim: number, misses: number): number {
  if (aim < ON_TARGET) return 0;
  if (misses + 1 >= SURE[rarity]) return 1;
  const skill = 0.5 + 0.5 * ((Math.min(1, aim) - ON_TARGET) / (1 - ON_TARGET));
  // Closer to the sure try, tighter: a straight line from the cold claw up.
  const heat = misses / SURE[rarity];
  return Math.min(1, HOLD[rarity] * skill + (1 - HOLD[rarity]) * heat * 0.5);
}
export type Pull = 'hold' | 'slip' | 'air';
/** 'slip': it was up in the air, and fell at the last moment. */
export function pull(rarity: DollRarity, aim: number, misses: number, rand: () => number, first = false): Pull {
  if (first) return 'hold';
  if (aim < ON_TARGET) return 'air';
  return rand() < holdChance(rarity, aim, misses) ? 'hold' : 'slip';
}
/** Tries left until this rarity holds for certain. */
export const untilSure = (rarity: DollRarity, misses: number) => Math.max(1, SURE[rarity] - misses);

/* ---------- what is in the machines ---------- */

/** A machine's set: seven dolls, and an eighth that only a full set brings. */
export const SET: readonly DollRarity[] = ['common', 'common', 'rare', 'rare', 'epic', 'wonderful', 'legendary'];
/** Chilli powder from a double, and what a missing doll costs at the still. */
export const POWDER: Readonly<Record<DollRarity, number>> = { common: 5, rare: 12, epic: 30, wonderful: 70, legendary: 160 };
export const BREW: Readonly<Record<DollRarity, number>> = { common: 20, rare: 50, epic: 140, wonderful: 400, legendary: 1_000 };
/** How often each rarity lies in the pile. One legendary always does. */
const PILE: Readonly<Record<DollRarity, number>> = { common: 46, rare: 30, epic: 15, wonderful: 7, legendary: 2 };
export const PILE_SIZE = 7;

export function dealPile(rand: () => number): number[] {
  const of = (r: DollRarity) => SET.flatMap((x, i) => (x === r ? [i] : []));
  const out = [SET.indexOf('legendary')];
  while (out.length < PILE_SIZE) {
    let roll = rand() * 100;
    const r = RARITY_ORDER.find((x) => (roll -= PILE[x]) < 0) ?? 'common';
    const list = of(r);
    out.push(list[Math.floor(rand() * list.length)]!);
  }
  return out;
}

export interface Hall {
  readonly id: 'small' | 'neon' | 'gold';
  readonly name: string;
  /** Heat level that opens it. */
  readonly level: number;
  /** Coins for a try. */
  readonly price: number;
  readonly machines: readonly string[];
}
export const HALLS: readonly Hall[] = [
  { id: 'small', name: 'האולם הקטן', level: 1, price: 400, machines: ['words', 'logic', 'numbers'] },
  { id: 'neon', name: 'אולם הניאון', level: 15, price: 900, machines: ['geography', 'memory', 'spatial'] },
  { id: 'gold', name: 'אולם הזהב', level: 40, price: 1_800, machines: ['challenges', 'krazy'] },
];
