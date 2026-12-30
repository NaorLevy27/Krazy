import { DIFFICULTIES, type Difficulty, type GameResult } from '@krazy/game-sdk';
import { formatClock } from '@krazy/ui';
import { registry } from './games';
import { useWallet } from './wallet';

/*
 * Personal records: the best result at each level of each game, by the game's own rule of who
 * wins. A solve with a hint is a solve, but not a record.
 */
export interface GameRecord {
  readonly d: Difficulty;
  readonly result: GameResult;
  /** The quickest one, for a race of pace; in games of attempts it may be another solve. */
  readonly ms: number;
}
type Row = { readonly gameId: string; readonly difficulty: number; readonly result: GameResult };
/** By game, the easiest level first. */
export type Records = ReadonlyMap<string, readonly GameRecord[]>;

export function recordsOf(results: readonly Row[]): Records {
  const all = new Map<string, Map<number, GameRecord>>();
  for (const { gameId, difficulty: d, result } of results) {
    if (!result.solved || result.hintsUsed || !(result.timeMs > 0) || !registry.has(gameId) || !DIFFICULTIES.includes(d as Difficulty)) continue;
    const mine = all.get(gameId) ?? new Map<number, GameRecord>(), had = mine.get(d);
    const better = !had || registry.get(gameId).competition.compare(result, had.result) === -1;
    mine.set(d, { d: d as Difficulty, result: better ? result : had.result, ms: Math.min(result.timeMs, had?.ms ?? Infinity) });
    all.set(gameId, mine);
  }
  return new Map([...all].map(([g, m]) => [g, [...m.values()].sort((a, b) => a.d - b.d)]));
}
const known = new WeakMap<readonly Row[], Records>();
export function useRecords(): Records {
  const { results } = useWallet();
  let r = known.get(results);
  if (!r) known.set(results, (r = recordsOf(results)));
  return r;
}
export const recordAt = (all: Records, game: string, d: number): GameRecord | null => all.get(game)?.find((r) => r.d === d) ?? null;
/** The one to show when there is room for one: at the hardest level solved. */
export const topRecord = (all: Records, game: string): GameRecord | null => all.get(game)?.at(-1) ?? null;
/** "0:45", or "3 ניסיונות" where that is what counts. */
export function recordText(r: GameResult, short = false): string {
  if (r.attempts === undefined) return formatClock(r.timeMs);
  return r.attempts === 1 ? 'ניסיון 1' : `${r.attempts} ${short ? 'ניס׳' : 'ניסיונות'}`;
}
