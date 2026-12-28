import { dealIndex, dealOne, type Difficulty, type Rng } from '@krazy/game-sdk';
import { normalize } from '@krazy/lexicon';
import { BANK } from './bank';
import { EXTRA } from './extra';
import { ENGLISH } from './english';
import { ENGLISH_MORE } from './english2';
import { ENGLISH_EXTRA } from './english3';

const englishFor = (written: string): string | undefined => ENGLISH[written] ?? ENGLISH_MORE[written] ?? ENGLISH_EXTRA[written];
import { assignClues, cluesByAnswer, editorial, isReligious, mixError, MIX_BY_LEVEL, subjectSpread, SUBJECT_CAP, TIERS, type Clue, type Tier } from './editorial';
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

/**
 * Grid sizes per level, always taller than wide so squares stay big on a phone: about 24 clues
 * on 9x7 and 31 on 10x8.
 */
const GRID: Record<ClueMode, Record<Difficulty, readonly [number, number]>> = {
  mixed: { 1: [9, 7], 2: [9, 7], 3: [10, 8], 4: [10, 8], 5: [10, 8] },
  english: { 1: [8, 7], 2: [8, 7], 3: [9, 8], 4: [9, 8], 5: [9, 8] },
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
    .map((w) => ({ w, k: -Math.log(1 - rng.next()) / (weight.get(w.word)!) }))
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

/** The longest clue that reads well in half a square. */
const HALF = 17;

/** Chooses the editorial clue of every placed word, aiming at the level's mix. */
function withClues(rng: Rng, placed: Placed[], level: Difficulty): Placed[] {
  if (!placed.every((p) => p.options)) return placed;
  // A clue may not give away another answer in the same grid ("אריה" for ארי beside אריה).
  const answers = new Set(placed.map((p) => p.word));
  const sharing = new Map<string, number>();
  for (const p of placed) sharing.set(p.clueAt.join(), (sharing.get(p.clueAt.join()) ?? 0) + 1);
  // At most one word in ten may be clued from the Bible or tradition, and none on the easy levels.
  let religious = level >= 3 ? Math.floor(placed.length / 10) : 0;
  const keep = (list: readonly Clue[], test: (c: Clue) => boolean) => {
    const ok = list.filter(test);
    return ok.length ? ok : list;
  };
  const top = level === 1 ? 2 : level === 2 ? 3 : level === 3 ? 4 : 5;
  const options = placed.map((p) => {
    let list: readonly Clue[] = p.options!;
    const allow = religious > 0 && rng.next() < 0.12;
    if (allow) religious--;
    else list = keep(list, (c) => !isReligious(c));
    list = keep(list, (c) => c.tier <= top);
    // Higher up, a word that has a trickier clue doesn't get its plain one.
    if (level >= 4) list = keep(list, (c) => c.tier >= level - 2);
    list = keep(list, (c) => !c.clue.split(/[\s,־״"׳'()]+/).some((w) => w && w !== p.word && answers.has(normalize(w))));
    if (sharing.get(p.clueAt.join())! > 1) list = keep(list, (c) => c.clue.length <= HALF);
    return list;
  });
  const chosen = assignClues(options, (n) => rng.int(0, n - 1), level);
  return placed.map((p, i) => ({ ...p, chosen: chosen[i]!, short: chosen[i]!.clue, clue: chosen[i]!.clue }));
}

/** How far a set of clues is from the level's mix, and how much it leans on one subject. */
function strain(placed: Placed[], level: Difficulty): number {
  const clues = placed.map((p) => p.chosen).filter((c): c is Clue => !!c);
  if (clues.length < placed.length) return 0;
  const spread = subjectSpread(clues.filter((c) => c.subject !== 'lang'));
  return mixError(clues.map((c) => c.tier), level) + Math.max(0, spread.share - SUBJECT_CAP) * clues.length;
}

/** A library grid as placed words; null if one of its words has lost its clue. */
function fromLibrary(grid: readonly LibraryWord[], mode: ClueMode): Placed[] | null {
  const byWord = mode === 'english' ? englishByWord() : null;
  const clues = mode === 'english' ? null : clueIndex();
  const out: Placed[] = [];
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
    out.push({ ...base, r, c, dir: d === 0 ? 'across' : 'down', clueAt: [cr, cc], arrow: arrow as Arrow });
  }
  return out;
}

let englishIndex: Map<string, Word> | null = null;
const englishByWord = () => (englishIndex ??= new Map(allWords().map((w) => [w.word, w])));
let clueCache: Map<string, Clue[]> | null = null;
const clueIndex = () => (clueCache ??= cluesByAnswer());

/** How demanding an English word is: the basic list, the wider one, then the rest; long words up one. */
function englishTier(english: string, basic: ReadonlySet<string>, more: ReadonlySet<string>): number {
  return (basic.has(english) ? 1 : more.has(english) ? 2 : 3) + (english.length > 8 ? 1 : 0);
}
const hardnessCache = new Map<object, number>();
function englishHardness(grid: readonly LibraryWord[], byWord: ReadonlyMap<string, Word>, basic: ReadonlySet<string>, more: ReadonlySet<string>): number {
  const known = hardnessCache.get(grid);
  if (known !== undefined) return known;
  const sum = grid.reduce((n, [w]) => n + englishTier(byWord.get(w)?.english ?? '', basic, more), 0) / grid.length;
  hardnessCache.set(grid, sum);
  return sum;
}

/** The grids a level deals from. Levels that share a size split its shelf, so no grid is met twice. */
function shelfOf(mode: ClueMode, difficulty: Difficulty) {
  const [rows, cols] = GRID[mode][difficulty];
  const lib = Object.values(LIBRARY[mode]).find((l) => l.rows === rows && l.cols === cols);
  if (!lib) return null;
  const sharing = ([1, 2, 3, 4, 5] as const).filter((d) => GRID[mode][d][0] === rows && GRID[mode][d][1] === cols);
  const place = sharing.indexOf(difficulty);
  let grids = lib.grids;
  if (mode === 'english') {
    // Easier words first: each level gets the next slice.
    const byWord = englishByWord();
    const basic = new Set(Object.values(ENGLISH)), more = new Set(Object.values(ENGLISH_MORE));
    grids = [...grids].sort((a, b) => englishHardness(a, byWord, basic, more) - englishHardness(b, byWord, basic, more));
    const size = Math.floor(grids.length / sharing.length);
    grids = grids.slice(place * size, place === sharing.length - 1 ? undefined : (place + 1) * size);
  } else grids = grids.filter((_, i) => i % sharing.length === place);
  return { rows, cols, grids };
}

/**
 * Deals a puzzle: the next full grid from the level's shelf (every square a letter or a clue),
 * then the best of a few ways to clue it. The same seed always gives the same puzzle, on every
 * phone. Without a library for the size, falls back to building a criss-cross grid on the spot.
 */
export function buildArrowword(rng: Rng, difficulty: Difficulty, mode: ClueMode = 'mixed'): { rows: number; cols: number; placed: Placed[] } {
  const [rows, cols] = GRID[mode][difficulty];
  const shelf = shelfOf(mode, difficulty);
  if (shelf) {
    const top = difficulty === 1 ? 2 : 3;
    const plain = (g: Placed[]) => mode === 'english' || g.every((p) => p.options!.some((c) => c.tier <= 3 && !isReligious(c)));
    const all = shelf.grids.map((g) => fromLibrary(g, mode)).filter((g): g is Placed[] => !!g && plain(g));
    // On the first level nearly every word has a plain clue.
    const easy = all.filter((g) => mode === 'english' || g.filter((p) => p.options!.some((c) => c.tier <= top && !isReligious(c))).length >= g.length - 2);
    const usable = difficulty === 1 && easy.length >= 12 ? easy : all;
    if (usable.length) {
      const raw = dealOne(`crossword-${mode}`, usable, difficulty, rng.fork('grid'));
      // Once the shelf comes round again the same grid gets fresh clues.
      const lap = Math.floor((dealIndex(difficulty) ?? 0) / usable.length);
      let best = raw;
      let bestStrain = Infinity;
      for (let i = 0; i < 24; i++) {
        const placed = withClues(rng.fork(`c${lap}:${i}`), raw, difficulty);
        const n = strain(placed, difficulty);
        if (n < bestStrain) (bestStrain = n), (best = placed);
      }
      return { rows, cols, placed: best };
    }
  }
  let best: Placed[] = [];
  for (let i = 0; i < 12; i++) {
    const placed = withClues(rng.fork(`c${i}`), attempt(rng.fork(`a${i}`), rows, cols, difficulty, mode), difficulty);
    if (placed.length > best.length) best = placed;
  }
  return { rows, cols, placed: best };
}
