import type { Difficulty, Rng } from '@krazy/game-sdk';
import { normalize } from '@krazy/lexicon';
import { BANK } from './bank';
import { EXTRA } from './extra';
import { ENGLISH } from './english';
import { HARD } from './hard';

/** Where clues come from: mixed (plain, clever higher up), clever only, or English clues for Hebrew answers. */
export type ClueMode = 'mixed' | 'logic' | 'english';

/*
 * Arrowword (תשחץ) layout. Every square of a fixed grid is a letter, a clue square, or a
 * shaded spare. A clue sits right before its answer, or above, below or beside its first
 * letter with a bent arrow, so answers can run right up to the edges.
 * Column 0 is drawn on the right: an across word runs with rising columns.
 */

export type Arrow = 'w' | 's' | 'sw' | 'nw' | 'ws' | 'es';

export interface Word {
  readonly word: string;
  readonly short: string;
  readonly clue: string;
  /** A clever clue for the upper levels, if one was written. */
  readonly hard?: string;
  /** The English word, for the תרחץ. */
  readonly english?: string;
}

let wordsCache: Word[] | null = null;
export function allWords(): Word[] {
  if (wordsCache) return wordsCache;
  const seen = new Set<string>();
  wordsCache = [];
  for (const [w, short, clue] of [...BANK, ...EXTRA]) {
    const word = normalize(w);
    if (seen.has(word)) continue;
    seen.add(word);
    wordsCache.push({ word, short, clue, hard: HARD[w], english: ENGLISH[w] });
  }
  return wordsCache;
}

export interface Placed extends Word {
  readonly r: number;
  readonly c: number;
  readonly dir: 'across' | 'down';
  readonly clueAt: readonly [number, number];
  readonly arrow: Arrow;
}

const GRID: Record<Difficulty, readonly [number, number]> = { 1: [8, 7], 2: [8, 7], 3: [9, 8], 4: [9, 8], 5: [10, 8] };

/** Where a clue for a word starting at (r, c) may sit, best first, with the arrow it needs. */
function clueSpots(r: number, c: number, dir: 'across' | 'down'): [number, number, Arrow][] {
  return dir === 'across'
    ? [
        [r, c - 1, 'w'],
        [r - 1, c, 'sw'],
        [r + 1, c, 'nw'],
      ]
    : [
        [r - 1, c, 's'],
        [r, c - 1, 'ws'],
        [r, c + 1, 'es'],
      ];
}

/** Clues for a level: plain on the way in, clever higher up; the top levels lean on clever words. */
function levelWords(rng: Rng, difficulty: Difficulty, max: number, mode: ClueMode): Word[] {
  if (mode === 'english') {
    return rng.shuffle(allWords().filter((w) => w.english && w.word.length <= max)).map((w) => ({ ...w, short: w.english!, clue: w.english! }));
  }
  if (mode === 'logic') {
    return rng.shuffle(allWords().filter((w) => w.hard && w.word.length <= max)).map((w) => ({ ...w, short: w.hard!, clue: w.hard! }));
  }
  const pick = (w: Word): Word => {
    const clever = w.hard && (difficulty >= 4 || (difficulty === 3 && rng.next() < 0.5));
    return clever ? { ...w, short: w.hard!, clue: w.hard! } : w;
  };
  const all = allWords().filter((w) => w.word.length <= max);
  // From level 4, words with a clever clue come first; the rest fill the gaps.
  const ordered = difficulty >= 4 ? [...rng.shuffle(all.filter((w) => w.hard)), ...rng.shuffle(all.filter((w) => !w.hard))] : rng.shuffle(all);
  return ordered.map(pick);
}

function attempt(rng: Rng, rows: number, cols: number, difficulty: Difficulty, mode: ClueMode): Placed[] {
  const letter = new Map<string, string>();
  const dirs = new Map<string, Set<string>>();
  const clues = new Map<string, number>();
  const key = (r: number, c: number) => `${r},${c}`;
  const inside = (r: number, c: number) => r >= 0 && c >= 0 && r < rows && c < cols;
  const placed: Placed[] = [];
  const used = new Set<string>();
  const pool = levelWords(rng, difficulty, Math.max(rows, cols), mode);

  const fits = (word: string, r: number, c: number, dir: 'across' | 'down'): number => {
    const dr = dir === 'down' ? 1 : 0, dc = dir === 'across' ? 1 : 0;
    const end = word.length - 1;
    if (!inside(r, c) || !inside(r + dr * end, c + dc * end)) return -1;
    if (letter.has(key(r - dr, c - dc)) || letter.has(key(r + dr * (end + 1), c + dc * (end + 1)))) return -1;
    let crossings = 0;
    for (let k = 0; k <= end; k++) {
      const rr = r + dr * k, cc = c + dc * k, at = key(rr, cc);
      if (clues.has(at)) return -1;
      const here = letter.get(at);
      if (here) {
        if (here !== word[k] || dirs.get(at)?.has(dir)) return -1;
        crossings++;
        continue;
      }
      if (letter.has(key(rr + dc, cc + dr)) || letter.has(key(rr - dc, cc - dr))) return -1;
    }
    return crossings === word.length ? -1 : crossings;
  };

  // A free clue square for the word, never one that its own letters would cover.
  const spotFor = (word: string, r: number, c: number, dir: 'across' | 'down'): [number, number, Arrow] | null => {
    const dr = dir === 'down' ? 1 : 0, dc = dir === 'across' ? 1 : 0;
    const own = new Set([...word].map((_, k) => key(r + dr * k, c + dc * k)));
    for (const [cr, cc, arrow] of clueSpots(r, c, dir)) {
      const at = key(cr, cc);
      if (!inside(cr, cc) || letter.has(at) || own.has(at) || (clues.get(at) ?? 0) >= 2) continue;
      return [cr, cc, arrow];
    }
    return null;
  };

  const place = (w: Word, r: number, c: number, dir: 'across' | 'down', spot: [number, number, Arrow]) => {
    const dr = dir === 'down' ? 1 : 0, dc = dir === 'across' ? 1 : 0;
    [...w.word].forEach((ch, k) => {
      const at = key(r + dr * k, c + dc * k);
      letter.set(at, ch);
      dirs.set(at, (dirs.get(at) ?? new Set()).add(dir));
    });
    clues.set(key(spot[0], spot[1]), (clues.get(key(spot[0], spot[1])) ?? 0) + 1);
    placed.push({ ...w, r, c, dir, clueAt: [spot[0], spot[1]], arrow: spot[2] });
    used.add(w.word);
  };

  // Open along the top, clue in the corner.
  const first = pool.find((w) => w.word.length >= cols - 2 && w.word.length <= cols - 1);
  if (first) place(first, 1, 1, 'across', [1, 0, 'w']);

  for (let pass = 0; pass < 3; pass++) {
    for (const w of pool) {
      if (used.has(w.word)) continue;
      let best: { r: number; c: number; dir: 'across' | 'down'; spot: [number, number, Arrow] }[] = [];
      let bestScore = 0;
      for (const [cell, ch] of letter) {
        const [r, c] = cell.split(',').map(Number) as [number, number];
        for (let k = 0; k < w.word.length; k++) {
          if (w.word[k] !== ch) continue;
          for (const dir of ['across', 'down'] as const) {
            const pr = dir === 'down' ? r - k : r, pc = dir === 'across' ? c - k : c;
            const crossings = fits(w.word, pr, pc, dir);
            if (crossings <= 0) continue;
            const spot = spotFor(w.word, pr, pc, dir);
            if (!spot) continue;
            // Many crossings, long words, and clues that share a square keep the grid tight.
            const score = crossings * 10 + w.word.length * 2 + ((clues.get(key(spot[0], spot[1])) ?? 0) ? 3 : 0) + (spot[2] === 'w' || spot[2] === 's' ? 1 : 0);
            if (score > bestScore) (bestScore = score), (best = [{ r: pr, c: pc, dir, spot }]);
            else if (score === bestScore) best.push({ r: pr, c: pc, dir, spot });
          }
        }
      }
      if (best.length) {
        const b = rng.pick(best);
        place(w, b.r, b.c, b.dir, b.spot);
      }
    }
  }
  return placed;
}

/** The densest of several tries: most letter squares on the board. */
export function buildArrowword(rng: Rng, difficulty: Difficulty, mode: ClueMode = 'mixed'): { rows: number; cols: number; placed: Placed[] } {
  const [rows, cols] = GRID[difficulty];
  let best: Placed[] = [];
  let bestLetters = 0;
  for (let i = 0; i < 10; i++) {
    const placed = attempt(rng.fork(`a${i}`), rows, cols, difficulty, mode);
    const letters = new Set(placed.flatMap((p) => [...p.word].map((_, k) => `${p.r + (p.dir === 'down' ? k : 0)},${p.c + (p.dir === 'across' ? k : 0)}`))).size;
    if (letters > bestLetters) (bestLetters = letters), (best = placed);
  }
  return { rows, cols, placed: best };
}
