import { effectiveTime, type Difficulty, type GameResult, type WinRule } from '@krazy/game-sdk';

export type Rating = 0 | 1 | 2 | 3;

/** Harder levels pay more, so the Krazy level is worth trying. */
export const DIFFICULTY_MULTIPLIER: Readonly<Record<Difficulty, number>> = { 1: 1, 2: 1, 3: 2, 4: 2, 5: 3 };

export const DAILY_BONUS = 5;

/** Within this factor of the par time still earns two stars. */
const TWO_STAR_SLACK = 1.75;

/**
 * 1–3 stars for how well a puzzle went.
 * Timed games: three stars at or under par (penalties included), two within 1.75× par.
 * Guessing games: three for 1–3 attempts, two for 4–5, one for the last chance.
 */
export function ratingFor(rule: WinRule, result: GameResult, parMs?: number): Rating {
  if (!result.solved) return 0;
  switch (rule) {
    case 'first-to-solve': {
      if (!parMs) return 2;
      const t = effectiveTime(result);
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
