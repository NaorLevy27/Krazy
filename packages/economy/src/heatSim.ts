import { createRng, type Difficulty } from '@krazy/game-sdk';
import { heatForDuel, heatForResults, heatLevel, heatTotal, type HeatEvent, type HeatResult } from './heat';

/*
 * Thirty days of three kinds of player, through the real rules: on which day each reaches each
 * level. `npx tsx packages/economy/scripts/heat.ts` prints the table.
 */
export interface HeatPlayer {
  readonly name: string;
  /** Puzzles on a given day of the month (0-29). */
  readonly games: (day: number) => number;
  /** Chance of each level, 1 to 5. */
  readonly levels: readonly number[];
  /** Chance of 3, 2, 1 stars, and of five hints or more. */
  readonly marks: readonly number[];
  /** Share of dailies and of free games; the rest are new stages. */
  readonly daily: number;
  readonly free: number;
  readonly duels: number;
}

export const HEAT_PLAYERS: readonly HeatPlayer[] = [
  // Ten a week: three evenings of two or three, and one more on the weekend.
  { name: 'מזדמן', games: (d) => [3, 0, 2, 0, 3, 0, 2][d % 7]!, levels: [0.45, 0.35, 0.2, 0, 0], marks: [0.4, 0.35, 0.2, 0.05], daily: 0.3, free: 0.2, duels: 0 },
  { name: 'קבוע', games: () => 5, levels: [0.25, 0.3, 0.3, 0.1, 0.05], marks: [0.45, 0.35, 0.15, 0.05], daily: 0.4, free: 0.25, duels: 0.3 },
  { name: 'פעיל', games: () => 12, levels: [0.1, 0.2, 0.35, 0.2, 0.15], marks: [0.5, 0.35, 0.12, 0.03], daily: 0.25, free: 0.35, duels: 1 },
];

export function simulateHeat(p: HeatPlayer, seed: string, days = 30): { readonly total: number; readonly reached: Record<number, number>; readonly perDay: readonly number[] } {
  const rng = createRng(`heat:${p.name}:${seed}`);
  const pick = (odds: readonly number[]) => {
    let x = rng.next();
    const i = odds.findIndex((o) => (x -= o) < 0);
    return i < 0 ? odds.length - 1 : i;
  };
  const results: HeatResult[] = [];
  let events: HeatEvent[] = [];
  const reached: Record<number, number> = { 1: 1 };
  const perDay: number[] = [];
  const cat = () => 'words' as const;
  for (let day = 0, stage = 1; day < days; day++) {
    const start = new Date(2026, 5, 1 + day, 18).getTime();
    for (let i = 0; i < p.games(day); i++) {
      const at = start + i * 600_000;
      const kind = rng.next();
      const difficulty = (kind < p.daily ? 3 : pick(p.levels) + 1) as Difficulty;
      const mark = pick(p.marks);
      const game = `g${rng.int(0, 5)}`;
      const seed = kind < p.daily ? `daily:${day}:${i}` : kind < p.daily + p.free ? `free:${game}:${day}-${i}` : `stage:${game}:${stage++}`;
      results.push({ gameId: game, seed, difficulty, result: { solved: true, hintsUsed: mark === 3 ? 6 : 0 }, stars: 0, rating: 3 - mark, finishedAt: at });
      events = [...events, ...heatForResults(results, events, cat, at)];
    }
    if (rng.next() < p.duels) events.push(heatForDuel({ id: `duel:${day}`, at: start + 7_200_000, difficulty: 2, outcome: rng.next() < 0.5 ? 'won' : 'lost', quit: false, rival: 'x', gap: 0, games: ['g1'] }, events, cat));
    const total = heatTotal(events);
    perDay.push(total - perDay.reduce((n, x) => n + x, 0));
    for (let l = heatLevel(total).level; l > 1; l--) reached[l] ??= day + 1;
  }
  return { total: heatTotal(events), reached, perDay };
}
