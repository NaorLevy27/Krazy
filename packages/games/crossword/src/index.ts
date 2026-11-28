import { compareBy, type Difficulty, type GameModule, type Rng } from '@krazy/game-sdk';
import { normalize } from '@krazy/lexicon';
import { BANK } from './bank';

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
  readonly moves: number;
  readonly mistakes: number;
  readonly hintsUsed: number;
}

export type CrosswordMove =
  | { readonly kind: 'type'; readonly cell: number; readonly letter: string }
  | { readonly kind: 'clear'; readonly cell: number }
  | { readonly kind: 'check' }
  | { readonly kind: 'reveal'; readonly cell?: number };

const SIZE: Record<Difficulty, number> = { 1: 7, 2: 7, 3: 8, 4: 8, 5: 9 };
const TARGET: Record<Difficulty, number> = { 1: 7, 2: 8, 3: 10, 4: 12, 5: 14 };

interface Placed {
  word: string;
  clue: string;
  short: string;
  r: number;
  c: number;
  dir: 'across' | 'down';
}

function build(rng: Rng, n: number, target: number): Placed[] {
  const grid = new Map<string, string>();
  const dirs = new Map<string, Set<string>>();
  const key = (r: number, c: number) => `${r},${c}`;
  const at = (r: number, c: number) => grid.get(key(r, c));
  const placed: Placed[] = [];
  const pool = rng.shuffle(BANK.filter(([w]) => w.length <= n).map(([w, short, clue]) => ({ word: normalize(w), short, clue })));
  const used = new Set<string>();

  const fits = (word: string, r: number, c: number, dir: 'across' | 'down'): number => {
    const dr = dir === 'down' ? 1 : 0, dc = dir === 'across' ? 1 : 0;
    const end = word.length - 1;
    if (r < 0 || c < 0 || r + dr * end >= n || c + dc * end >= n) return -1;
    if (at(r - dr, c - dc) || at(r + dr * (end + 1), c + dc * (end + 1))) return -1;
    let crossings = 0;
    for (let k = 0; k <= end; k++) {
      const rr = r + dr * k, cc = c + dc * k;
      const here = at(rr, cc);
      if (here) {
        // A shared cell must be a true crossing, never two words lying along each other.
        if (here !== word[k] || dirs.get(key(rr, cc))?.has(dir)) return -1;
        crossings++;
        continue;
      }
      // A new letter may not touch a neighbour sideways: that would make a two-letter non-word.
      if (at(rr + dc, cc + dr) || at(rr - dc, cc - dr)) return -1;
    }
    return crossings === word.length ? -1 : crossings;
  };

  const place = (p: Placed) => {
    const dr = p.dir === 'down' ? 1 : 0, dc = p.dir === 'across' ? 1 : 0;
    [...p.word].forEach((ch, k) => {
      const at = key(p.r + dr * k, p.c + dc * k);
      grid.set(at, ch);
      dirs.set(at, (dirs.get(at) ?? new Set()).add(p.dir));
    });
    placed.push(p);
    used.add(p.word);
  };

  // Start with a long word across the middle.
  const first = pool.find((e) => e.word.length >= Math.min(5, n - 1));
  if (!first) return placed;
  place({ ...first, r: Math.floor(n / 2), c: rng.int(0, n - first.word.length), dir: 'across' });

  for (let pass = 0; pass < 3 && placed.length < target; pass++) {
    for (const e of pool) {
      if (placed.length >= target) break;
      if (used.has(e.word)) continue;
      let best: Placed[] = [], bestScore = 0;
      for (const [cell, ch] of grid) {
        const [r, c] = cell.split(',').map(Number) as [number, number];
        for (let k = 0; k < e.word.length; k++) {
          if (e.word[k] !== ch) continue;
          for (const dir of ['across', 'down'] as const) {
            const pr = dir === 'down' ? r - k : r, pc = dir === 'across' ? c - k : c;
            const score = fits(e.word, pr, pc, dir);
            if (score <= 0) continue;
            // Prefer more crossings, and longer words for a fuller grid.
            const s = score * 10 + e.word.length;
            if (s > bestScore) {
              bestScore = s;
              best = [{ ...e, r: pr, c: pc, dir }];
            } else if (s === bestScore) best.push({ ...e, r: pr, c: pc, dir });
          }
        }
      }
      if (best.length) place(rng.pick(best));
    }
  }
  return placed;
}

function layout(placed: Placed[], difficulty: Difficulty): CrosswordPuzzle | null {
  const cellsOf = (p: Placed) => [...p.word].map((_, k) => [p.r + (p.dir === 'down' ? k : 0), p.c + (p.dir === 'across' ? k : 0)] as const);
  // Each clue sits in the square just before its answer, so the bounds include those squares.
  const before = (p: Placed) => [p.r - (p.dir === 'down' ? 1 : 0), p.c - (p.dir === 'across' ? 1 : 0)] as const;
  const all = [...placed.flatMap(cellsOf), ...placed.map(before)];
  const r0 = Math.min(...all.map(([r]) => r)), c0 = Math.min(...all.map(([, c]) => c));
  const rows = Math.max(...all.map(([r]) => r)) - r0 + 1, cols = Math.max(...all.map(([, c]) => c)) - c0 + 1;
  const at = (r: number, c: number) => (r - r0) * cols + c - c0;
  const solution = new Array<string>(rows * cols).fill('');
  for (const p of placed) cellsOf(p).forEach(([r, c], k) => (solution[at(r, c)] = p.word[k]!));

  // Number word starts in reading order.
  const starts = placed.map((p) => ({ p, cell: at(p.r, p.c) })).sort((a, b) => a.cell - b.cell || (a.p.dir === 'across' ? -1 : 1));
  const numberOf = new Map<number, number>();
  for (const { cell } of starts) if (!numberOf.has(cell)) numberOf.set(cell, numberOf.size + 1);
  const entries: Entry[] = starts.map(({ p, cell }) => {
    const [br, bc] = before(p);
    return {
      number: numberOf.get(cell)!,
      dir: p.dir,
      cells: cellsOf(p).map(([r, c]) => at(r, c)),
      answer: p.word,
      clue: p.clue,
      short: p.short,
      clueCell: at(br, bc),
    };
  });
  const byCell = new Map<number, number[]>();
  entries.forEach((e, i) => byCell.set(e.clueCell, [...(byCell.get(e.clueCell) ?? []), i]));
  // A square fits two clues at most.
  if ([...byCell.values()].some((list) => list.length > 2)) return null;
  const clueCells = [...byCell].map(([cell, list]) => ({ cell, entries: list }));
  return { rows, cols, solution, entries, clueCells, difficulty };
}

function generate(rng: Rng, difficulty: Difficulty): CrosswordPuzzle {
  const n = SIZE[difficulty];
  const target = TARGET[difficulty];
  let best: CrosswordPuzzle | null = null;
  for (let attempt = 0; attempt < 16; attempt++) {
    const placed = build(rng.fork(`x${attempt}`), n, target);
    const puzzle = layout(placed, difficulty);
    if (puzzle && (!best || puzzle.entries.length > best.entries.length)) best = puzzle;
    if (best && best.entries.length >= target) break;
  }
  return best!;
}

const isSolved = (p: CrosswordPuzzle, s: CrosswordState) => p.solution.every((ch, i) => ch === '' || s.letters[i] === ch);

function applyMove(p: CrosswordPuzzle, s: CrosswordState, move: CrosswordMove): CrosswordState {
  const letters = s.letters.slice();
  switch (move.kind) {
    case 'type': {
      if (p.solution[move.cell] === '' || s.revealed.includes(move.cell)) return s;
      letters[move.cell] = normalize(move.letter);
      return { ...s, letters, wrong: s.wrong.filter((c) => c !== move.cell), moves: s.moves + 1 };
    }
    case 'clear': {
      if (s.revealed.includes(move.cell) || !letters[move.cell]) return s;
      letters[move.cell] = '';
      return { ...s, letters, wrong: s.wrong.filter((c) => c !== move.cell), moves: s.moves + 1 };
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

export const crossword: GameModule<CrosswordPuzzle, CrosswordState, CrosswordMove> = {
  meta: {
    id: 'crossword',
    name: 'תשחץ',
    tagline: 'הגדרות בתוך המשבצות, חצים לתשובות',
    howTo: [
      'כמו בתשחץ של העיתון: ההגדרה כתובה במשבצת, והחץ מראה לאן התשובה הולכת.',
      'נוגעים בהגדרה או במשבצת. ההגדרה המלאה מופיעה למעלה, ונגיעה נוספת מחליפה בין מאוזן למאונך.',
      'מקלידים במקלדת. אות סופית ורגילה נחשבות אותו דבר.',
      '״בדיקה״ מסמנת אותיות שגויות ונחשבת טעות אחת. רמז חושף את האות במשבצת שבחרת.',
    ],
    daily: true,
    category: 'words',
    minutes: 6,
    parMs: { 1: 120_000, 2: 200_000, 3: 300_000, 4: 420_000, 5: 600_000 },
  },
  competition: {
    rule: 'first-to-solve',
    progress: (p, s) => {
      const total = p.solution.filter(Boolean).length;
      return p.solution.filter((ch, i) => ch && s.letters[i] === ch).length / total;
    },
    result: (p, s, timeMs) => ({ solved: isSolved(p, s), timeMs, moves: s.moves, mistakes: s.mistakes, hintsUsed: s.hintsUsed }),
    compare: compareBy['first-to-solve'],
  },
  generate,
  createState: (p) => ({ letters: p.solution.map(() => ''), wrong: [], revealed: [], moves: 0, mistakes: 0, hintsUsed: 0 }),
  applyMove,
  isSolved,
  hint: (p, s) => (isSolved(p, s) ? null : { kind: 'reveal' }),
  serializePuzzle: (p) => JSON.stringify(p),
  deserializePuzzle: (raw) => JSON.parse(raw) as CrosswordPuzzle,
  serializeState: (s) => JSON.stringify(s),
  deserializeState: (raw) => JSON.parse(raw) as CrosswordState,
};

/** True if a cell's letter is the last of every word through it: then it shows in final form. */
export function endsAllWords(p: CrosswordPuzzle, cell: number): boolean {
  const through = p.entries.filter((e) => e.cells.includes(cell));
  return through.length > 0 && through.every((e) => e.cells[e.cells.length - 1] === cell);
}
export { BANK };
