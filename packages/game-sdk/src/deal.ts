import { createRng, type Rng } from './rng';
import { dailyOf, stageOf, STAGES_PER_LEVEL, variantOf, type Seed } from './seed';
import type { Difficulty } from './types';

/*
 * Dealing from a finite bank (songs, questions, countries, boards). Picking at random for each
 * stage repeats a subject within a few stages; dealing walks through the whole bank in a fixed
 * shuffled order, and starts a new order only once every item has been used.
 *
 * `generate(rng, difficulty)` doesn't know its seed, so the shell announces it first with
 * `setDealSeed`. Without a seed (or for daily and free games) the pick falls back to a day-based
 * walk or to the random source, so a seed always gives one and the same puzzle everywhere.
 */

let current: Seed = '';

/** Called by whoever generates a puzzle, right before `generate`. */
export function setDealSeed(seed: Seed): void {
  current = seed;
}

const DAY = 86_400_000;

/** The place of a seed in its series: stage within its level, or the day; null for free games. */
export function dealIndex(difficulty: Difficulty, seed: Seed = current): number | null {
  const stage = stageOf(seed);
  // A retry (variant) jumps to the far side of the bank instead of taking the next stage's item.
  if (stage !== null) return stage - 1 - (difficulty - 1) * STAGES_PER_LEVEL + variantOf(seed) * 10_007;
  const day = /^daily:(\d{4})-(\d{2})-(\d{2}):/.exec(seed);
  if (day) return Math.floor(Date.UTC(Number(day[1]), Number(day[2]) - 1, Number(day[3])) / DAY) + (dailyOf(seed)?.attempt ?? 0) * 10_007;
  return null;
}

/** `count` items for this seed; consecutive seeds never share one until the bank runs out. */
export function dealMany<T>(name: string, pool: readonly T[], count: number, difficulty: Difficulty, rng: Rng): T[] {
  if (pool.length === 0) throw new RangeError(`deal(${name}): empty pool`);
  const n = Math.min(count, pool.length);
  const index = dealIndex(difficulty);
  if (index === null) return rng.shuffle(pool).slice(0, n);
  const kind = current.startsWith('daily:') ? 'daily' : 'stage';
  const perRound = Math.max(1, Math.floor(pool.length / n));
  const order = (r: number) => createRng(`deal:${kind}:${name}:${difficulty}:${r}`).shuffle(pool);
  const round = Math.floor(index / perRound);
  const slot = index % perRound;
  let items = order(round);
  if (round > 0 && perRound > 3) {
    // Whatever closed the last round doesn't open this one.
    const gap = Math.min(perRound - 1, Math.max(1, Math.floor(perRound / 3))) * n;
    const late = new Set(order(round - 1).slice(perRound * n - gap, perRound * n));
    items = [...items.filter((x) => !late.has(x)), ...items.filter((x) => late.has(x))];
  }
  return items.slice(slot * n, slot * n + n);
}

export function dealOne<T>(name: string, pool: readonly T[], difficulty: Difficulty, rng: Rng): T {
  return dealMany(name, pool, 1, difficulty, rng)[0]!;
}
