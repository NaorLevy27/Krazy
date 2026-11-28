import { createRng, localDay, type AnyGameModule } from '@krazy/game-sdk';
import { registry } from './games';

export const DAILY_COUNT = 3;

/** Three games a day, picked by date, so both players get the same daily set. */
export function dailyGames(date = new Date()): AnyGameModule[] {
  return createRng(`daily-set:${localDay(date)}`).shuffle(registry.list()).slice(0, DAILY_COUNT);
}
