import { createRng, localDay, type AnyGameModule } from '@krazy/game-sdk';
import { registry } from './games';

export const DAILY_COUNT = 3;

/** The day's three for the bonus: the crossword every day, plus two picked by date, the same for both players. */
export function dailyGames(date = new Date()): AnyGameModule[] {
  const rest = registry.list().filter((g) => g.meta.id !== 'crossword');
  const picks = createRng(`daily-set:${localDay(date)}`).shuffle(rest).slice(0, DAILY_COUNT - 1);
  return registry.has('crossword') ? [registry.get('crossword'), ...picks] : picks;
}

/** From this day on, only the day's own three make a full day. Days before it keep the bonus they gave. */
const STRICT_FROM = '2026-12-30';
const sets = new Map<string, ReadonlySet<string>>();
export function countsForDay(day: string, gameId: string): boolean {
  if (day < STRICT_FROM) return true;
  let set = sets.get(day);
  if (!set) {
    const [y, m, d] = day.split('-').map(Number) as [number, number, number];
    sets.set(day, (set = new Set(dailyGames(new Date(y, m - 1, d, 12)).map((g) => g.meta.id))));
  }
  return set.has(gameId);
}

/** Every game has a puzzle of the day; once-a-day games come first. */
export function allDaily(): AnyGameModule[] {
  const all = registry.list();
  return [...all.filter((g) => g.meta.daily), ...all.filter((g) => !g.meta.daily)];
}
