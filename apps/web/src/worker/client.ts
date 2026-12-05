import { randomSeed, type Difficulty, type GameId, type Seed } from '@krazy/game-sdk';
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
  if (!REMEMBERS.has(gameId)) {
    const raw = await getApi().generate(gameId, seed, difficulty);
    markSeen(gameId, raw);
    return raw;
  }
  const raw = await getApi().generate(gameId, seed, difficulty, recentAnswers(gameId).flat());
  remember(gameId, raw);
  return raw;
}

/* ---------------- variety: "another one" is never the same again ---------------- */

/** Games whose puzzles have a subject worth not repeating soon, and how to read it. */
function varietyKey(gameId: GameId, raw: string): string | null {
  try {
    const p = JSON.parse(raw) as Record<string, unknown>;
    if (gameId === 'dartle') return `cat:${String(p.category)}`;
    if (gameId === 'connections') return p.board ? `board:${String(p.board)}` : `groups:${(p.groups as { name: string }[]).map((g) => g.name).sort().join('|')}`;
    if (typeof p.answer === 'string') return `answer:${p.answer}`;
    if (gameId === 'magnitudle') return `q:${JSON.stringify(p.questions)}`;
    if (typeof p.room === 'string') return `room:${p.room}`;
    if (typeof p.start === 'string' && typeof p.target === 'string') return `ladder:${p.start}>${p.target}`;
    if (typeof p.theme === 'string') return `theme:${p.theme}`;
  } catch {
    // Not JSON: nothing to compare.
  }
  return null;
}

const SEEN_KEEP = 12;
const seenKey = (id: GameId) => `krazy.seen.${id}`;

function seenList(id: GameId): string[] {
  try {
    return JSON.parse(localStorage.getItem(seenKey(id)) ?? '[]') as string[];
  } catch {
    return [];
  }
}

function markSeen(id: GameId, raw: string): void {
  const k = varietyKey(id, raw);
  if (!k) return;
  try {
    localStorage.setItem(seenKey(id), JSON.stringify([...seenList(id).filter((x) => x !== k), k].slice(-SEEN_KEEP)));
  } catch {
    // Best-effort.
  }
}

/** Games where a fresh seed is checked against what was just played. */
const VARIED = new Set<GameId>(['dartle', 'connections', 'magnitudle', 'bordle', 'worldle', 'globle', 'wordle', 'escape-room', 'word-ladder', 'word-search', 'nachshir', 'nachshir-en', 'travle']);

/**
 * A seed for a new free game whose subject (category, country, board, question...) wasn't
 * among the last few played. Tries a handful of seeds and keeps the least recently seen.
 */
export async function freshSeed(gameId: GameId, difficulty: Difficulty): Promise<Seed> {
  if (!VARIED.has(gameId)) return randomSeed(gameId);
  const seen = seenList(gameId);
  let best: { seed: Seed; age: number } | null = null;
  for (let i = 0; i < 10; i++) {
    const seed = randomSeed(gameId);
    const k = varietyKey(gameId, await getApi().generate(gameId, seed, difficulty));
    const at = k ? seen.indexOf(k) : -1;
    if (at < 0) return seed;
    if (!best || at < best.age) best = { seed, age: at };
  }
  return best!.seed;
}
