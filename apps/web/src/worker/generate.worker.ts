import { setDealSeed } from '@krazy/game-connections';
import { setRecentAnswers } from '@krazy/game-crossword';
import { createRng, type Difficulty, type GameId, type Seed } from '@krazy/game-sdk';
import { expose } from 'comlink';
import { registry } from '../app/games';

/** Puzzle generation runs here, so the UI never stutters while a hard grid is being dug out. */
const api = {
  /** `recent`: answers of the last few arrowwords, which the next one steers clear of. */
  generate(gameId: GameId, seed: Seed, difficulty: Difficulty, recent: readonly string[] = []): string {
    const game = registry.get(gameId);
    setRecentAnswers(recent);
    // Connections deals its hand-built boards in a fixed daily rotation, keyed on the seed.
    setDealSeed(seed);
    return game.serializePuzzle(game.generate(createRng(seed), difficulty));
  },
};

export type GeneratorApi = typeof api;

expose(api);
