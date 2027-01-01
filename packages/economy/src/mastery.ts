/*
 * Mastery: how far a player went in one game. It is read from the stars of its puzzles, so it
 * needs no saving, and it only goes up. Each step gives a badge, and the last two a frame for that
 * game's own board.
 */
export type MasteryId = 'bronze' | 'silver' | 'gold' | 'crazy';
export interface MasteryStep {
  readonly id: MasteryId;
  readonly name: string;
  readonly icon: string;
  /** Points it takes: stars times level, over every puzzle solved. */
  readonly at: number;
  readonly coins: number;
}
export const MASTERY: readonly MasteryStep[] = [
  { id: 'bronze', name: 'ארד', icon: '🥉', at: 30, coins: 100 },
  { id: 'silver', name: 'כסף', icon: '🥈', at: 120, coins: 300 },
  { id: 'gold', name: 'זהב', icon: '🥇', at: 360, coins: 1_000 },
  { id: 'crazy', name: 'Krazy', icon: '👑', at: 900, coins: 3_000 },
];
/** The same four steps as everything else here has: bronze is common, and Krazy is legendary. */
export const rankRarity = (rank: number): 'common' | 'rare' | 'epic' | 'legendary' => (rank >= 4 ? 'legendary' : rank === 3 ? 'epic' : rank === 2 ? 'rare' : 'common');
export interface Mastered {
  readonly points: number;
  /** Steps reached, 0 to 4. */
  readonly rank: number;
  readonly step: MasteryStep | null;
  readonly next: MasteryStep | null;
}
const EMPTY: Mastered = { points: 0, rank: 0, step: null, next: MASTERY[0]! };
export function masteryOf(points: number): Mastered {
  const rank = MASTERY.filter((s) => points >= s.at).length;
  return { points, rank, step: MASTERY[rank - 1] ?? null, next: MASTERY[rank] ?? null };
}
/** Every game played, by its points. A stage solved again counts only for what it added, as its stars do. */
export function masteries(results: readonly { readonly gameId: string; readonly stars?: number; readonly result: { readonly solved: boolean } }[]): ReadonlyMap<string, Mastered> {
  const sum = new Map<string, number>();
  for (const r of results) if (r.result.solved) sum.set(r.gameId, (sum.get(r.gameId) ?? 0) + (r.stars ?? 0));
  return new Map([...sum].map(([g, n]) => [g, masteryOf(n)]));
}
export const noMastery = EMPTY;
export const masteryBonus = (game: string, id: MasteryId) => `mastery:${game}:${id}`;
/** Frames for a game's board: from gold up. */
export const FRAMES: readonly MasteryId[] = ['gold', 'crazy'];
