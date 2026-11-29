import { BANK, editorial } from '@krazy/game-crossword';
import { compareBy, type Difficulty, type GameModule, type Rng } from '@krazy/game-sdk';
import { normalize } from '@krazy/lexicon';

/*
 * Word magic square (ריבוע קסם מילולי): a 3×3 grid where every row and every column is a word.
 * On early levels the rows and columns are the same words; later all six differ. Each word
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

const N = 3;
const GIVENS: Record<Difficulty, number> = { 1: 3, 2: 2, 3: 3, 4: 2, 5: 1 };

let wordsCache: { words: string[]; clue: Map<string, string> } | null = null;
function words() {
  if (wordsCache) return wordsCache;
  const clue = new Map<string, string>();
  for (const [w, , full] of BANK) {
    const n = normalize(w);
    if (n.length === N && !clue.has(n)) clue.set(n, full);
  }
  // The newspaper bank adds hundreds more three-letter words, each with an adult clue.
  for (const c of editorial().clues) if (c.answer.length === N && !clue.has(c.answer)) clue.set(c.answer, c.clue);
  wordsCache = { words: [...clue.keys()], clue };
  return wordsCache;
}

function findSquare(rng: Rng, symmetric: boolean): string[] | null {
  const { words: list } = words();
  const set = new Set(list);
  const prefixes = new Set(list.flatMap((w) => [w.slice(0, 1), w.slice(0, 2), w]));
  prefixes.add('');
  const order = rng.shuffle(list);
  const rows: string[] = [];
  const go = (): boolean => {
    if (rows.length === N) {
      const cols = Array.from({ length: N }, (_, i) => rows.map((r) => r[i]).join(''));
      if (!cols.every((c) => set.has(c))) return false;
      return symmetric ? cols.every((c, i) => c === rows[i]) : new Set([...rows, ...cols]).size === 2 * N;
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

function generate(rng: Rng, difficulty: Difficulty): WordSquarePuzzle {
  const symmetric = difficulty <= 2;
  const rows = findSquare(rng, symmetric) ?? findSquare(rng, true)!;
  const cols = Array.from({ length: N }, (_, i) => rows.map((r) => r[i]).join(''));
  const { clue } = words();
  const givens = rng.shuffle(Array.from({ length: N * N }, (_, i) => i)).slice(0, GIVENS[difficulty]).sort((a, b) => a - b);
  return {
    rows,
    cols,
    rowClues: rows.map((w) => clue.get(w)!),
    colClues: cols.map((w) => clue.get(w)!),
    symmetric: cols.every((c, i) => c === rows[i]),
    givens,
    difficulty,
  };
}

export const solutionAt = (p: WordSquarePuzzle, cell: number) => p.rows[Math.floor(cell / N)]![cell % N]!;

const isSolved = (p: WordSquarePuzzle, s: WordSquareState) => s.letters.every((ch, i) => ch === solutionAt(p, i));

function applyMove(p: WordSquarePuzzle, s: WordSquareState, move: WordSquareMove): WordSquareState {
  const fixed = (cell: number) => p.givens.includes(cell) || s.revealed.includes(cell);
  const letters = s.letters.slice();
  if (move.kind === 'hint') {
    const cell = letters.findIndex((ch, i) => ch !== solutionAt(p, i));
    if (cell < 0) return s;
    letters[cell] = solutionAt(p, cell);
    return { ...s, letters, revealed: [...s.revealed, cell], moves: s.moves + 1, hintsUsed: s.hintsUsed + 1 };
  }
  if (fixed(move.cell)) return s;
  letters[move.cell] = move.kind === 'type' ? normalize(move.letter) : '';
  return { ...s, letters, moves: s.moves + 1 };
}

export const wordSquare: GameModule<WordSquarePuzzle, WordSquareState, WordSquareMove> = {
  meta: {
    id: 'word-square',
    name: 'ריבוע קסם מילולי',
    tagline: 'כל שורה וכל טור הם מילה',
    howTo: [
      'ריבוע של 3 על 3: כל שורה (מימין לשמאל) וכל טור (מלמעלה למטה) הם מילה.',
      'לכל מילה יש הגדרה. בשלבים הראשונים השורות והטורים הם אותן מילים, ואחר כך כולן שונות.',
      'חלק מהאותיות כבר במקום. בוחרים משבצת ומקלידים.',
      'אות סופית ורגילה נחשבות אותו דבר. רמז חושף אות.',
    ],
    category: 'words',
    minutes: 3,
    parMs: { 1: 60_000, 2: 90_000, 3: 140_000, 4: 200_000, 5: 260_000 },
  },
  competition: {
    rule: 'first-to-solve',
    progress: (p, s) => s.letters.filter((ch, i) => ch === solutionAt(p, i)).length / (N * N),
    result: (p, s, timeMs) => ({ solved: isSolved(p, s), timeMs, moves: s.moves, mistakes: s.mistakes, hintsUsed: s.hintsUsed }),
    compare: compareBy['first-to-solve'],
  },
  generate,
  createState: (p) => ({
    letters: Array.from({ length: N * N }, (_, i) => (p.givens.includes(i) ? solutionAt(p, i) : '')),
    revealed: [],
    moves: 0,
    mistakes: 0,
    hintsUsed: 0,
  }),
  applyMove,
  isSolved,
  hint: (p, s) => (isSolved(p, s) ? null : { kind: 'hint' }),
  nudge: (p, s) => wordSquareNudge(p, s),
  describeSolution: (p) => p.rows.join(' · '),
  serializePuzzle: (p) => JSON.stringify(p),
  deserializePuzzle: (raw) => JSON.parse(raw) as WordSquarePuzzle,
  serializeState: (s) => JSON.stringify(s),
  deserializeState: (raw) => JSON.parse(raw) as WordSquareState,
};

/** A line to look at again, by its clue; never a letter. */
export function wordSquareNudge(p: WordSquarePuzzle, s: WordSquareState): string | null {
  for (let r = 0; r < N; r++) {
    const cells = Array.from({ length: N }, (_, c) => r * N + c);
    if (cells.every((c) => s.letters[c]) && cells.some((c) => s.letters[c] !== solutionAt(p, c))) return `בשורה ${r + 1} (״${p.rowClues[r]}״) יש אות שלא מתאימה.`;
  }
  const empty = s.letters.findIndex((ch) => !ch);
  if (empty < 0) return null;
  const r = Math.floor(empty / N);
  return `[חשבי|חשוב] על ״${p.rowClues[r]}״ (שורה ${r + 1}): האותיות שכבר בעמודות יכולות לעזור.`;
}
