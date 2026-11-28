import { ratingFor, starsEarned, type Rating } from '@krazy/economy';
import type { AnyGameModule, Difficulty, GameResult } from '@krazy/game-sdk';

export interface Reward {
  readonly rating: Rating;
  readonly stars: number;
  readonly parMs?: number;
}

/** Stars for one finished puzzle: rating by par time or attempts, times the level multiplier. */
export function rewardFor(game: AnyGameModule, difficulty: Difficulty, result: GameResult): Reward {
  const parMs = game.meta.parMs?.[difficulty];
  const rating = ratingFor(game.competition.rule, result, parMs);
  return { rating, stars: starsEarned(rating, difficulty), parMs };
}
