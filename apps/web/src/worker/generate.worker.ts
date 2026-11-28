import { createRng, type Difficulty, type GameId, type Seed } from '@krazy/game-sdk';
import { expose } from 'comlink';
import { registry } from '../app/games';

/** Puzzle generation runs here, so the UI never stutters while a hard grid is being dug out. */
const api = {
  generate(gameId: GameId, seed: Seed, difficulty: Difficulty): string {
    const game = registry.get(gameId);
    return game.serializePuzzle(game.generate(createRng(seed), difficulty));
  },
};

export type GeneratorApi = typeof api;

expose(api);
