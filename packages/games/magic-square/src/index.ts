import { compareBy, type Difficulty, type GameModule, type Rng } from '@krazy/game-sdk';

/*
 * Magic square (ריבוע קסם): place the numbers so every row, column and both diagonals add up
 * to the same total. Givens are removed only while the answer stays unique.
 */

export interface MagicPuzzle {
  readonly n: number;
  readonly target: number;
  /** The numbers to place, ascending. */
  readonly values: readonly number[];
  readonly givens: readonly (number | null)[];
  readonly solution: readonly number[];
  readonly difficulty: Difficulty;
}

export interface MagicState {
  readonly cells: readonly (number | null)[];
  readonly moves: number;
  readonly hintsUsed: number;
}

export type MagicMove = { readonly kind: 'place'; readonly cell: number; readonly value: number | null } | { readonly kind: 'hint' };

const LO_SHU = [2, 7, 6, 9, 5, 1, 4, 3, 8];
/** How many givens each level keeps; 0 means as few as uniqueness allows. */
const KEEP: Record<Difficulty, number> = { 1: 4, 2: 3, 3: 9, 4: 7, 5: 0 };

/** The rows, columns and diagonals of an n×n square, as cell lists. */
export function lines(n: number): number[][] {
  const idx = (r: number, c: number) => r * n + c;
  const out: number[][] = [];
  for (let r = 0; r < n; r++) out.push(Array.from({ length: n }, (_, c) => idx(r, c)));
  for (let c = 0; c < n; c++) out.push(Array.from({ length: n }, (_, r) => idx(r, c)));
  out.push(Array.from({ length: n }, (_, k) => idx(k, k)));
  out.push(Array.from({ length: n }, (_, k) => idx(k, n - 1 - k)));
  return out;
}

/** Counts completions of `cells` up to `limit`; with `first`, the first one found is written there. */
export function countSolutions(n: number, values: readonly number[], target: number, cells: readonly (number | null)[], limit = 2, rng?: Rng, first?: number[]): number {
  const grid = cells.slice();
  const used = new Set(cells.filter((v): v is number => v !== null));
  const free = values.filter((v) => !used.has(v));
  const all = lines(n);
  const linesOf = Array.from({ length: n * n }, (_, i) => all.filter((l) => l.includes(i)));
  let count = 0;

  // Checks every line through `cell`: full lines must hit the target, partial ones stay below it.
  const ok = (cell: number) =>
    linesOf[cell]!.every((line) => {
      let sum = 0, open = 0;
      for (const i of line) {
        const v = grid[i];
        if (v === null || v === undefined) open++;
        else sum += v;
      }
      return open === 0 ? sum === target : sum < target;
    });

  const order = Array.from({ length: n * n }, (_, i) => i).filter((i) => grid[i] === null);
  const go = (k: number) => {
    if (count >= limit) return;
    if (k === order.length) {
      count++;
      if (first && count === 1) first.splice(0, first.length, ...(grid as number[]));
      return;
    }
    const cell = order[k]!;
    const options = rng ? rng.shuffle(free.filter((v) => !used.has(v))) : free.filter((v) => !used.has(v));
    for (const v of options) {
      grid[cell] = v;
      used.add(v);
      if (ok(cell)) go(k + 1);
      used.delete(v);
      grid[cell] = null;
      if (count >= limit) return;
    }
  };
  go(0);
  return count;
}

function generate(rng: Rng, difficulty: Difficulty): MagicPuzzle {
  const n = difficulty <= 2 ? 3 : 4;
  let values: number[], solution: number[];
  if (n === 3) {
    // Any of the eight turns and flips of the one 3×3 square, scaled and shifted from level 2.
    const step = difficulty === 1 ? 1 : rng.pick([1, 2, 3, 5]);
    const shift = difficulty === 1 ? 0 : rng.int(0, 12);
    const map = (x: number) => shift + step * x;
    let sq = LO_SHU.slice();
    const turn = (s: number[]) => [6, 3, 0, 7, 4, 1, 8, 5, 2].map((i) => s[i]!);
    for (let t = rng.int(0, 3); t > 0; t--) sq = turn(sq);
    if (rng.next() < 0.5) sq = [2, 1, 0, 5, 4, 3, 8, 7, 6].map((i) => sq[i]!);
    solution = sq.map(map);
    values = Array.from({ length: 9 }, (_, i) => map(i + 1));
  } else {
    values = Array.from({ length: 16 }, (_, i) => i + 1);
    solution = [];
    countSolutions(4, values, 34, new Array(16).fill(null), 1, rng, solution);
  }
  const target = solution.slice(0, n).reduce((a, b) => a + b, 0);

  const givens: (number | null)[] = solution.slice();
  const keep = KEEP[difficulty];
  for (const cell of rng.shuffle(Array.from({ length: n * n }, (_, i) => i))) {
    if (keep && givens.filter((v) => v !== null).length <= keep) break;
    const saved = givens[cell]!;
    givens[cell] = null;
    if (countSolutions(n, values, target, givens) !== 1) givens[cell] = saved;
  }
  return { n, target, values, givens, solution, difficulty };
}

const isSolved = (p: MagicPuzzle, s: MagicState) =>
  s.cells.every((v) => v !== null) && new Set(s.cells).size === s.cells.length && lines(p.n).every((l) => l.reduce((a, i) => a + s.cells[i]!, 0) === p.target);

function applyMove(p: MagicPuzzle, s: MagicState, move: MagicMove): MagicState {
  if (move.kind === 'hint') {
    const cell = s.cells.findIndex((v, i) => v !== p.solution[i]);
    if (cell < 0) return s;
    // The hinted value leaves any other cell it was sitting in.
    const cells = s.cells.map((v, i) => (i !== cell && p.givens[i] === null && v === p.solution[cell] ? null : v));
    cells[cell] = p.solution[cell]!;
    return { ...s, cells, moves: s.moves + 1, hintsUsed: s.hintsUsed + 1 };
  }
  if (p.givens[move.cell] !== null) return s;
  const cells = s.cells.map((v) => (move.value !== null && v === move.value ? null : v));
  cells[move.cell] = move.value;
  return { ...s, cells, moves: s.moves + 1 };
}

export const magicSquare: GameModule<MagicPuzzle, MagicState, MagicMove> = {
  meta: {
    id: 'magic-square',
    name: 'ריבוע קסם',
    tagline: 'כל שורה, טור ואלכסון באותו סכום',
    howTo: [
      'משבצים את המספרים מלמטה בריבוע, כל מספר פעם אחת.',
      'כל שורה, כל טור ושני האלכסונים צריכים להגיע לאותו סכום, שכתוב למעלה.',
      'בוחרים משבצת ואז מספר. ליד כל שורה וטור רואים את הסכום הנוכחי.',
      'יש פתרון אחד בלבד.',
    ],
    category: 'numbers',
    minutes: 4,
    parMs: { 1: 60_000, 2: 90_000, 3: 180_000, 4: 260_000, 5: 360_000 },
  },
  competition: {
    rule: 'first-to-solve',
    progress: (p, s) => s.cells.filter((v, i) => p.givens[i] === null && v === p.solution[i]).length / Math.max(1, p.givens.filter((v) => v === null).length),
    result: (p, s, timeMs) => ({ solved: isSolved(p, s), timeMs, moves: s.moves, mistakes: 0, hintsUsed: s.hintsUsed }),
    compare: compareBy['first-to-solve'],
  },
  generate,
  createState: (p) => ({ cells: p.givens.slice(), moves: 0, hintsUsed: 0 }),
  applyMove,
  isSolved,
  hint: (p, s) => (isSolved(p, s) ? null : { kind: 'hint' }),
  serializePuzzle: (p) => JSON.stringify(p),
  deserializePuzzle: (raw) => JSON.parse(raw) as MagicPuzzle,
  serializeState: (s) => JSON.stringify(s),
  deserializeState: (raw) => JSON.parse(raw) as MagicState,
};
