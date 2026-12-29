import { stageDifficulty, stageOf, stageSeed, variantOf, type GameId } from '@krazy/game-sdk';
import { registry } from '../app/games';
import { store } from '../app/store';
import type { SavedGame } from '@krazy/storage';
import { playPath } from './challenge';

/** Was a finished game won? Saves from before `won` existed are worked out from the board. */
export function wasWon(saved: SavedGame): boolean {
  if (!saved.solved) return false;
  if (saved.won !== undefined) return saved.won;
  try {
    const g = registry.get(saved.gameId);
    return g.isSolved(g.deserializePuzzle(saved.puzzle), g.deserializeState(saved.state));
  } catch {
    return true;
  }
}

/**
 * Where a stage opens: the board in progress; after a loss a new board for the same stage (the
 * old answer was already shown); after a win its summary, or a new board when asked to replay.
 */
export async function stagePath(gameId: GameId, stage: number, replay = false): Promise<string> {
  const d = stageDifficulty(stage);
  for (let v = 0; v < 500; v++) {
    const seed = stageSeed(gameId, stage, v);
    const saved = await store.loadGame(seed).catch(() => undefined);
    if (!saved || !saved.solved || (!replay && wasWon(saved))) return playPath(gameId, seed, d);
  }
  return playPath(gameId, stageSeed(gameId, stage), d);
}

/** Where "back" goes from a puzzle: to the screen it belongs to. */
export function backFrom(gameId: GameId, seed: string): string {
  if (stageOf(seed) !== null) return `/stages/${gameId}`;
  if (seed.startsWith('story:')) return '/story';
  if (seed.startsWith('daily:')) return '/daily';
  if (seed.startsWith('duel:')) return '/together';
  return '/games/free';
}

export const isRetry = (seed: string) => variantOf(seed) > 0;
