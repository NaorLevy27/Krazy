import { compareBy, type Difficulty, type GameModule, type Rng } from '@krazy/game-sdk';
import { normalize } from '@krazy/lexicon';
import { buildArrowword, setRecentAnswers, type Arrow, type ClueMode } from './arrow';
import type { Subject, Tier } from './editorial';

export { setRecentAnswers };
export * from './editorial';
import { BANK } from './bank';

export type { Arrow };

/*
 * Hebrew criss-cross crossword. Column 0 is drawn on the right, so an across word runs with
 * rising columns, in reading order. Letters are compared without final forms, so a word may
 * end with ם where another word crosses it with מ.
 */

export interface Entry {
  readonly number: number;
  readonly dir: 'across' | 'down';
  readonly cells: readonly number[];
  readonly answer: string;
  /** The full clue, shown in the bar. */
  readonly clue: string;
  /** A word or two, written in the grid square before the answer, as in a תשחץ. */
  readonly short: string;
  /** The square holding the short clue, with an arrow into the answer. */
  readonly clueCell: number;
  /** How the arrow runs from the clue square to the first letter. */
  readonly arrow: Arrow;
  /** Editorial tier and subject of the clue (not set for the English grid). */
  readonly tier?: Tier;
  readonly subject?: Subject;
}

export interface CrosswordPuzzle {
  readonly rows: number;
  readonly cols: number;
  /** The normalised letter of each cell, or '' for a block. */
  readonly solution: readonly string[];
  readonly entries: readonly Entry[];
  /** Squares holding clues: one or two entry indices each. */
  readonly clueCells: readonly { readonly cell: number; readonly entries: readonly number[] }[];
  readonly difficulty: Difficulty;
}

export interface CrosswordState {
  readonly letters: readonly string[];
  /** Cells marked wrong by the last check, cleared as they're retyped. */
  readonly wrong: readonly number[];
  readonly revealed: readonly number[];
  /** Letters are checked as they're typed; a wrong one shows at once and counts. */
  readonly auto?: boolean;
  readonly moves: number;
  readonly mistakes: number;
  readonly hintsUsed: number;
}

export type CrosswordMove =
  | { readonly kind: 'type'; readonly cell: number; readonly letter: string }
  | { readonly kind: 'clear'; readonly cell: number }
  | { readonly kind: 'check' }
  | { readonly kind: 'auto'; readonly on: boolean }
  | { readonly kind: 'reveal'; readonly cell?: number };

function generateWith(mode: ClueMode, rng: Rng, difficulty: Difficulty): CrosswordPuzzle {
  const { rows, cols, placed } = buildArrowword(rng, difficulty, mode);
  const at = (r: number, c: number) => r * cols + c;
  const solution = new Array<string>(rows * cols).fill('');
  const cellsOf = (p: (typeof placed)[number]) => [...p.word].map((_, k) => at(p.r + (p.dir === 'down' ? k : 0), p.c + (p.dir === 'across' ? k : 0)));
  for (const p of placed) cellsOf(p).forEach((cell, k) => (solution[cell] = p.word[k]!));
  // Clues in reading order of their squares.
  const order = placed.map((p) => ({ p, cell: at(p.clueAt[0], p.clueAt[1]) })).sort((a, b) => a.cell - b.cell || (a.p.dir === 'across' ? -1 : 1));
  const entries: Entry[] = order.map(({ p, cell }, i) => ({
    number: i + 1,
    dir: p.dir,
    cells: cellsOf(p),
    answer: p.word,
    clue: p.clue,
    short: p.short,
    clueCell: cell,
    arrow: p.arrow,
    ...(p.chosen ? { tier: p.chosen.tier, subject: p.chosen.subject } : {}),
  }));
  const byCell = new Map<number, number[]>();
  entries.forEach((e, i) => byCell.set(e.clueCell, [...(byCell.get(e.clueCell) ?? []), i]));
  const clueCells = [...byCell].map(([cell, list]) => ({ cell, entries: list }));
  return { rows, cols, solution, entries, clueCells, difficulty };
}

const isSolved = (p: CrosswordPuzzle, s: CrosswordState) => p.solution.every((ch, i) => ch === '' || s.letters[i] === ch);

function applyMove(p: CrosswordPuzzle, s: CrosswordState, move: CrosswordMove): CrosswordState {
  const letters = s.letters.slice();
  switch (move.kind) {
    case 'type': {
      if (p.solution[move.cell] === '' || s.revealed.includes(move.cell)) return s;
      letters[move.cell] = normalize(move.letter);
      const rest = s.wrong.filter((c) => c !== move.cell);
      if (s.auto && letters[move.cell] !== p.solution[move.cell]) return { ...s, letters, wrong: [...rest, move.cell], moves: s.moves + 1, mistakes: s.mistakes + 1 };
      return { ...s, letters, wrong: rest, moves: s.moves + 1 };
    }
    case 'clear': {
      if (s.revealed.includes(move.cell) || !letters[move.cell]) return s;
      letters[move.cell] = '';
      return { ...s, letters, wrong: s.wrong.filter((c) => c !== move.cell), moves: s.moves + 1 };
    }
    case 'auto': {
      // Turning it on marks what is already wrong, at no cost.
      const wrong = move.on ? p.solution.map((ch, i) => (ch && letters[i] && letters[i] !== ch ? i : -1)).filter((i) => i >= 0) : [];
      return { ...s, auto: move.on, wrong };
    }
    case 'check': {
      const wrong = p.solution.map((ch, i) => (ch && letters[i] && letters[i] !== ch ? i : -1)).filter((i) => i >= 0);
      return { ...s, wrong, moves: s.moves + 1, mistakes: s.mistakes + (wrong.length ? 1 : 0) };
    }
    case 'reveal': {
      const ok = (i: number) => p.solution[i] !== '' && letters[i] !== p.solution[i];
      const cell = move.cell !== undefined && ok(move.cell) ? move.cell : p.solution.findIndex((_, i) => ok(i));
      if (cell < 0) return s;
      letters[cell] = p.solution[cell]!;
      return {
        ...s,
        letters,
        wrong: s.wrong.filter((c) => c !== cell),
        revealed: [...s.revealed, cell],
        moves: s.moves + 1,
        hintsUsed: s.hintsUsed + 1,
      };
    }
  }
}

function makeCrossword(mode: ClueMode, meta: GameModule<CrosswordPuzzle, CrosswordState, CrosswordMove>['meta']): GameModule<CrosswordPuzzle, CrosswordState, CrosswordMove> {
  return {
  meta,
  competition: {
    rule: 'first-to-solve',
    progress: (p, s) => {
      const total = p.solution.filter(Boolean).length;
      return p.solution.filter((ch, i) => ch && s.letters[i] === ch).length / total;
    },
    result: (p, s, timeMs) => ({ solved: isSolved(p, s), timeMs, moves: s.moves, mistakes: s.mistakes, hintsUsed: s.hintsUsed }),
    compare: compareBy['first-to-solve'],
  },
  generate: (rng, d) => generateWith(mode, rng, d),
  createState: (p) => ({ letters: p.solution.map(() => ''), wrong: [], revealed: [], moves: 0, mistakes: 0, hintsUsed: 0 }),
  applyMove,
  isSolved,
  hint: (p, s) => (isSolved(p, s) ? null : { kind: 'reveal' }),
  serializePuzzle: (p) => JSON.stringify(p),
  deserializePuzzle: (raw) => JSON.parse(raw) as CrosswordPuzzle,
  serializeState: (s) => JSON.stringify(s),
  deserializeState: (raw) => JSON.parse(raw) as CrosswordState,
};
}

export const crossword = makeCrossword('mixed', {
    id: 'crossword',
    name: 'תשחץ',
    tagline: 'הגדרות בתוך המשבצות, חצים לתשובות',
    howTo: [
      'כמו בתשחץ של העיתון: ההגדרה כתובה במשבצת, והחץ מראה לאן התשובה הולכת.',
      'נוגעים בהגדרה או במשבצת. ההגדרה המלאה מופיעה למעלה, ונגיעה נוספת מחליפה בין מאוזן למאונך.',
      'מקלידים במקלדת. אות סופית ורגילה נחשבות אותו דבר.',
      '״בדיקה״ מסמנת אותיות שגויות ונחשבת טעות אחת. אפשר גם להפעיל בדיקה אוטומטית. רמז חושף את האות במשבצת שבחרת.',
    ],
    daily: true,
    category: 'words',
    minutes: 6,
    parMs: { 1: 120_000, 2: 200_000, 3: 300_000, 4: 420_000, 5: 600_000 },
  });

export const englishCrossword = makeCrossword('english', {
  id: 'english-crossword',
  name: 'תשחץ באנגלית',
  tagline: 'הגדרה באנגלית, תשובה בעברית',
  howTo: [
    'תשחץ שבו כל הגדרה היא מילה באנגלית, והתשובה היא התרגום שלה לעברית.',
    'למשל Moon זה ירח, ו־Book זה ספר.',
    'ההגדרה מופיעה גם למעלה. נגיעה נוספת במשבצת מחליפה כיוון.',
    'אפשר להפעיל בדיקה אוטומטית. רמז חושף אות.',
  ],
  category: 'words',
  minutes: 5,
  parMs: { 1: 100_000, 2: 150_000, 3: 220_000, 4: 300_000, 5: 400_000 },
});

/** True if a cell's letter is the last of every word through it: then it shows in final form. */
export function endsAllWords(p: CrosswordPuzzle, cell: number): boolean {
  const through = p.entries.filter((e) => e.cells.includes(cell));
  return through.length > 0 && through.every((e) => e.cells[e.cells.length - 1] === cell);
}
export { BANK };

/**
 * The final editorial check on a built grid. Returns every problem found; a puzzle that reaches
 * a player has none.
 */
export function puzzleProblems(p: CrosswordPuzzle): string[] {
  const out: string[] = [];
  const answers = new Set<string>();
  const clueSquares = new Set(p.clueCells.map((c) => c.cell));
  for (const e of p.entries) {
    if (!e.clue.trim() || !e.short.trim()) out.push(`entry ${e.number} has no clue`);
    if (e.cells.length !== e.answer.length) out.push(`${e.answer}: length does not match its cells`);
    const read = e.cells.map((c) => p.solution[c]).join('');
    if (read !== e.answer) out.push(`${e.answer}: grid reads ${read}`);
    if (answers.has(e.answer)) out.push(`${e.answer}: appears twice`);
    answers.add(e.answer);
    if (e.cells.some((c) => clueSquares.has(c))) out.push(`${e.answer}: runs through a clue square`);
    if (p.solution[e.clueCell]) out.push(`${e.answer}: clue square holds a letter`);
    if (e.answer !== normalize(e.answer)) out.push(`${e.answer}: not normalised`);
  }
  // As in print, every square is a letter or a clue: nothing is left blank.
  const blanks = p.solution.filter((ch, i) => !ch && !clueSquares.has(i)).length;
  if (blanks) out.push(`${blanks} blank squares`);
  // Every clue square carries one or two clues.
  for (const c of p.clueCells) if (c.entries.length < 1 || c.entries.length > 2) out.push(`clue square ${c.cell} holds ${c.entries.length} clues`);
  // Every letter square belongs to at least one answer.
  const covered = new Set(p.entries.flatMap((e) => e.cells));
  p.solution.forEach((ch, i) => ch && !covered.has(i) && out.push(`orphan letter at ${i}`));
  return out;
}
