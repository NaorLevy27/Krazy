import type { Difficulty, GameId } from './types';

export type Seed = string;

/** Local calendar day as YYYY-MM-DD, so both phones agree on "today" in the same time zone. */
export function localDay(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** The daily puzzle: identical for both players, which is what makes every daily a duel. */
export function dailySeed(gameId: GameId, difficulty: Difficulty, date: Date = new Date()): Seed {
  return `daily:${localDay(date)}:${gameId}:${difficulty}`;
}

/** A fresh seed for free play or a challenge link. */
export function randomSeed(gameId: GameId): Seed {
  const bytes = new Uint32Array(2);
  crypto.getRandomValues(bytes);
  return `free:${gameId}:${bytes[0]!.toString(36)}${bytes[1]!.toString(36)}`;
}
