import { MISTAKE_PENALTY_MS, type Difficulty, type GameResult, type WinRule } from '@krazy/game-sdk';

export type Rating = 0 | 1 | 2 | 3;

/** Stars earned = rating (1–3) × the level's number, so Krazy pays five times קליל. */
export const DIFFICULTY_MULTIPLIER: Readonly<Record<Difficulty, number>> = { 1: 1, 2: 2, 3: 3, 4: 4, 5: 5 };

export const DAILY_BONUS = 5;
/** The day's three at מאתגר, on top of whatever the calm ones gave. */
export const DAILY_BONUS_HARD = 10;

/** Within this factor of the par time still earns two stars. */
const TWO_STAR_SLACK = 1.75;

/**
 * 1–3 stars for how well a puzzle went.
 * Timed games: three stars at or under par (ten seconds added for a mistake), two within 1.75× par.
 * A hint costs once, by the cap below, and never in time as well.
 * Guessing games: three for 1–3 attempts, two for 4–5, one for the last chance.
 */
export function ratingFor(rule: WinRule, result: GameResult, parMs?: number): Rating {
  if (!result.solved) return 0;
  const base = baseRating(rule, result, parMs);
  return Math.min(base, hintCap(result.hintsUsed)) as Rating;
}

/** Up to 2 hints caps at two stars, more at one. Finishing is always worth a star. */
export function hintCap(hints: number): Rating {
  if (hints === 0) return 3;
  if (hints <= 2) return 2;
  return 1;
}

/** The rating before hints cap it: by time against par, or by the number of attempts. */
export function baseRating(rule: WinRule, result: GameResult, parMs?: number): Rating {
  switch (rule) {
    case 'first-to-solve': {
      if (!parMs) return 2;
      const t = result.timeMs + result.mistakes * MISTAKE_PENALTY_MS;
      if (t <= parMs) return 3;
      return t <= parMs * TWO_STAR_SLACK ? 2 : 1;
    }
    case 'fewest-attempts': {
      const a = result.attempts ?? Number.POSITIVE_INFINITY;
      if (a <= 3) return 3;
      return a <= 5 ? 2 : 1;
    }
    default:
      return 2;
  }
}

export function starsEarned(rating: Rating, difficulty: Difficulty): number {
  return rating * DIFFICULTY_MULTIPLIER[difficulty];
}
