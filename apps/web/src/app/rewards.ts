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

const hints = (n: number) => (n === 1 ? 'רמז אחד' : `${n} רמזים`);

/** Stars for one finished puzzle: rating by par time or attempts, times the level multiplier. */
export function rewardFor(game: AnyGameModule, difficulty: Difficulty, result: GameResult): Reward {
  const rule = game.competition.rule;
  // A target time is shown only where time is what earns the stars.
  const parMs = rule === 'first-to-solve' && !game.competition.rate ? game.meta.parMs?.[difficulty] : undefined;
  const own = result.solved ? game.competition.rate?.(result) : undefined;
  const rating = own ? (Math.min(own.rating, hintCap(result.hintsUsed)) as Rating) : ratingFor(rule, result, parMs);
  const why: string[] = [];
  if (result.solved) {
    const base = own ? own.rating : baseRating(rule, result, parMs);
    if (own) why.push(own.why);
    const cap = hintCap(result.hintsUsed);
    if (!own && rule === 'fewest-attempts') why.push('3 כוכבים: עד 3 ניסיונות · 2: ארבעה או חמישה · 1: יותר');
    if (cap < base) why.push(result.hintsUsed >= 5 ? `${hints(result.hintsUsed)}: בלי כוכבים` : `${hints(result.hintsUsed)}: לכל היותר ${cap === 1 ? 'כוכב אחד' : `${cap} כוכבים`}`);
    else if (result.hintsUsed === 0 && rating === 3) why.unshift(result.mistakes === 0 ? 'בלי רמזים ובלי טעויות. מושלם' : 'בלי רמזים');
  }
  return { rating, stars: starsEarned(rating, difficulty), parMs, multiplier: DIFFICULTY_MULTIPLIER[difficulty], why };
}
