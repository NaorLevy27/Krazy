import { friendlyAnswers, plainClues } from '@krazy/game-crossword';
import { compareBy, dealOne, type Difficulty, type GameModule, type Rng } from '@krazy/game-sdk';
import { normalize } from '@krazy/lexicon';
import squares4 from '../data/squares4.json';

/*
 * Word magic square (ריבוע קסם מילולי): a 3×3 grid where every row and every column is a word.
 * On the first level the rows and columns are the same words, then all six differ, and from
 * level 4 the square is 4×4. Each word
 * has a clue, and some letters start filled in.
 */

export interface WordSquarePuzzle {
  readonly rows: readonly string[];
  readonly cols: readonly string[];
  readonly rowClues: readonly string[];
  readonly colClues: readonly string[];
  /** Rows equal columns: one clue per line. */
  readonly symmetric: boolean;
  readonly givens: readonly number[];
  readonly difficulty: Difficulty;
}

export interface WordSquareState {
  readonly letters: readonly string[];
  readonly revealed: readonly number[];
  readonly moves: number;
  readonly mistakes: number;
  readonly hintsUsed: number;
}

export type WordSquareMove =
  | { readonly kind: 'type'; readonly cell: number; readonly letter: string }
  | { readonly kind: 'clear'; readonly cell: number }
  | { readonly kind: 'hint' };

/** 3×3 with shared words, then six different ones, then 4×4 squares. */
const SHAPE: Record<Difficulty, { n: 3 | 4; symmetric: boolean; givens: number }> = {
  1: { n: 3, symmetric: true, givens: 2 },
  2: { n: 3, symmetric: false, givens: 3 },
  3: { n: 3, symmetric: false, givens: 1 },
  4: { n: 4, symmetric: true, givens: 3 },
  5: { n: 4, symmetric: false, givens: 3 },
};
export const sizeOf = (p: WordSquarePuzzle) => p.rows.length;

let threes: string[] | null = null;
/** Everyday three-letter words with a plain clue. */
const threeLetterWords = () => (threes ??= [...friendlyAnswers()].filter((w) => w.length === 3 && plainClues(w, 3).length > 0));

/** A random 3×3 square: symmetric, or with six different words. */
function findSquare(rng: Rng, symmetric: boolean): string[] | null {
  const N = 3;
  const list = threeLetterWords();
  const set = new Set(list);
  const prefixes = new Set(list.flatMap((w) => [w.slice(0, 1), w.slice(0, 2), w]));
  const order = rng.shuffle(list);
  const rows: string[] = [];
  const go = (): boolean => {
    if (rows.length === N) {
      const cols = Array.from({ length: N }, (_, i) => rows.map((r) => r[i]).join(''));
      if (!cols.every((c) => set.has(c))) return false;
      return symmetric ? new Set(rows).size === N : new Set([...rows, ...cols]).size === 2 * N;
    }
    for (const w of order) {
      if (symmetric && rows.some((r, i) => r[rows.length] !== w[i])) continue;
      if (!Array.from({ length: N }, (_, i) => rows.map((r) => r[i]).join('') + w[i]).every((p) => prefixes.has(p))) continue;
      rows.push(w);
      if (go()) return true;
      rows.pop();
    }
    return false;
  };
  return go() ? rows.slice() : null;
}

const columnsOf = (rows: readonly string[]) => rows.map((_, i) => rows.map((r) => r[i]).join(''));
const split = (flat: string) => [0, 4, 8, 12].map((i) => flat.slice(i, i + 4));

/** The words of a square: 3×3 found on the spot, 4×4 dealt from the ready-made list. */
function squareFor(rng: Rng, difficulty: Difficulty): string[] {
  const { n, symmetric } = SHAPE[difficulty];
  if (n === 3) return findSquare(rng, symmetric) ?? findSquare(rng, true)!;
  const usable = (flat: string) => {
    const rows = split(flat);
    return [...rows, ...columnsOf(rows)].every((w) => plainClues(w, 3).length > 0);
  };
  const { symmetric: same, double } = squares4 as { symmetric: string[]; double: string[] };
  const rows = split(dealOne('word-square', (symmetric ? same : double).filter(usable), difficulty, rng));
  // A square with eight different words reads just as well turned on its side.
  return !symmetric && rng.next() < 0.5 ? columnsOf(rows) : rows;
}

function generate(rng: Rng, difficulty: Difficulty): WordSquarePuzzle {
  const { n, givens: count } = SHAPE[difficulty];
  const rows = squareFor(rng, difficulty);
  const cols = columnsOf(rows);
  const top = difficulty <= 2 ? 2 : 3;
  const chosen = new Map<string, string>();
  const clue = (w: string) => {
    if (!chosen.has(w)) {
      const plain = plainClues(w, top);
      chosen.set(w, rng.pick(plain.length ? plain : plainClues(w, 3)));
    }
    return chosen.get(w)!;
  };
  // One given per row and column at most, so no word starts half solved.
  const order = rng.shuffle(Array.from({ length: n }, (_, i) => i));
  const givens = rng
    .shuffle(order.map((c, r) => r * n + c))
    .slice(0, count)
    .sort((a, b) => a - b);
  return { rows, cols, rowClues: rows.map(clue), colClues: cols.map(clue), symmetric: cols.every((c, i) => c === rows[i]), givens, difficulty };
}

export const solutionAt = (p: WordSquarePuzzle, cell: number) => p.rows[Math.floor(cell / sizeOf(p))]![cell % sizeOf(p)]!;

const isSolved = (p: WordSquarePuzzle, s: WordSquareState) => s.letters.every((ch, i) => ch === solutionAt(p, i));

function applyMove(p: WordSquarePuzzle, s: WordSquareState, move: WordSquareMove): WordSquareState {
  const fixed = (cell: number) => p.givens.includes(cell) || s.revealed.includes(cell);
  const letters = s.letters.slice();
  const n = sizeOf(p);
  if (move.kind === 'hint') {
    const cell = letters.findIndex((ch, i) => ch !== solutionAt(p, i));
    if (cell < 0) return s;
    letters[cell] = solutionAt(p, cell);
    return { ...s, letters, revealed: [...s.revealed, cell], moves: s.moves + 1, hintsUsed: s.hintsUsed + 1 };
  }
  if (fixed(move.cell)) return s;
  letters[move.cell] = move.kind === 'type' ? normalize(move.letter) : '';
  // In a square with shared words, cell (r, c) and cell (c, r) are one letter: write both.
  if (p.symmetric) {
    const twin = (move.cell % n) * n + Math.floor(move.cell / n);
    if (!fixed(twin)) letters[twin] = letters[move.cell]!;
  }
  // The last letter in, and it doesn't work out: one mistake.
  const missed = move.kind === 'type' && s.letters.some((ch) => !ch) && letters.every(Boolean) && letters.some((ch, i) => ch !== solutionAt(p, i));
  return { ...s, letters, moves: s.moves + 1, mistakes: s.mistakes + (missed ? 1 : 0) };
}

export const wordSquare: GameModule<WordSquarePuzzle, WordSquareState, WordSquareMove> = {
  meta: {
    id: 'word-square',
    name: 'ריבוע קסם מילולי',
    tagline: 'כל שורה וכל טור הם מילה',
    howTo: [
      'כל שורה (מימין לשמאל) וכל טור (מלמעלה למטה) הם מילה. בשלבים הגבוהים הריבוע גדל ל־4 על 4.',
      'לכל מילה יש הגדרה. כשכתוב ״שורה וטור״, אותה מילה נכתבת בשניהם ומספיק למלא פעם אחת.',
      'חלק מהאותיות כבר במקום. בוחרים משבצת ומקלידים.',
      'אות סופית ורגילה נחשבות אותו דבר. ',
    ],
    category: 'words',
    minutes: 3,
    parMs: { 1: 75_000, 2: 120_000, 3: 150_000, 4: 210_000, 5: 300_000 },
  },
  competition: {
    rule: 'first-to-solve',
    progress: (p, s) => s.letters.filter((ch, i) => ch === solutionAt(p, i)).length / s.letters.length,
    result: (p, s, timeMs) => ({ solved: isSolved(p, s), timeMs, moves: s.moves, mistakes: s.mistakes, hintsUsed: s.hintsUsed }),
    compare: compareBy['first-to-solve'],
  },
  generate,
  createState: (p) => ({
    letters: Array.from({ length: sizeOf(p) ** 2 }, (_, i) => (p.givens.includes(i) ? solutionAt(p, i) : '')),
    revealed: [],
    moves: 0,
    mistakes: 0,
    hintsUsed: 0,
  }),
  applyMove,
  isSolved,
  hint: (p, s) => (isSolved(p, s) ? null : { kind: 'hint' }),
  nudge: (p, s, lv) => wordSquareNudge(p, s, lv),
  describeSolution: (p) => p.rows.join(' · '),
  serializePuzzle: (p) => JSON.stringify(p),
  deserializePuzzle: (raw) => JSON.parse(raw) as WordSquarePuzzle,
  serializeState: (s) => JSON.stringify(s),
  deserializeState: (raw) => JSON.parse(raw) as WordSquareState,
};

/** About one word, saying more each time: which one, how it stands, then a letter among three. */
export function wordSquareNudge(p: WordSquarePuzzle, s: WordSquareState, level = 0): string | null {
  const n = sizeOf(p);
  const lines = [
    ...p.rows.map((_, r) => ({ name: p.symmetric ? `מילה ${r + 1}` : `שורה ${r + 1}`, clue: p.rowClues[r]!, cells: Array.from({ length: n }, (_, c) => r * n + c) })),
    ...(p.symmetric ? [] : p.cols.map((_, c) => ({ name: `טור ${c + 1}`, clue: p.colClues[c]!, cells: Array.from({ length: n }, (_, r) => r * n + c) }))),
  ];
  const off = lines.find((l) => l.cells.every((c) => s.letters[c]) && l.cells.some((c) => s.letters[c] !== solutionAt(p, c)));
  if (off) {
    if (level === 0) return 'אחת המילים המלאות לא מתאימה להגדרה שלה.';
    const bad = off.cells.findIndex((c) => s.letters[c] !== solutionAt(p, c));
    return level === 1 ? `המילה ב${off.name} לא מתאימה ל״${off.clue}״.` : `ב${off.name} כדאי להחליף את האות ה־${bad + 1}.`;
  }
  const open = lines.map((l) => ({ ...l, have: l.cells.filter((c) => s.letters[c]).length })).filter((l) => l.have < n);
  const best = open.sort((a, b) => b.have - a.have)[0];
  if (!best) return null;
  if (level === 0) return `כדאי להתחיל מ${best.name}: ״${best.clue}״. ${best.have === 0 ? 'עוד אין בה אותיות.' : best.have === 1 ? 'אות אחת כבר במקום.' : `${best.have} אותיות כבר במקום.`}`;
  const cell = best.cells.find((c) => !s.letters[c])!;
  const letter = solutionAt(p, cell);
  if (level === 1) {
    const others = [...'אבגדהוזחטיכלמנסעפצקרשת'].filter((ch) => ch !== letter);
    const at = (cell * 7 + letter.charCodeAt(0)) % 10;
    const three = [letter, others[at]!, others[at + 11]!].sort();
    return `ב${best.name}, האות ה־${best.cells.indexOf(cell) + 1} היא אחת מאלה: ${three.join(', ')}.`;
  }
  return `ב${best.name} (״${best.clue}״), האות ה־${best.cells.indexOf(cell) + 1} היא ${letter}.`;
}
