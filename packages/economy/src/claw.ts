import { createRng } from '@krazy/game-sdk';

/*
 * The claw machine. Whether it holds is skill alone, and after three tries with nothing it holds
 * whatever it touches. What comes up is a closed box, and who is in it is seen only when it opens: that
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

/** What each place in a family of eight is; the seventh is one more epic, the eighth the legendary. */
export const SET: readonly DollRarity[] = ['common', 'common', 'rare', 'rare', 'epic', 'wonderful'];
export const EXTRA = 6, LEGEND = 7;
/** Those that come only at the end of a month's journey stand from here on. */
export const TOURER_FROM = 8;
export const rarityOf = (i: number): DollRarity => (i >= LEGEND ? 'legendary' : i === EXTRA ? 'epic' : SET[i]!);

/* ---------- the claw ---------- */

/** What the claw may close on: a Krazyk's box, the golden box of the legendary night, or a capsule with something to wear. */
export type CapsuleRarity = 'common' | 'rare' | 'epic' | 'legendary';
export type Target = 'box' | 'gold' | CapsuleRarity;
/**
 * How good a grip each needs, from 0 to 1: rarer capsules are heavier. The grip itself is what the
 * player did: how near the middle, how level, how still. There is no luck in it.
 */
export const NEED: Readonly<Record<Target, number>> = { box: 0.52, gold: 0.55, common: 0.52, rare: 0.62, epic: 0.7, legendary: 0.79 };
/** After this many tries in a row with nothing, the claw is tight: whatever it touches, it holds. */
export const TIGHT_AFTER = 3;
export const isTight = (misses: number) => misses >= TIGHT_AFTER;
export const needFor = (t: Target, misses: number) => (isTight(misses) ? 0.01 : NEED[t] * (1 - 0.12 * misses));
export type Pull = 'hold' | 'slip' | 'air';
/** 'slip': it was up in the air, and the grip gave. `grip` 0: nothing between the prongs. */
export function pull(t: Target, grip: number, misses: number, first = false): Pull {
  if (grip <= 0) return 'air';
  return first || grip >= needFor(t, misses) ? 'hold' : 'slip';
}
/** Free tries for someone new, all at once; from then on one a day. */
export const WELCOME = 3;

/* ---------- the stock ---------- */

/** Every three hours, by the clock, the machine is filled again and what is inside changes. */
export const STOCK_HOURS = 3;
export const STOCK_BOXES = 8, STOCK_CAPSULES = 3;
const STOCK_MS = STOCK_HOURS * 3_600_000;
export const stockRound = (now: number) => Math.floor(now / STOCK_MS);
export const refillAt = (now: number) => (stockRound(now) + 1) * STOCK_MS;
/** Of a hundred capsules. */
export const CAPSULES: Readonly<Record<CapsuleRarity, number>> = { common: 52, rare: 30, epic: 14, legendary: 4 };
/** The capsules of one filling: the same whoever looks, and however often. */
export function capsulesOf(round: number): readonly CapsuleRarity[] {
  const rng = createRng(`capsules:${round}`);
  return Array.from({ length: STOCK_CAPSULES }, () => {
    let roll = rng.next() * 100;
    return (['common', 'rare', 'epic', 'legendary'] as const).find((r) => (roll -= CAPSULES[r]) < 0) ?? 'common';
  });
}

/* ---------- what is in a box ---------- */

export type Boxed = Exclude<DollRarity, 'legendary'>;
/** Out of a hundred boxes. Shown on the machine. */
export const ODDS: Readonly<Record<Boxed, number>> = { common: 52, rare: 32, epic: 12, wonderful: 4 };
/** A box this many after the last wonderful one is a wonderful one for certain. */
export const WONDERFUL_IN = 10;
/** The first boxes are never doubles. */
export const NO_DOUBLES = 6;
/** How often a box holds someone new, when there is someone new of that rarity to be had. */
export const NEW_FIRST = 0.2;
/**
 * Opens a box. `pool`: everyone who may be inside; `mine`: who is on the shelf already; `dry`:
 * boxes since the last wonderful one.
 */
export function openBox(pool: readonly string[], mine: ReadonlySet<string>, dry: number, rand: () => number): string {
  const early = mine.size < NO_DOUBLES;
  for (;;) {
    let roll = rand() * 100;
    const r = dry + 1 >= WONDERFUL_IN ? 'wonderful' : ((['common', 'rare', 'epic', 'wonderful'] as const).find((x) => (roll -= ODDS[x]) < 0) ?? 'common');
    const list = pool.filter((k) => rarityOf(Number(k.split(':')[1])) === r), fresh = list.filter((k) => !mine.has(k));
    if (early && !fresh.length && r !== 'wonderful') continue;
    const from = fresh.length && (early || rand() < NEW_FIRST) ? fresh : list;
    return from[Math.floor(rand() * from.length)]!;
  }
}
export const untilWonderful = (dry: number) => Math.max(1, WONDERFUL_IN - dry);

/* ---------- the legendary night ---------- */

/** One for the first try of a day, one for its first catch. */
export const SPARKS_A_DAY = 2;
export const SPARKS_FOR_NIGHT = 45;

/* ---------- doubles ---------- */

/** Chilli powder from a double, and what a missing doll costs at the still. A legendary can't be brewed. */
export const POWDER: Readonly<Record<DollRarity, number>> = { common: 5, rare: 12, epic: 30, wonderful: 70, legendary: 0 };
export const BREW: Readonly<Record<DollRarity, number>> = { common: 40, rare: 110, epic: 300, wonderful: 800, legendary: Infinity };
/** Coins to make a doll shine on the shelf, once. */
export const SHINE: Readonly<Record<DollRarity, number>> = { common: 1_500, rare: 3_000, epic: 6_000, wonderful: 12_000, legendary: 25_000 };

/* ---------- who is in the machine ---------- */

/**
 * Coins for a try: what a short game or two bring, so a small purse is never emptied by one. After
 * a box that slipped the next try costs half, and a try that closed on nothing costs nothing at
 * all: it is not even written down.
 */
export const PULL_PRICE = 700;
export const pullPrice = (misses: number) => (misses > 0 ? PULL_PRICE / 2 : PULL_PRICE);
/**
 * New Krazyks join the heap as heat grows. The families are only how they are kept here: a
 * player sees one heap and one collection.
 */
export const WAVES: readonly { readonly level: number; readonly families: readonly string[] }[] = [
  { level: 1, families: ['s1', 's2', 's3'] },
  { level: 18, families: ['s4', 's5', 's6'] },
  { level: 60, families: ['s7', 's8', 's9'] },
];
/** Guests of the season join for six weeks, for everyone, and come back half a year later. */
export const SEASONS = ['winter', 'carnival', 'spring', 'summer'] as const;
export type Season = (typeof SEASONS)[number];
export const SEASON_DAYS = 42;
const SEASON_ONE = Date.UTC(2026, 11, 29);
const DAY = 86_400_000;
export function seasonAt(now: number): { readonly id: Season; readonly daysLeft: number; readonly round: number } {
  const day = Math.max(0, Math.floor((now - SEASON_ONE) / DAY)), round = Math.floor(day / SEASON_DAYS);
  return { id: SEASONS[round % SEASONS.length]!, daysLeft: SEASON_DAYS - (day % SEASON_DAYS), round };
}
export const isSeason = (family: string): family is Season => (SEASONS as readonly string[]).includes(family);
export const familiesAt = (level: number, now: number): readonly string[] => [...WAVES.filter((w) => w.level <= level).flatMap((w) => w.families), seasonAt(now).id];
/** Everyone who may be in a box now. The legendary ones come only on their night. */
export const poolOf = (families: readonly string[]): readonly string[] => families.flatMap((f) => Array.from({ length: LEGEND }, (_, i) => `${f}:${i}`));
