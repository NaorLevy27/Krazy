import { createRng, localDay, type AnyGameModule } from '@krazy/game-sdk';
import { registry } from './games';

export const DAILY_COUNT = 3;

/** The day's three for the bonus: the crossword every day, plus two picked by date, the same for both players. */
export function dailyGames(date = new Date()): AnyGameModule[] {
  const rest = registry.list().filter((g) => g.meta.id !== 'crossword');
  const picks = createRng(`daily-set:${localDay(date)}`).shuffle(rest).slice(0, DAILY_COUNT - 1);
  return registry.has('crossword') ? [registry.get('crossword'), ...picks] : picks;
}

/** Every game has a puzzle of the day; once-a-day games come first. */
export function allDaily(): AnyGameModule[] {
  const all = registry.list();
  return [...all.filter((g) => g.meta.daily), ...all.filter((g) => !g.meta.daily)];
}
