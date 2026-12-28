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
  /** Told to the player when the answer depends on it ("1 to 9, each once"); otherwise the sums alone decide. */
  readonly range: readonly [number, number] | null;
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
const KEEP: Record<Difficulty, number> = { 1: 3, 2: 3, 3: 8, 4: 6, 5: 0 };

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

/** Whether the line sums alone pin down every empty cell (linear system of full rank). */
export function linearUnique(n: number, target: number, cells: readonly (number | null)[]): boolean {
  const vars = cells.map((v, i) => (v === null ? i : -1)).filter((i) => i >= 0);
  const rows = lines(n).map((line) => {
    const row: number[] = vars.map((v) => (line.includes(v) ? 1 : 0));
    return row;
  });
  // Gaussian elimination to find the rank.
  let rank = 0;
  for (let col = 0; col < vars.length && rank < rows.length; col++) {
    const pivot = rows.findIndex((r, i) => i >= rank && Math.abs(r[col]!) > 1e-9);
    if (pivot < 0) continue;
    [rows[rank], rows[pivot]] = [rows[pivot]!, rows[rank]!];
    for (let i = 0; i < rows.length; i++) {
      if (i === rank) continue;
      const f = rows[i]![col]! / rows[rank]![col]!;
      if (f) rows[i] = rows[i]!.map((x, k) => x - f * rows[rank]![k]!);
    }
    rank++;
  }
  void target;
  return rank === vars.length;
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

  // Always fill the cell whose line has the fewest gaps: with one gap its number is forced, which
  // keeps even an empty 4x4 board to a few thousand steps.
  const nextCell = () => {
    let best = -1, bestOpen = 99, need = 0;
    for (const line of all) {
      let open = 0, sum = 0, gap = -1;
      for (const i of line) {
        const v = grid[i];
        if (v === null || v === undefined) open++, (gap = gap < 0 ? i : gap);
        else sum += v;
      }
      if (open && open < bestOpen) (best = gap), (bestOpen = open), (need = target - sum);
    }
    return { cell: best, forced: bestOpen === 1 ? need : null };
  };
  const go = () => {
    if (count >= limit) return;
    const { cell, forced } = nextCell();
    if (cell < 0) {
      count++;
      if (first && count === 1) first.splice(0, first.length, ...(grid as number[]));
      return;
    }
    const left = free.filter((v) => !used.has(v) && (forced === null || v === forced));
    const options = rng ? rng.shuffle(left) : left;
    for (const v of options) {
      grid[cell] = v;
      used.add(v);
      if (ok(cell)) go();
      used.delete(v);
      grid[cell] = null;
      if (count >= limit) return;
    }
  };
  go();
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

  // Level 2 hides which numbers are used, so the sums alone must decide; the others say the range.
  const range: [number, number] | null = difficulty === 2 ? null : [values[0]!, values[values.length - 1]!];
  const unique = (g: (number | null)[]) => (range ? countSolutions(n, values, target, g) === 1 : linearUnique(n, target, g));
  const givens: (number | null)[] = solution.slice();
  const keep = KEEP[difficulty];
  for (const cell of rng.shuffle(Array.from({ length: n * n }, (_, i) => i))) {
    if (keep && givens.filter((v) => v !== null).length <= keep) break;
    const saved = givens[cell]!;
    givens[cell] = null;
    if (!unique(givens)) givens[cell] = saved;
  }
  return { n, target, values, range, givens, solution, difficulty };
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
  const cells = s.cells.slice();
  cells[move.cell] = move.value;
  return { ...s, cells, moves: s.moves + 1 };
}

export const magicSquare: GameModule<MagicPuzzle, MagicState, MagicMove> = {
  meta: {
    id: 'magic-square',
    name: 'ריבוע קסם מספרי',
    tagline: 'כל שורה, טור ואלכסון באותו סכום',
    howTo: [
      'ממלאים את המשבצות הריקות במספרים, כל מספר פעם אחת.',
      'כל שורה, כל טור ושני האלכסונים צריכים להגיע לאותו סכום, שכתוב למעלה.',
      'בוחרים משבצת ומקלידים מספר במקלדת. ליד כל שורה וטור רואים את הסכום הנוכחי.',
      'יש פתרון אחד בלבד. לפעמים כתוב באיזה טווח המספרים, ולפעמים צריך לגלות לבד.',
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
  nudge: (p, s, lv) => magicNudge(p, s, lv),
  serializePuzzle: (p) => JSON.stringify(p),
  deserializePuzzle: (raw) => JSON.parse(raw) as MagicPuzzle,
  serializeState: (s) => JSON.stringify(s),
  deserializeState: (raw) => JSON.parse(raw) as MagicState,
};

/** A line whose sum is off, or one with a single gap: the arithmetic is hers to do. */
export function magicNudge(p: MagicPuzzle, s: MagicState, level = 0): string | null {
  const n = p.n;
  const lines: { name: string; cells: number[] }[] = [];
  for (let r = 0; r < n; r++) lines.push({ name: `בשורה ${r + 1}`, cells: Array.from({ length: n }, (_, c) => r * n + c) });
  for (let c = 0; c < n; c++) lines.push({ name: `בעמודה ${c + 1} (משמאל)`, cells: Array.from({ length: n }, (_, r) => r * n + c) });
  lines.push({ name: 'באלכסון היורד', cells: Array.from({ length: n }, (_, i) => i * n + i) });
  lines.push({ name: 'באלכסון העולה', cells: Array.from({ length: n }, (_, i) => i * n + (n - 1 - i)) });
  const sum = (cells: number[]) => cells.reduce((t, c) => t + (s.cells[c] ?? 0), 0);
  const filled = s.cells.filter((v): v is number => v !== null);
  const twice = filled.find((v, i) => filled.indexOf(v) !== i);
  if (twice !== undefined) return `המספר ${twice} מופיע פעמיים, וכל מספר נכנס רק פעם אחת.`;
  const off = lines.find((l) => l.cells.every((c) => s.cells[c] !== null) && sum(l.cells) !== p.target);
  if (off) return `${off.name} הסכום יוצא ${sum(off.cells)}, ולא ${p.target}. משהו שם צריך להתחלף.`;
  const gap = lines.find((l) => l.cells.filter((c) => s.cells[c] === null).length === 1);
  if (gap) {
    if (level === 0) return 'יש קו שחסר בו רק מספר אחד. איפה?';
    if (level === 1) return `${gap.name} חסר מספר אחד בלבד.`;
    return `${gap.name} הסכום עכשיו ${sum(gap.cells)}. כמה חסר כדי להגיע ל־${p.target}?`;
  }
  const best = lines.map((l) => ({ l, open: l.cells.filter((c) => s.cells[c] === null).length })).filter((x) => x.open > 0).sort((a, b) => a.open - b.open)[0];
  if (level === 0 || !best) return n === 3 ? 'בריבוע של 3 על 3, המספר שבאמצע הוא בדיוק שליש מהסכום.' : 'כדאי להתחיל מהקו שבו הכי פחות משבצות ריקות.';
  const missing = p.target - sum(best.l.cells);
  if (level === 1) return `${best.l.name} חסרים ${best.open} מספרים, ויחד הם ${missing}.`;
  const left = p.range ? p.values.filter((v) => !filled.includes(v)) : [];
  return left.length ? `המספרים שעוד לא שובצו: ${left.join(', ')}. אילו ${best.open} מהם נותנים יחד ${missing}?` : `${best.l.name}: ${best.open} מספרים שונים שסכומם ${missing}.`;
}
