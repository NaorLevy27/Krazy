import type { Difficulty, Rng } from '@krazy/game-sdk';
import { normalize } from '@krazy/lexicon';
import { BANK } from './bank';
import { EXTRA } from './extra';
import { ENGLISH } from './english';
import { ENGLISH_MORE } from './english2';
import { ENGLISH_EXTRA } from './english3';

const englishFor = (written: string): string | undefined => ENGLISH[written] ?? ENGLISH_MORE[written] ?? ENGLISH_EXTRA[written];
import { assignClues, cluesByAnswer, editorial, mixError, MIX_BY_LEVEL, subjectSpread, SUBJECT_CAP, TIERS, type Clue, type Tier } from './editorial';
import { LIBRARY, type LibraryWord } from './library';

/** Where clues come from: mixed (plain, clever higher up), clever only, or English clues for Hebrew answers. */
export type ClueMode = 'mixed' | 'english';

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
  /** The English word, for the English grid. */
  readonly english?: string;
  /** Editorial clues to choose from, once the grid is laid out. */
  readonly options?: readonly Clue[];
  /** The editorial clue chosen for this puzzle. */
  readonly chosen?: Clue;
}

/** Answers used in the last few puzzles: drawn only when nothing else fits. */
let recent = new Set<string>();
export function setRecentAnswers(answers: Iterable<string>): void {
  recent = new Set([...answers].map(normalize));
}

const editorialCache = new Map<Difficulty, { words: Word[]; weight: Map<string, number> }>();
/** One word per editorial answer, weighted so a random fill lands near the level's mix. */
function editorialWords(level: Difficulty) {
  const cached = editorialCache.get(level);
  if (cached) return cached;
  const words = [...cluesByAnswer()].map(([word, options]) => ({ word, short: options[0]!.clue, clue: options[0]!.clue, options }));
  const has = (w: Word, t: Tier) => w.options!.some((c) => c.tier === t);
  const share = Object.fromEntries(TIERS.map((t) => [t, words.filter((w) => has(w, t)).length / words.length || 1])) as Record<Tier, number>;
  const mix = MIX_BY_LEVEL[level];
  const weight = new Map(words.map((w) => [w.word, 0.05 + Math.max(...TIERS.filter((t) => has(w, t)).map((t) => mix[t] / share[t]))]));
  const out = { words, weight };
  editorialCache.set(level, out);
  return out;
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
    wordsCache.push({ word, short, clue, english: englishFor(w) });
  }
  // Editorial answers that only the English grid knows how to clue.
  for (const c of editorial().clues) {
    const english = englishFor(c.written);
    if (seen.has(c.answer) || !english) continue;
    seen.add(c.answer);
    wordsCache.push({ word: c.answer, short: c.clue, clue: c.clue, english });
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

/** Grid sizes per level: square and newspaper-sized, about 40 clues at 10x10 and 48 at 11x11. The English grid stays smaller: its word list is short. */
const GRID: Record<ClueMode, Record<Difficulty, readonly [number, number]>> = {
  mixed: { 1: [10, 10], 2: [10, 10], 3: [10, 10], 4: [11, 11], 5: [11, 11] },
  english: { 1: [8, 7], 2: [8, 7], 3: [9, 8], 4: [9, 8], 5: [10, 8] },
};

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

/** The candidate words for one attempt, in the order the filler tries them. */
function levelWords(rng: Rng, difficulty: Difficulty, max: number, mode: ClueMode): Word[] {
  if (mode === 'english') {
    return rng.shuffle(allWords().filter((w) => w.english && w.word.length <= max)).map((w) => ({ ...w, short: w.english!, clue: w.english! }));
  }
  // Weighted shuffle: harder-to-come-by tiers surface more often; recent answers sink.
  const { words, weight } = editorialWords(difficulty);
  return words
    .filter((w) => w.word.length <= max)
    .map((w) => ({ w, k: -Math.log(1 - rng.next()) / (weight.get(w.word)! * (recent.has(w.word) ? 0.02 : 1)) }))
    .sort((a, b) => a.k - b.k)
    .map((x) => x.w);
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

/** Chooses the editorial clue of every placed word, aiming at the level's mix. */
function withClues(rng: Rng, placed: Placed[], level: Difficulty): Placed[] {
  if (!placed.every((p) => p.options)) return placed;
  // A clue may not give away another answer in the same grid ("אריה" for ארי beside אריה).
  const answers = new Set(placed.map((p) => p.word));
  const fair = (p: Placed) => {
    const ok = p.options!.filter((c) => !c.clue.split(/[\s,־״"׳'()]+/).some((w) => w && w !== p.word && answers.has(normalize(w))));
    return ok.length ? ok : p.options!;
  };
  const chosen = assignClues(
    placed.map(fair),
    (n) => rng.int(0, n - 1),
    level,
  );
  return placed.map((p, i) => ({ ...p, chosen: chosen[i]!, short: chosen[i]!.clue, clue: chosen[i]!.clue }));
}

/** The two-letter words the grid library leans on most (אי, מר, מן…): a grid gets a few, not a crowd. */
let fillerCache: Set<string> | null = null;
function fillers(): Set<string> {
  if (fillerCache) return fillerCache;
  const n = new Map<string, number>();
  for (const lib of Object.values(LIBRARY.mixed)) for (const g of lib.grids) for (const w of g) if (w[0].length === 2) n.set(w[0], (n.get(w[0]) ?? 0) + 1);
  return (fillerCache = new Set([...n].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([w]) => w)));
}
const FILLER_FREE = 4;

/** How good a dealt grid is: on the level's mix, spread across subjects, new to the player, not crowded with fillers. */
function quality(placed: Placed[], level: Difficulty): number {
  const letters = new Set(placed.flatMap((p) => [...p.word].map((_, k) => `${p.r + (p.dir === 'down' ? k : 0)},${p.c + (p.dir === 'across' ? k : 0)}`))).size;
  const crowd2 = Math.max(0, placed.filter((p) => fillers().has(p.word)).length - FILLER_FREE);
  const repeats = placed.filter((p) => recent.has(p.word)).length;
  const clues = placed.map((p) => p.chosen).filter((c): c is Clue => !!c);
  if (clues.length < placed.length) return letters - 3 * repeats;
  const spread = subjectSpread(clues);
  const crowd = Math.max(0, spread.share - SUBJECT_CAP) * clues.length;
  return letters - 10 * mixError(clues.map((c) => c.tier), level) - 8 * crowd - 3 * repeats - 3 * crowd2;
}

/** A library grid as placed words, optionally transposed (rows become columns). */
function fromLibrary(grid: readonly LibraryWord[], flip: boolean, mode: ClueMode): Placed[] | null {
  const byWord = mode === 'english' ? new Map(allWords().map((w) => [w.word, w])) : null;
  const clues = mode === 'english' ? null : cluesByAnswer();
  const out: Placed[] = [];
  const T: Record<Arrow, Arrow> = { w: 's', s: 'w', sw: 'ws', ws: 'sw', nw: 'es', es: 'nw' };
  for (const [word, r, c, d, cr, cc, arrow] of grid) {
    let base: Word;
    if (byWord) {
      const w = byWord.get(word);
      if (!w?.english) return null;
      base = { ...w, short: w.english, clue: w.english };
    } else {
      const options = clues!.get(word);
      if (!options) return null;
      base = { word, short: options[0]!.clue, clue: options[0]!.clue, options };
    }
    const dir = (d === 0) !== flip ? 'across' : 'down';
    out.push(
      flip
        ? { ...base, r: c, c: r, dir, clueAt: [cc, cr], arrow: T[arrow as Arrow] }
        : { ...base, r, c, dir, clueAt: [cr, cc], arrow: arrow as Arrow },
    );
  }
  return out;
}

/**
 * Deals a puzzle: a full grid from the library (every square a letter or a clue), the best of a
 * handful for the level's mix and the player's recent answers. Without a library for the size,
 * falls back to building a criss-cross grid on the spot.
 */
export function buildArrowword(rng: Rng, difficulty: Difficulty, mode: ClueMode = 'mixed'): { rows: number; cols: number; placed: Placed[] } {
  const [rows, cols] = GRID[mode][difficulty];
  // The level's own size first; while that shelf is still thin, the nearest size helps out.
  const libs = Object.values(LIBRARY[mode]).filter((l) => l.grids.length);
  const own = libs.find((l) => l.rows === rows && l.cols === cols);
  const near = libs.filter((l) => l !== own).sort((a, b) => Math.abs(a.rows - rows) - Math.abs(b.rows - rows))[0];
  const shelves = [own, (!own || own.grids.length < 40) && near].filter((l): l is NonNullable<typeof own> => !!l);
  if (shelves.length) {
    let best: { rows: number; cols: number; placed: Placed[] } | null = null;
    let bestScore = -Infinity;
    for (let i = 0; i < (difficulty >= 4 ? 56 : 28); i++) {
      const lib = shelves[i % shelves.length]!;
      // Portrait phones: keep a grid standing up (more rows than columns); a square one may turn either way.
      const flip = lib.rows < lib.cols || (lib.rows === lib.cols && rng.next() < 0.5);
      const raw = fromLibrary(lib.grids[rng.int(0, lib.grids.length - 1)]!, flip, mode);
      if (!raw) continue;
      const placed = withClues(rng.fork(`c${i}`), raw, difficulty);
      const score = quality(placed, difficulty) - (lib === own ? 0 : 12);
      if (score > bestScore) (bestScore = score), (best = { rows: flip ? lib.cols : lib.rows, cols: flip ? lib.rows : lib.cols, placed });
    }
    if (best) return best;
  }
  let best: Placed[] = [];
  let bestScore = -Infinity;
  for (let i = 0; i < 12; i++) {
    const placed = withClues(rng.fork(`c${i}`), attempt(rng.fork(`a${i}`), rows, cols, difficulty, mode), difficulty);
    const score = quality(placed, difficulty);
    if (score > bestScore) (bestScore = score), (best = placed);
  }
  return { rows, cols, placed: best };
}
