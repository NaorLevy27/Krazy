import { baseRating, DIFFICULTY_MULTIPLIER, hintCap, ratingFor, starsEarned, type Rating } from '@krazy/economy';
import type { AnyGameModule, Difficulty, GameResult } from '@krazy/game-sdk';

export interface Reward {
  readonly rating: Rating;
  readonly stars: number;
  readonly parMs?: number;
  /** What the rating is multiplied by: the level's number. */
  readonly multiplier: number;
  /** Plain-language reasons for the rating, shortest first. */
  readonly why: readonly string[];
}

/** Stars for one finished puzzle: rating by par time or attempts, times the level multiplier. */
export function rewardFor(game: AnyGameModule, difficulty: Difficulty, result: GameResult): Reward {
  const parMs = game.meta.parMs?.[difficulty];
  const rule = game.competition.rule;
  const own = result.solved ? game.competition.rate?.(result) : undefined;
  const rating = own ? (Math.min(own.rating, hintCap(result.hintsUsed)) as Rating) : ratingFor(rule, result, parMs);
  const why: string[] = [];
  if (result.solved) {
    const base = own ? own.rating : baseRating(rule, result, parMs);
    if (own) why.push(own.why);
    const cap = hintCap(result.hintsUsed);
    if (!own && rule === 'fewest-attempts') why.push('3 כוכבים: עד 3 ניסיונות · 2: ארבעה או חמישה · 1: יותר');
    if (cap < base) why.push(result.hintsUsed >= 5 ? `${result.hintsUsed} רמזים: בלי כוכבים` : `${result.hintsUsed} רמזים: לכל היותר ${cap === 1 ? 'כוכב אחד' : `${cap} כוכבים`}`);
    else if (result.hintsUsed === 0 && rating === 3) why.unshift('בלי רמזים, מושלם');
  }
  return { rating, stars: starsEarned(rating, difficulty), parMs, multiplier: DIFFICULTY_MULTIPLIER[difficulty], why };
}
