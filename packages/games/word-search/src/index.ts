import { compareBy, dealOne, type Difficulty, type GameModule, type Rng } from '@krazy/game-sdk';
import { normalize, THEMES } from '@krazy/lexicon';

/*
 * Word search (תפזורת) on a themed list. Column 0 is drawn on the right, so "forward" along a
 * row is the Hebrew reading direction. Higher levels open diagonals and backwards words.
 */

export interface Placement {
  readonly word: string;
  readonly start: number;
  readonly end: number;
}

export interface WordSearchPuzzle {
  readonly size: number;
  readonly theme: string;
  readonly letters: readonly string[];
  readonly words: readonly Placement[];
  readonly difficulty: Difficulty;
}

export interface WordSearchState {
  readonly found: readonly number[];
  readonly hinted: readonly number[];
  readonly moves: number;
  readonly hintsUsed: number;
}

export type WordSearchMove = { readonly kind: 'select'; readonly from: number; readonly to: number } | { readonly kind: 'hint' };

const SIZE: Record<Difficulty, number> = { 1: 8, 2: 9, 3: 10, 4: 11, 5: 12 };
const COUNT: Record<Difficulty, number> = { 1: 8, 2: 10, 3: 12, 4: 14, 5: 16 };

type Dir = readonly [number, number];
const FORWARD: Dir = [0, 1];
const DOWN: Dir = [1, 0];
const ALL: readonly Dir[] = [[0, 1], [1, 0], [1, 1], [1, -1], [0, -1], [-1, 0], [-1, -1], [-1, 1]];
const DIRS: Record<Difficulty, readonly Dir[]> = {
  1: [FORWARD, DOWN, [1, 1]],
  2: [FORWARD, DOWN, [1, 1], [1, -1], [0, -1]],
  3: ALL,
  4: ALL,
  5: ALL,
};

/** Filler roughly follows Hebrew letter frequency, so hidden words don't stand out. */
/** No final letters anywhere in the grid: a letter can end one word and sit inside another. */
const FILLER = 'אאאבבגדדהההההוווווזחחטיייייככלללללמממממנננססעעפפצקקררררשששתתתמנכ';

/** The cells from `from` to `to`, if they lie on one straight row, column or diagonal. */
export function lineCells(size: number, from: number, to: number): number[] | null {
  const r0 = Math.floor(from / size), c0 = from % size;
  const r1 = Math.floor(to / size), c1 = to % size;
  const dr = Math.sign(r1 - r0), dc = Math.sign(c1 - c0);
  const len = Math.max(Math.abs(r1 - r0), Math.abs(c1 - c0));
  if (r0 + dr * len !== r1 || c0 + dc * len !== c1) return null;
  return Array.from({ length: len + 1 }, (_, k) => (r0 + dr * k) * size + c0 + dc * k);
}

function occurrences(size: number, letters: readonly string[], word: string): number {
  const chars = [...normalize(word)];
  let n = 0;
  for (let cell = 0; cell < size * size; cell++) {
    const r = Math.floor(cell / size), c = cell % size;
    for (const [dr, dc] of ALL) {
      let ok = true;
      for (let k = 0; k < chars.length && ok; k++) {
        const rr = r + dr * k, cc = c + dc * k;
        ok = rr >= 0 && cc >= 0 && rr < size && cc < size && letters[rr * size + cc] === chars[k];
      }
      if (ok) n++;
    }
  }
  return n;
}

function generate(rng: Rng, difficulty: Difficulty): WordSearchPuzzle {
  const size = SIZE[difficulty];
  const target = COUNT[difficulty];
  for (let attempt = 0; ; attempt++) {
    const sub = rng.fork(`w${attempt}`);
    const usable = THEMES.filter((t) => t.words.filter((w) => [...w].length <= size).length >= target + 2);
    // The stage's own theme first; if its words won't fit together, any other.
    const theme = attempt < 25 ? dealOne('word-search', usable, difficulty, rng.fork('theme')) : sub.pick(usable);
    const pool = sub
      .shuffle(theme.words.filter((w) => [...w].length <= size && [...w].reverse().join('') !== w))
      .slice(0, target + 4)
      .sort((a, b) => [...b].length - [...a].length);
    const grid: (string | null)[] = new Array(size * size).fill(null);
    const words: Placement[] = [];
    for (const word of pool) {
      if (words.length === target) break;
      // Skip words hidden inside one already placed, or containing one: they'd be found twice.
      if (words.some((p) => p.word.includes(word) || word.includes(p.word))) continue;
      const chars = [...normalize(word)];
      // Every spot the word fits; crossing letters already on the board is preferred, so
      // words climb over one another and share letters, like a real word search.
      const fits: { cells: number[]; shared: number }[] = [];
      for (const [dr, dc] of DIRS[difficulty]) {
        for (let r = 0; r < size; r++) {
          for (let c = 0; c < size; c++) {
            const rEnd = r + dr * (chars.length - 1), cEnd = c + dc * (chars.length - 1);
            if (rEnd < 0 || cEnd < 0 || rEnd >= size || cEnd >= size) continue;
            const cells = chars.map((_, k) => (r + dr * k) * size + c + dc * k);
            if (!cells.every((cell, k) => grid[cell] === null || grid[cell] === chars[k])) continue;
            const shared = cells.filter((cell) => grid[cell] !== null).length;
            // Never lay a word entirely on top of letters already there.
            if (shared === cells.length) continue;
            fits.push({ cells, shared });
          }
        }
      }
      if (!fits.length) continue;
      const crossing = fits.filter((f) => f.shared > 0);
      const pick = crossing.length && (words.length > 0 && sub.next() < 0.75) ? sub.pick(crossing) : sub.pick(fits);
      pick.cells.forEach((cell, k) => (grid[cell] = chars[k]!));
      words.push({ word, start: pick.cells[0]!, end: pick.cells[pick.cells.length - 1]! });
    }
    if (words.length < target) continue;
    const letters = grid.map((ch) => ch ?? FILLER[sub.int(0, FILLER.length - 1)]!);
    if (!words.every((p) => occurrences(size, letters, p.word) === 1)) continue;
    // Shown in reading order of the list, shortest first.
    words.sort((a, b) => [...a.word].length - [...b.word].length || a.word.localeCompare(b.word, 'he'));
    return { size, theme: theme.name, letters, words, difficulty };
  }
}

function applyMove(p: WordSearchPuzzle, s: WordSearchState, move: WordSearchMove): WordSearchState {
  if (move.kind === 'hint') {
    const open = p.words.map((_, i) => i).filter((i) => !s.found.includes(i));
    const fresh = open.find((i) => !s.hinted.includes(i));
    if (fresh !== undefined) return { ...s, hinted: [...s.hinted, fresh], moves: s.moves + 1, hintsUsed: s.hintsUsed + 1 };
    // Every open word already shows its first letter: the next hint reveals one whole.
    const first = open[0];
    if (first === undefined) return s;
    return { ...s, found: [...s.found, first], moves: s.moves + 1, hintsUsed: s.hintsUsed + 1 };
  }
  const cells = lineCells(p.size, move.from, move.to);
  if (!cells || cells.length < 2) return s;
  const index = p.words.findIndex(
    (w, i) => !s.found.includes(i) && ((w.start === move.from && w.end === move.to) || (w.start === move.to && w.end === move.from)),
  );
  // Not a word on the list: nothing to undo, so nothing is recorded.
  if (index === -1) return s;
  return { ...s, found: [...s.found, index], moves: s.moves + 1 };
}

const isSolved = (p: WordSearchPuzzle, s: WordSearchState) => s.found.length === p.words.length;

export const wordSearch: GameModule<WordSearchPuzzle, WordSearchState, WordSearchMove> = {
  meta: {
    id: 'word-search',
    name: 'תפזורת',
    tagline: 'למצוא את כל המילים המסתתרות',
    howTo: [
      'כל המילים ברשימה מסתתרות בלוח, לפי הנושא שלמעלה.',
      'גוררים את האצבע מהאות הראשונה של מילה ועד האחרונה, בקו ישר.',
      'מילים נקראות מימין לשמאל, מלמעלה למטה ובאלכסון. מהרמה הבינונית יש גם מילים הפוכות.',
      'מילים יכולות לחצות זו את זו ולחלוק אותיות.',
    ],
    category: 'words',
    minutes: 4,
    parMs: { 1: 60_000, 2: 100_000, 3: 150_000, 4: 220_000, 5: 300_000 },
  },
  competition: {
    rule: 'first-to-solve',
    progress: (p, s) => s.found.length / p.words.length,
    result: (p, s, timeMs) => ({ solved: isSolved(p, s), timeMs, moves: s.moves, mistakes: 0, hintsUsed: s.hintsUsed }),
    compare: compareBy['first-to-solve'],
  },
  generate,
  createState: () => ({ found: [], hinted: [], moves: 0, hintsUsed: 0 }),
  applyMove,
  isSolved,
  hint: (p, s) => (isSolved(p, s) ? null : { kind: 'hint' }),
  nudge: (p, s, lv) => wordSearchNudge(p, s, lv),
  serializePuzzle: (p) => JSON.stringify(p),
  deserializePuzzle: (raw) => JSON.parse(raw) as WordSearchPuzzle,
  serializeState: (s) => JSON.stringify(s),
  deserializeState: (raw) => JSON.parse(raw) as WordSearchState,
};

/** Which part of the board a word hides in, and which way it runs; never its cells. */
export function wordSearchNudge(p: WordSearchPuzzle, s: WordSearchState, level = 0): string | null {
  const i = p.words.findIndex((_, k) => !s.found.includes(k));
  if (i < 0) return null;
  const w = p.words[i]!;
  const r = Math.floor(w.start / p.size), c = w.start % p.size;
  const top = r < p.size / 2 ? 'בחצי העליון' : 'בחצי התחתון';
  // Column 0 is drawn on the right.
  const side = c < p.size / 2 ? 'מימין' : 'משמאל';
  const r1 = Math.floor(w.end / p.size), c1 = w.end % p.size;
  const way = r === r1 ? 'בשורה' : c === c1 ? 'בטור' : 'באלכסון';
  if (level === 0) return `״${w.word}״ מתחילה ${top} של הלוח, ${side}, ונקראת ${way}.`;
  if (level === 1) return `״${w.word}״ מתחילה בשורה ${r + 1} מלמעלה, ונקראת ${way}.`;
  // Column 0 is drawn on the right.
  return `״${w.word}״ מתחילה בשורה ${r + 1} מלמעלה, במשבצת ה־${c + 1} מימין, ונקראת ${way}.`;
}
