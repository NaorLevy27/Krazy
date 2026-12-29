import type { Difficulty, GameId } from './types';

export type Seed = string;

/** Local calendar day as YYYY-MM-DD, so both phones agree on "today" in the same time zone. */
export function localDay(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** The daily puzzle: identical for both players, which is what makes every daily a duel. */
export function dailySeed(gameId: GameId, difficulty: Difficulty, date: Date = new Date()): Seed {
  return `daily:${localDay(date)}:${gameId}:${difficulty}`;
}

/** A fresh seed for free play or a challenge link. */
export function randomSeed(gameId: GameId): Seed {
  const bytes = new Uint32Array(2);
  crypto.getRandomValues(bytes);
  return `free:${gameId}:${bytes[0]!.toString(36)}${bytes[1]!.toString(36)}`;
}

/** Stages: a fixed path of puzzles per game, the same for everyone, getting harder as it goes. */
export const STAGES_PER_LEVEL = 30;
/** Stages per game: thirty for each of the five levels, no more than the boards behind them can fill. Free games have no end. */
export const STAGE_COUNT = 5 * STAGES_PER_LEVEL;

export function stageSeed(gameId: GameId, stage: number, variant = 0): Seed {
  return `stage:${gameId}:${stage}${variant > 0 ? `~${variant}` : ''}`;
}

/** Stage 1–30 easy, 31–60 medium, and so on up to Krazy. */
export function stageDifficulty(stage: number): Difficulty {
  return Math.min(5, 1 + Math.floor((stage - 1) / STAGES_PER_LEVEL)) as Difficulty;
}

const STAGE_SEED = /^stage:[^:]+:(\d+)(?:~(\d+))?$/;

/** The stage number a seed belongs to, if it is a stage seed. */
export function stageOf(seed: Seed): number | null {
  const m = STAGE_SEED.exec(seed);
  return m ? Number(m[1]) : null;
}

/** The first stages of a game are for learning it: the first hint in each is free. */
export const LEARNING_STAGES = 10;
export const isLearning = (seed: Seed) => (stageOf(seed) ?? Infinity) <= LEARNING_STAGES;

/** 0 for a stage's own board, 1 and up for the new boards dealt after a loss or a replay. */
export function variantOf(seed: Seed): number {
  return Number(STAGE_SEED.exec(seed)?.[2] ?? 0);
}
