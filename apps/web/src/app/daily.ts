import { createRng, localDay, type AnyGameModule } from '@krazy/game-sdk';
import { registry } from './games';

export const DAILY_COUNT = 3;

/** From this day on the two others go in turns. The days before keep the picks they had. */
const TURNS_FROM = '2026-12-30';
/**
 * The day's three for the bonus: the crossword every day, plus two by date, the same for both
 * players. The two go round all the other games, in a new order each round, so in two weeks
 * every game has had its day.
 */
export function dailyGames(date = new Date()): AnyGameModule[] {
  const rest = registry.list().filter((g) => g.meta.id !== 'crossword');
  const picks = localDay(date) < TURNS_FROM ? createRng(`daily-set:${localDay(date)}`).shuffle(rest).slice(0, DAILY_COUNT - 1) : inTurn(rest, localDay(date), DAILY_COUNT - 1);
  return registry.has('crossword') ? [registry.get('crossword'), ...picks] : picks;
}

function inTurn(games: readonly AnyGameModule[], day: string, n: number): AnyGameModule[] {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  const since = Math.round((Date.UTC(y, m - 1, d) - Date.UTC(2026, 11, 30)) / 86_400_000);
  const days = Math.ceil(games.length / n);
  const round = Math.floor(since / days);
  const order = createRng(`daily-round:${round}`).shuffle(games);
  // Taken from the two halves of the order, and a short last day is filled from its start.
  return Array.from({ length: n }, (_, i) => order[((since % days) + i * days) % order.length]!);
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
