import { compareBy, dealIndex, dealOne, type Difficulty, type GameModule, type Rng } from '@krazy/game-sdk';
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
  /** Played without lives: see GameModule.endless. */
  readonly endless?: boolean;
}

export interface NonoState {
  readonly cells: readonly Cell[];
  readonly moves: number;
  readonly mistakes: number;
  readonly hintsUsed: number;
  /**
   * Every mark is checked. With lives (the default): a wrong mark is corrected in red and costs a
   * heart, and losing the third ends the game. Freestyle: a wrong mark just flashes red and is
   * not placed; no hearts to lose. Older saves have no flag and play with lives.
   */
  readonly strikes?: boolean;
  /** Cells a lost heart corrected, shown in red. */
  readonly wrong?: readonly number[];
  /** The last mark freestyle refused, to flash it; n changes on every refusal. */
  readonly flash?: { readonly cell: number; readonly n: number };
}

export type NonoMove =
  | { readonly kind: 'set'; readonly cell: number; readonly value: Cell }
  | { readonly kind: 'hint' }
  /** Chosen before the first mark. */
  | { readonly kind: 'strikes'; readonly on: boolean };

/** Strikes allowed: the third one ends the game. */
export const LIVES = 3;
export const withStrikes = (s: NonoState) => s.strikes !== false;
const outOfLives = (s: NonoState) => withStrikes(s) && s.mistakes >= LIVES;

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
    // Every other stage is a hand-drawn picture, each used once before any comes back.
    const at = dealIndex(difficulty);
    const drawn = PICTURES.filter((p) => SIZES[difficulty].includes(p.rows.length));
    const useHand = attempt === 0 && drawn.length > 0 && (at === null ? sub.next() < 0.5 : at % 2 === 0);
    const pic = useHand ? dealOne('nonogram', drawn, difficulty, sub) : null;
    const n = pic ? pic.rows.length : sub.pick(SIZES[difficulty]);
    // Hand-drawn pictures when the size has them, otherwise an endless generated drawing.
    let title: string, cells: (0 | 1)[];
    if (pic) {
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
  if (isSolved(p, s) || outOfLives(s)) return s;
  if (move.kind === 'strikes') return s.moves === 0 && !p.endless ? { ...s, strikes: move.on } : s;
  if (move.kind === 'hint') {
    const cell = p.solution.findIndex((v, i) => (v === 1) !== (s.cells[i] === 1));
    if (cell === -1) return s;
    const cells = s.cells.slice();
    cells[cell] = p.solution[cell] === 1 ? 1 : 2;
    return { ...s, cells, moves: s.moves + 1, hintsUsed: s.hintsUsed + 1 };
  }
  if (s.cells[move.cell] === move.value) return s;
  const cells = s.cells.slice();
  // A corrected mark stays put: it is known now, so it can't be changed back.
  if (withStrikes(s) && s.wrong?.includes(move.cell)) return s;
  const shouldFill = p.solution[move.cell] === 1;
  // Shading a cell that stays empty, or crossing out one that is part of the picture.
  if ((move.value === 1 && !shouldFill) || (move.value === 2 && shouldFill)) {
    if (!withStrikes(s)) return { ...s, moves: s.moves + 1, mistakes: s.mistakes + 1, flash: { cell: move.cell, n: (s.flash?.n ?? 0) + 1 } };
    cells[move.cell] = shouldFill ? 1 : 2;
    return { ...s, cells, moves: s.moves + 1, mistakes: s.mistakes + 1, wrong: [...(s.wrong ?? []), move.cell] };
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
      'כל סימון נבדק. טעות היא צביעה במקום שצריך להישאר ריק, או איקס במקום שצריך לצבוע.',
      'בוחרים לפני הסימון הראשון. 3 לבבות: טעות מתוקנת באדום ועולה לב, ובלי לבבות המשחק נגמר.',
      'פריסטייל: טעות רק מהבהבת באדום ולא נרשמת על הלוח. אין לבבות לאבד.',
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
  createState: (p) => ({ cells: new Array<Cell>(p.rows * p.cols).fill(0), moves: 0, mistakes: 0, hintsUsed: 0, ...(p.endless ? { strikes: false } : {}) }),
  applyMove,
  isSolved,
  isOver: (p, s) => isSolved(p, s) || outOfLives(s),
  endless: (p) => ({ ...p, endless: true }),
  hint: (p, s) => (isSolved(p, s) || outOfLives(s) ? null : { kind: 'hint' }),
  nudge: (p, s, lv) => nonoNudge(p, s, lv),
  serializePuzzle: (p) => JSON.stringify(p),
  deserializePuzzle: (raw) => JSON.parse(raw) as NonoPuzzle,
  serializeState: (s) => JSON.stringify(s),
  deserializeState: (raw) => JSON.parse(raw) as NonoState,
};

/** The line where the most can be worked out right now: which one, how much, then where in it. */
export function nonoNudge(p: NonoPuzzle, s: NonoState, level = 0): string | null {
  if (isSolved(p, s)) return null;
  const known = (i: number) => (s.cells[i] === 1 ? 1 : s.cells[i] === 2 ? 0 : -1);
  let best: { name: string; fill: number[]; empty: number; len: number } | null = null;
  const look = (name: string, clue: readonly number[], cells: number[]) => {
    const now = cells.map(known);
    if (!now.includes(-1)) return;
    const options = arrangements(clue, now);
    if (!options.length) return;
    const fill: number[] = [];
    let empty = 0;
    now.forEach((v, k) => {
      if (v !== -1) return;
      if (options.every((o) => o[k] === 1)) fill.push(k);
      else if (options.every((o) => o[k] === 0)) empty++;
    });
    const score = fill.length * 2 + empty;
    if (score && (!best || score > best.fill.length * 2 + best.empty)) best = { name, fill, empty, len: cells.length };
  };
  p.rowClues.forEach((c, r) => look(`בשורה ${r + 1} מלמעלה`, c, Array.from({ length: p.cols }, (_, k) => r * p.cols + k)));
  p.colClues.forEach((c, k) => look(`בטור ${k + 1} משמאל`, c, Array.from({ length: p.rows }, (_, r) => r * p.cols + k)));
  const b = best as { name: string; fill: number[]; empty: number; len: number } | null;
  if (!b) return 'כדאי לעבור שוב על השורות והטורים שכמעט גמורים, ולסמן איקס במה שבטוח ריק.';
  if (level === 0) return `כדאי להסתכל ${b.name}: אפשר להסיק שם משהו בוודאות.`;
  const what = b.fill.length ? (b.fill.length === 1 ? 'משבצת אחת שבטוח צבועה' : `${b.fill.length} משבצות שבטוח צבועות`) : b.empty === 1 ? 'משבצת אחת שבטוח ריקה' : `${b.empty} משבצות שבטוח ריקות`;
  if (level === 1) return `${b.name} יש ${what}. [ספרי|ספור] את הרצפים מהקצה האחד ואז מהקצה השני.`;
  const mid = b.fill.length ? b.fill[Math.floor(b.fill.length / 2)]! / b.len : 0.5;
  return `${b.name} יש ${what}, ${mid < 0.34 ? 'בשליש הראשון' : mid > 0.66 ? 'בשליש האחרון' : 'באזור האמצע'}.`;
}
