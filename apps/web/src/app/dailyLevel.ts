import { heatLevel } from '@krazy/economy';
import { dailySeed, type Difficulty, type Seed } from '@krazy/game-sdk';
import type { SavedGame } from '@krazy/storage';
import { playPath } from '../session/challenge';
import { updateSettings, useSettings } from './settings';
import { store } from './store';
import { useWallet } from './wallet';

/** The day's games come at two levels, for the same bonus. */
export const DAILY_LEVELS = [2, 3] as const;
export type DailyLevel = (typeof DAILY_LEVELS)[number];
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
/** A game's puzzle for a day: the one already begun, whatever its level, or a new one at `level`. So changing the level never gives the same day twice. */
export async function dailyPick(gameId: string, date: Date, level: DailyLevel): Promise<DailyPick> {
  const both = await Promise.all(DAILY_LEVELS.map(async (d) => ({ d, seed: dailySeed(gameId, d, date), saved: await store.loadGame(dailySeed(gameId, d, date)).catch(() => undefined) })));
  const { d, seed, saved } = both.find((x) => x.saved?.solved) ?? both.find((x) => x.saved) ?? both.find((x) => x.d === level)!;
  return { seed, difficulty: d, saved, path: playPath(gameId, seed, d) };
}
