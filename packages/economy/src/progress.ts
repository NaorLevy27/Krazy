import { LAND_PREFIX } from './city';
import { UPGRADE_PREFIX } from './upgrades';
import { itemById } from './world';

/*
 * The city's level. Every star put into the city (buildings, decorations, upgrades, land)
 * is one point of city XP, and every finished project or milestone adds QUEST_XP. It is
 * worked out from what is already stored, so a city built before levels existed starts at
 * the level it has earned. Each level costs a little more than the last.
 */

export const QUEST_XP = 20;

/** XP needed to reach a level: 0, 60, 180, 360, 600, 900, ... */
export const xpForLevel = (level: number) => 30 * level * (level - 1);

export function cityXp(purchases: readonly { itemId: string; price: number }[], questsDone = 0): number {
  let xp = questsDone * QUEST_XP;
  for (const p of purchases) {
    const city = itemById(p.itemId) !== undefined || p.itemId.startsWith(LAND_PREFIX) || p.itemId.startsWith(UPGRADE_PREFIX);
    if (city) xp += p.price;
  }
  return xp;
}

export interface CityLevel {
  readonly level: number;
  readonly xp: number;
  readonly from: number;
  readonly to: number;
  /** 0..1 through this level. */
  readonly progress: number;
}

export function cityLevel(xp: number): CityLevel {
  let level = 1;
  while (xp >= xpForLevel(level + 1)) level++;
  const from = xpForLevel(level), to = xpForLevel(level + 1);
  return { level, xp, from, to, progress: (xp - from) / (to - from) };
}

/**
 * Prestige: a gold star for the city at level 10, and one more every 5 levels after.
 * Nothing is reset or taken away; it is recognition, and it opens the gold colour set.
 */
export const prestigeRank = (level: number) => (level < 10 ? 0 : 1 + Math.floor((level - 10) / 5));
export const nextPrestigeLevel = (level: number) => (level < 10 ? 10 : 10 + 5 * (prestigeRank(level)));
