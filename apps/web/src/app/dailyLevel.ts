import { DAILY_BONUS, DAILY_BONUS_HARD, heatLevel } from '@krazy/economy';
import { dailySeed, type Difficulty, type Seed } from '@krazy/game-sdk';
import type { SavedGame } from '@krazy/storage';
import { playPath } from '../session/challenge';
import { updateSettings, useSettings } from './settings';
import { store } from './store';
import { useWallet } from './wallet';

/** The day's games come at two levels, each with boards and a bonus of its own: one can be played after the other. */
export const DAILY_LEVELS = [2, 3] as const;
export type DailyLevel = (typeof DAILY_LEVELS)[number];
/** Stars for the day's three at a level. */
export const bonusAt = (d: DailyLevel) => (d === 3 ? DAILY_BONUS_HARD : DAILY_BONUS);
/** From this heat level on, the day starts at מאתגר unless chosen otherwise. */
const HARDER_FROM = 10;

export function useDailyLevel(): readonly [DailyLevel, (d: DailyLevel) => void] {
  const { dailyLevel } = useSettings();
  const { heat } = useWallet();
  return [dailyLevel ?? (heatLevel(heat.total).level >= HARDER_FROM ? 3 : 2), (d) => updateSettings({ dailyLevel: d })];
}

export interface DailyPick {
  readonly seed: Seed;
  readonly difficulty: Difficulty;
  readonly saved: SavedGame | undefined;
  readonly path: string;
}
/** A game's puzzle for a day, at a level. */
export async function dailyPick(gameId: string, date: Date, level: DailyLevel): Promise<DailyPick> {
  const seed = dailySeed(gameId, level, date);
  return { seed, difficulty: level, saved: await store.loadGame(seed).catch(() => undefined), path: playPath(gameId, seed, level) };
}
