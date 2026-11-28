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

/** Games whose next puzzle avoids the answers of the last few. */
const REMEMBERS = new Set<GameId>(['crossword']);
const KEEP = 4;
const key = (id: GameId) => `krazy.recent.${id}`;

function recentAnswers(id: GameId): string[][] {
  try {
    const raw = localStorage.getItem(key(id));
    return raw ? (JSON.parse(raw) as string[][]) : [];
  } catch {
    return [];
  }
}

function remember(id: GameId, raw: string): void {
  try {
    const answers = (JSON.parse(raw) as { entries?: { answer: string }[] }).entries?.map((e) => e.answer) ?? [];
    localStorage.setItem(key(id), JSON.stringify([...recentAnswers(id), answers].slice(-KEEP)));
  } catch {
    // Storage may be unavailable; repetition control is best-effort.
  }
}

export async function generatePuzzle(gameId: GameId, seed: Seed, difficulty: Difficulty): Promise<string> {
  if (!REMEMBERS.has(gameId)) return getApi().generate(gameId, seed, difficulty);
  const raw = await getApi().generate(gameId, seed, difficulty, recentAnswers(gameId).flat());
  remember(gameId, raw);
  return raw;
}
