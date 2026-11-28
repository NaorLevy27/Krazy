import type { Difficulty, GameId, Seed } from '@krazy/game-sdk';
import { wrap, type Remote } from 'comlink';
import type { GeneratorApi } from './generate.worker';

let api: Remote<GeneratorApi> | null = null;

function getApi(): Remote<GeneratorApi> {
  if (!api) {
    const worker = new Worker(new URL('./generate.worker.ts', import.meta.url), { type: 'module' });
    api = wrap<GeneratorApi>(worker);
  }
  return api;
}

export function generatePuzzle(gameId: GameId, seed: Seed, difficulty: Difficulty): Promise<string> {
  return getApi().generate(gameId, seed, difficulty);
}
