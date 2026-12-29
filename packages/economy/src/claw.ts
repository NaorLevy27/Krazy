/*
 * The claw machine. Where the claw comes down is skill, whether it holds is luck, and luck has
 * an end: every miss tightens the claw, and there is a known number of tries after which it
 * can't slip. What comes up is a closed box, and who is in it is seen only when it opens: that
 * too has odds that are shown, and an end that is known.
 *
 * The wonderful one is the daily chase. The legendary one is an event. It stands behind glass
 * until enough sparks are gathered, and sparks come from days, not
 * from coins: the night it opens is about as near for someone who plays a little as for someone
 * who plays all day.
 */
export type DollRarity = 'common' | 'rare' | 'epic' | 'wonderful' | 'legendary';
export const RARITY_ORDER: readonly DollRarity[] = ['common', 'rare', 'epic', 'wonderful', 'legendary'];
export const RARITY_LABEL: Readonly<Record<DollRarity, string>> = { common: 'רגיל', rare: 'נדיר', epic: 'אפי', wonderful: 'מופלא', legendary: 'אגדי' };

/** A machine's set, then the doll only a full set brings, then the one behind the glass. */
export const SET: readonly DollRarity[] = ['common', 'common', 'rare', 'rare', 'epic', 'wonderful'];
export const EXTRA = 6, LEGEND = 7;
export const rarityOf = (i: number): DollRarity => (i === LEGEND ? 'legendary' : i === EXTRA ? 'epic' : SET[i]!);

/* ---------- the claw ---------- */

/** Everyone in a machine is in a closed box. A box from the pile, or the golden one of the legendary night. */
export type Box = 'box' | 'gold';
/** Chance to hold, right over the box with a cold claw. */
export const HOLD: Readonly<Record<Box, number>> = { box: 0.55, gold: 0.3 };
/** On this try in a row without a catch, a well-aimed claw holds for certain. */
export const SURE: Readonly<Record<Box, number>> = { box: 4, gold: 5 };
/** From this aim up the claw is over the box. */
export const ON_TARGET = 0.35;

/** `aim`: 1 right over the middle, 0 at the edge of the box or past it. `misses`: in a row, before this try. */
export function holdChance(box: Box, aim: number, misses: number): number {
  if (aim < ON_TARGET) return 0;
  if (misses + 1 >= SURE[box]) return 1;
  const skill = 0.5 + 0.5 * ((Math.min(1, aim) - ON_TARGET) / (1 - ON_TARGET));
  // Closer to the sure try, tighter: a straight line from the cold claw up.
  const heat = misses / SURE[box];
  return Math.min(1, HOLD[box] * skill + (1 - HOLD[box]) * heat * 0.5);
}
export type Pull = 'hold' | 'slip' | 'air';
/** 'slip': it was up in the air, and fell at the last moment. */
export function pull(box: Box, aim: number, misses: number, rand: () => number, first = false): Pull {
  if (first) return 'hold';
  if (aim < ON_TARGET) return 'air';
  return rand() < holdChance(box, aim, misses) ? 'hold' : 'slip';
}
/** Tries left until the claw holds for certain. */
export const untilSure = (box: Box, misses: number) => Math.max(1, SURE[box] - misses);

/* ---------- what is in a box ---------- */

export type Boxed = Exclude<DollRarity, 'legendary'>;
/** Out of a hundred boxes. Shown on the machine. */
export const ODDS: Readonly<Record<Boxed, number>> = { common: 52, rare: 32, epic: 12, wonderful: 4 };
/** A box this many after the last wonderful one, in the same series, is a wonderful one for certain. */
export const WONDERFUL_IN = 10;
/** The first boxes of a series are never doubles. */
export const NO_DOUBLES = 3;
/**
 * Opens a box. `dry`: boxes since the last wonderful one; `mine`: who is on the shelf already.
 * Among the two of a rarity, one still missing comes first.
 */
export function openBox(mine: ReadonlySet<number>, dry: number, rand: () => number): number {
  const of = (r: DollRarity) => SET.flatMap((x, i) => (x === r ? [i] : []));
  if (dry + 1 >= WONDERFUL_IN) return SET.indexOf('wonderful');
  const early = mine.size < NO_DOUBLES;
  for (;;) {
    let roll = rand() * 100;
    const r = (['common', 'rare', 'epic', 'wonderful'] as const).find((x) => (roll -= ODDS[x]) < 0) ?? 'common';
    const list = of(r), fresh = list.filter((i) => !mine.has(i));
    if (early && !fresh.length) continue;
    const from = fresh.length ? fresh : list;
    return from[Math.floor(rand() * from.length)]!;
  }
}
export const untilWonderful = (dry: number) => Math.max(1, WONDERFUL_IN - dry);
/** Boxes lying in a machine. */
export const PILE_SIZE = 9;

/* ---------- the legendary night ---------- */

/** One for the first try of a day, one for its first catch. */
export const SPARKS_A_DAY = 2;
export const SPARKS_FOR_NIGHT = 45;

/* ---------- doubles ---------- */

/** Chilli powder from a double, and what a missing doll costs at the still. A legendary can't be brewed. */
export const POWDER: Readonly<Record<DollRarity, number>> = { common: 5, rare: 12, epic: 30, wonderful: 70, legendary: 0 };
export const BREW: Readonly<Record<DollRarity, number>> = { common: 20, rare: 50, epic: 140, wonderful: 400, legendary: Infinity };
/** Coins to make a doll shine on the shelf, once. */
export const SHINE: Readonly<Record<DollRarity, number>> = { common: 1_500, rare: 3_000, epic: 6_000, wonderful: 12_000, legendary: 25_000 };

/* ---------- halls and machines ---------- */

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
  { id: 'small', name: 'האולם הקטן', level: 1, price: 400, machines: ['s1', 's2', 's3'] },
  { id: 'neon', name: 'אולם הניאון', level: 18, price: 1_300, machines: ['s4', 's5', 's6'] },
  { id: 'gold', name: 'אולם הזהב', level: 60, price: 3_500, machines: ['s7', 's8', 's9'] },
];
/** The season's machine stands in the first hall, for everyone, for six weeks. Each comes back half a year later. */
export const SEASONS = ['winter', 'carnival', 'spring', 'summer'] as const;
export type Season = (typeof SEASONS)[number];
export const SEASON_DAYS = 42;
export const SEASON_PRICE = 700;
const SEASON_ONE = Date.UTC(2026, 11, 29);
const DAY = 86_400_000;
export function seasonAt(now: number): { readonly id: Season; readonly daysLeft: number; readonly round: number } {
  const day = Math.max(0, Math.floor((now - SEASON_ONE) / DAY)), round = Math.floor(day / SEASON_DAYS);
  return { id: SEASONS[round % SEASONS.length]!, daysLeft: SEASON_DAYS - (day % SEASON_DAYS), round };
}
export const isSeason = (machine: string): machine is Season => (SEASONS as readonly string[]).includes(machine);
export const hallOf = (machine: string): Hall => HALLS.find((h) => h.machines.includes(machine)) ?? HALLS[0]!;
export const pullPrice = (machine: string) => (isSeason(machine) ? SEASON_PRICE : hallOf(machine).price);
