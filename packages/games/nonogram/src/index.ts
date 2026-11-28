import { compareBy, type Difficulty, type GameModule, type Rng } from '@krazy/game-sdk';
import { PICTURES } from './pictures';
import { drawScene } from './scenes';

export { PICTURES };

/*
 * Nonogram: shade cells so each row and column shows its runs, revealing a drawing. Every
 * drawing is checked to be solvable by line logic alone: one answer, never a guess.
 */

export type Cell = 0 | 1 | 2; // unknown, filled, crossed

export interface NonoPuzzle {
  readonly rows: number;
  readonly cols: number;
  readonly solution: readonly (0 | 1)[];
  readonly rowClues: readonly (readonly number[])[];
  readonly colClues: readonly (readonly number[])[];
  readonly difficulty: Difficulty;
  /** What the drawing shows, revealed on solving. */
  readonly title: string;
}

export interface NonoState {
  readonly cells: readonly Cell[];
  readonly moves: number;
  readonly mistakes: number;
  readonly hintsUsed: number;
}

export type NonoMove = { readonly kind: 'set'; readonly cell: number; readonly value: Cell } | { readonly kind: 'hint' };

/** Board sizes per level; a level may mix two so hand-drawn pictures fit in. */
const SIZES: Record<Difficulty, readonly number[]> = { 1: [7, 8], 2: [9, 10], 3: [10, 12], 4: [12, 13], 5: [13, 14] };

export function cluesOf(line: readonly number[]): number[] {
  const out: number[] = [];
  let run = 0;
  for (const v of line) {
    if (v === 1) run++;
    else if (run) {
      out.push(run);
      run = 0;
    }
  }
  if (run) out.push(run);
  return out.length ? out : [0];
}

/** Every way to lay the runs on a line of `n` cells that agrees with what is known (-1 = unknown). */
function arrangements(clue: readonly number[], known: readonly number[]): number[][] {
  const n = known.length;
  const runs = clue[0] === 0 ? [] : clue;
  const out: number[][] = [];
  const line = new Array<number>(n).fill(0);
  const place = (k: number, from: number) => {
    if (k === runs.length) {
      for (let i = from; i < n; i++) if (known[i] === 1) return;
      out.push(line.slice());
      return;
    }
    const len = runs[k]!;
    const rest = runs.slice(k + 1).reduce((s, x) => s + x + 1, 0);
    for (let start = from; start + len + rest <= n; start++) {
      let ok = true;
      for (let i = from; i < start; i++) if (known[i] === 1) ok = false;
      for (let i = start; i < start + len; i++) if (known[i] === 0) ok = false;
      if (start + len < n && known[start + len] === 1) ok = false;
      if (!ok) continue;
      for (let i = start; i < start + len; i++) line[i] = 1;
      if (start + len < n) line[start + len] = 0;
      place(k + 1, start + len + 1);
      for (let i = start; i < start + len; i++) line[i] = 0;
      if (known[start] === 1) break; // a run cannot start after a known filled cell it skipped
    }
  };
  place(0, 0);
  return out;
}

/** Solves by repeated line logic; returns the grid, or null if logic alone gets stuck. */
export function lineSolve(rows: number, cols: number, rowClues: readonly (readonly number[])[], colClues: readonly (readonly number[])[]): number[] | null {
  const grid = new Array<number>(rows * cols).fill(-1);
  for (let changed = true; changed; ) {
    changed = false;
    const lines: { cells: number[]; clue: readonly number[] }[] = [
      ...rowClues.map((clue, r) => ({ clue, cells: Array.from({ length: cols }, (_, c) => r * cols + c) })),
      ...colClues.map((clue, c) => ({ clue, cells: Array.from({ length: rows }, (_, r) => r * cols + c) })),
    ];
    for (const { cells, clue } of lines) {
      const known = cells.map((i) => grid[i]!);
      if (!known.includes(-1)) continue;
      const options = arrangements(clue, known);
      if (options.length === 0) return null;
      cells.forEach((cell, k) => {
        if (grid[cell] !== -1) return;
        const v = options[0]![k]!;
        if (options.every((o) => o[k] === v)) {
          grid[cell] = v;
          changed = true;
        }
      });
    }
  }
  return grid.includes(-1) ? null : grid;
}

function generate(rng: Rng, difficulty: Difficulty): NonoPuzzle {
  for (let attempt = 0; ; attempt++) {
    const sub = rng.fork(`p${attempt}`);
    const n = sub.pick(SIZES[difficulty]);
    const hand = PICTURES.filter((p) => p.rows.length === n);
    // Hand-drawn pictures when the size has them, otherwise an endless generated drawing.
    let title: string, cells: (0 | 1)[];
    if (hand.length && (n === 5 || sub.next() < 0.25)) {
      const pic = sub.pick(hand);
      title = pic.name;
      cells = pic.rows.flatMap((row) => [...row].map((ch) => (ch === '#' ? 1 : 0) as 0 | 1));
    } else {
      const drawing = drawScene(sub, n);
      if (!drawing) continue;
      ({ name: title, cells } = drawing);
    }
    // A mirrored drawing reads just as well and doubles the variety.
    const solution = sub.next() < 0.5 ? cells : cells.map((_, i) => cells[Math.floor(i / n) * n + (n - 1 - (i % n))]!);
    const filled = solution.filter(Boolean).length;
    if (filled < n * n * 0.18) continue;
    const rowClues = Array.from({ length: n }, (_, r) => cluesOf(solution.slice(r * n, r * n + n)));
    const colClues = Array.from({ length: n }, (_, c) => cluesOf(Array.from({ length: n }, (_, r) => solution[r * n + c]!)));
    const solved = lineSolve(n, n, rowClues, colClues);
    if (solved && solved.every((v, i) => v === solution[i])) return { rows: n, cols: n, solution, rowClues, colClues, difficulty, title };
  }
}

function applyMove(p: NonoPuzzle, s: NonoState, move: NonoMove): NonoState {
  if (move.kind === 'hint') {
    const cell = p.solution.findIndex((v, i) => v === 1 && s.cells[i] !== 1);
    if (cell === -1) return s;
    const cells = s.cells.slice();
    cells[cell] = 1;
    return { ...s, cells, moves: s.moves + 1, hintsUsed: s.hintsUsed + 1 };
  }
  if (s.cells[move.cell] === move.value) return s;
  const cells = s.cells.slice();
  // Shading a cell that should stay empty marks it crossed and counts a mistake.
  if (move.value === 1 && p.solution[move.cell] === 0) {
    cells[move.cell] = 2;
    return { ...s, cells, moves: s.moves + 1, mistakes: s.mistakes + 1 };
  }
  cells[move.cell] = move.value;
  return { ...s, cells, moves: s.moves + 1 };
}

const isSolved = (p: NonoPuzzle, s: NonoState) => p.solution.every((v, i) => (v === 1) === (s.cells[i] === 1));

/** Whether a row or column already matches its clue, for dimming it. */
export function lineDone(p: NonoPuzzle, s: NonoState, kind: 'row' | 'col', k: number): boolean {
  const cells = kind === 'row' ? Array.from({ length: p.cols }, (_, c) => k * p.cols + c) : Array.from({ length: p.rows }, (_, r) => r * p.cols + k);
  const clue = kind === 'row' ? p.rowClues[k]! : p.colClues[k]!;
  return cluesOf(cells.map((i) => (s.cells[i] === 1 ? 1 : 0))).join(',') === clue.join(',');
}

export const nonogram: GameModule<NonoPuzzle, NonoState, NonoMove> = {
  meta: {
    id: 'nonogram',
    name: 'נונוגרם',
    tagline: 'לחשוף ציור לפי המספרים',
    howTo: [
      'המספרים ליד כל שורה וטור מראים רצפים של משבצות צבועות, לפי הסדר.',
      'מספר 3 הוא רצף של שלוש משבצות צמודות. כמה מספרים יחד הם כמה רצפים, עם לפחות משבצת ריקה ביניהם.',
      'בוחרים למטה ״צביעה״ או ״איקס״. איקס מסמן משבצת שבטוח ריקה. אפשר לגרור על כמה משבצות.',
      'צביעה במקום שצריך להישאר ריק הופכת לאיקס ונחשבת טעות.',
      'בסוף מתגלה ציור אמיתי, ותמיד אפשר לפתור בלי לנחש.',
    ],
    category: 'logic',
    minutes: 5,
    parMs: { 1: 50_000, 2: 110_000, 3: 170_000, 4: 300_000, 5: 480_000 },
  },
  competition: {
    rule: 'first-to-solve',
    progress: (p, s) => {
      const total = p.solution.filter(Boolean).length;
      return total ? p.solution.filter((v, i) => v === 1 && s.cells[i] === 1).length / total : 1;
    },
    result: (p, s, timeMs) => ({ solved: isSolved(p, s), timeMs, moves: s.moves, mistakes: s.mistakes, hintsUsed: s.hintsUsed }),
    compare: compareBy['first-to-solve'],
  },
  generate,
  createState: (p) => ({ cells: new Array<Cell>(p.rows * p.cols).fill(0), moves: 0, mistakes: 0, hintsUsed: 0 }),
  applyMove,
  isSolved,
  hint: (p, s) => (isSolved(p, s) ? null : { kind: 'hint' }),
  serializePuzzle: (p) => JSON.stringify(p),
  deserializePuzzle: (raw) => JSON.parse(raw) as NonoPuzzle,
  serializeState: (s) => JSON.stringify(s),
  deserializeState: (raw) => JSON.parse(raw) as NonoState,
};
