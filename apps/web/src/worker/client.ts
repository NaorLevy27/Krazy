import { randomSeed, type Difficulty, type GameId, type Seed } from '@krazy/game-sdk';
import { wrap, type Remote } from 'comlink';
import type { GeneratorApi } from './generate.worker';

let current: { worker: Worker; api: Remote<GeneratorApi>; failed: Promise<never> } | null = null;

function start() {
  const worker = new Worker(new URL('./generate.worker.ts', import.meta.url), { type: 'module' });
  const failed = new Promise<never>((_, reject) => {
    worker.addEventListener('error', () => reject(new Error('puzzle worker failed')));
    worker.addEventListener('messageerror', () => reject(new Error('puzzle worker failed')));
  });
  failed.catch(() => undefined);
  return { worker, api: wrap<GeneratorApi>(worker), failed };
}

const TIMEOUT_MS = 20_000;

/** One call to the worker. A worker that failed or hangs is thrown away, so the next call works. */
async function call(gameId: GameId, seed: Seed, difficulty: Difficulty): Promise<string> {
  const w = (current ??= start());
  let timer = 0;
  try {
    return await Promise.race([
      w.api.generate(gameId, seed, difficulty) as Promise<string>,
      w.failed,
      new Promise<never>((_, reject) => {
        timer = window.setTimeout(() => reject(new Error('puzzle took too long')), TIMEOUT_MS);
      }),
    ]);
  } catch (e) {
    w.worker.terminate();
    if (current === w) current = null;
    throw e;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function generatePuzzle(gameId: GameId, seed: Seed, difficulty: Difficulty): Promise<string> {
  // A first failure is usually a dropped download: one quiet second try.
  const raw = await call(gameId, seed, difficulty).catch(() => call(gameId, seed, difficulty));
  markSeen(gameId, raw);
  return raw;
}

/* ---------------- variety: "another one" is never the same again ---------------- */

/** What a puzzle is about, as keys worth not repeating soon. Works for any game that deals from a bank. */
function varietyKeys(gameId: GameId, raw: string): string[] {
  try {
    const p = JSON.parse(raw) as Record<string, unknown>;
    if (gameId === 'crossword' || gameId === 'english-crossword') return (p.entries as { answer: string }[]).map((e) => e.answer);
    if (gameId === 'dartle') return [`cat:${String(p.category)}`];
    if (gameId === 'connections') return (p.groups as { name: string }[]).map((g) => g.name);
    if (Array.isArray(p.questions)) return p.questions.map((q) => JSON.stringify(q));
    if (p.answer !== undefined) return [`answer:${JSON.stringify(p.answer)}`];
    if (typeof p.room === 'string') return [`room:${p.room}`];
    if (typeof p.start === 'string' && typeof p.target === 'string') return [`ladder:${p.start}>${p.target}`];
    if (typeof p.theme === 'string') return [`theme:${p.theme}`];
    if (typeof p.title === 'string') return [`title:${p.title}`];
  } catch {
    // Not JSON: nothing to compare.
  }
  return [];
}

const SEEN_KEEP = 240;
const seenKey = (id: GameId) => `krazy.seen.${id}`;

function seenList(id: GameId): string[] {
  try {
    const list = JSON.parse(localStorage.getItem(seenKey(id)) ?? '[]') as unknown;
    return Array.isArray(list) ? (list as string[]) : [];
  } catch {
    return [];
  }
}

function markSeen(id: GameId, raw: string): void {
  const keys = varietyKeys(id, raw);
  if (!keys.length) return;
  try {
    localStorage.setItem(seenKey(id), JSON.stringify([...seenList(id).filter((x) => !keys.includes(x)), ...keys].slice(-SEEN_KEEP)));
  } catch {
    // Best-effort.
  }
}

/**
 * A seed for a new free game whose subject (category, country, clues, questions...) is as far as
 * possible from what was just played. The seed carries the choice, so a friend who opens the
 * same link gets the same board.
 */
export async function freshSeed(gameId: GameId, difficulty: Difficulty): Promise<Seed> {
  const seen = new Map(seenList(gameId).map((k, i, all) => [k, (i + 1) / all.length]));
  let best: { seed: Seed; cost: number } | null = null;
  for (let i = 0; i < 8; i++) {
    const seed = randomSeed(gameId);
    const keys = varietyKeys(gameId, await call(gameId, seed, difficulty));
    if (!keys.length) return seed;
    // Seen lately costs more than seen long ago.
    const cost = keys.reduce((n, k) => n + (seen.get(k) ?? 0), 0) / keys.length;
    if (cost === 0) return seed;
    if (!best || cost < best.cost) best = { seed, cost };
  }
  return best!.seed;
}
