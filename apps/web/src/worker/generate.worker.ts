import { setDealSeed } from '@krazy/game-sdk';
import { createRng, type Difficulty, type GameId, type Seed } from '@krazy/game-sdk';
import { expose } from 'comlink';
import { registry } from '../app/games';

/** Puzzle generation runs here, so the UI never stutters while a hard grid is being dug out. */
const api = {
  /** One seed, one board: nothing about the device may change the result, or duels aren't fair. */
  generate(gameId: GameId, seed: Seed, difficulty: Difficulty): string {
    const game = registry.get(gameId);
    // Games with a finite bank deal from it in a fixed order, keyed on the seed.
    setDealSeed(seed);
    return game.serializePuzzle(game.generate(createRng(seed), difficulty));
  },
};

export type GeneratorApi = typeof api;

expose(api);
