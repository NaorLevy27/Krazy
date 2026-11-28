import { compareBy, type Difficulty, type GameModule, type Rng } from '@krazy/game-sdk';

/*
 * Tango (sun & moon): fill a 6×6 board so every row and column has three of each, no three
 * of a kind in a row, and every "=" / "×" sign between two cells holds.
 */

export const N = 6;
export type Value = 0 | 1 | 2; // empty, sun, moon

export interface Sign {
  /** Cells a and b are orthogonal neighbours, a < b. */
  readonly a: number;
  readonly b: number;
  readonly same: boolean;
}

export interface TangoPuzzle {
  readonly givens: readonly Value[];
  readonly signs: readonly Sign[];
  readonly solution: readonly Value[];
  readonly difficulty: Difficulty;
}

export interface TangoState {
  readonly values: readonly Value[];
  readonly moves: number;
  readonly mistakes: number;
  readonly hintsUsed: number;
}

export type TangoMove = { readonly kind: 'cycle'; readonly cell: number } | { readonly kind: 'hint' };

const lineCells = (i: number, isRow: boolean) => Array.from({ length: N }, (_, k) => (isRow ? i * N + k : k * N + i));
const LINES = [...Array(N).keys()].flatMap((i) => [lineCells(i, true), lineCells(i, false)]);

/** True while a partial fill breaks no rule (empty cells are ignored). */
function consistent(v: readonly Value[], signs: readonly Sign[]): boolean {
  for (const line of LINES) {
    let suns = 0, moons = 0;
    for (let k = 0; k < N; k++) {
      const x = v[line[k]!];
      if (x === 1) suns++;
      else if (x === 2) moons++;
      if (k >= 2 && x && x === v[line[k - 1]!] && x === v[line[k - 2]!]) return false;
    }
    if (suns > N / 2 || moons > N / 2) return false;
  }
  for (const s of signs) {
    const x = v[s.a], y = v[s.b];
    if (x && y && (x === y) !== s.same) return false;
  }
  return true;
}

export function countSolutions(givens: readonly Value[], signs: readonly Sign[], limit = 2): number {
  const v = givens.slice() as Value[];
  let found = 0;
  const walk = (i: number) => {
    if (found >= limit) return;
    if (i === N * N) {
      found++;
      return;
    }
    if (v[i]) {
      walk(i + 1);
      return;
    }
    for (const x of [1, 2] as Value[]) {
      v[i] = x;
      if (consistent(v, signs)) walk(i + 1);
      v[i] = 0;
    }
  };
  if (consistent(v, signs)) walk(0);
  return found;
}

function randomFull(rng: Rng): Value[] {
  const v = new Array<Value>(N * N).fill(0);
  const walk = (i: number): boolean => {
    if (i === N * N) return true;
    for (const x of rng.shuffle([1, 2] as Value[])) {
      v[i] = x;
      if (consistent(v, []) && walk(i + 1)) return true;
      v[i] = 0;
    }
    return false;
  };
  walk(0);
  return v;
}

/** Signs to add, and givens to keep beyond the minimum, per level. */
const SIGNS: Record<Difficulty, number> = { 1: 6, 2: 6, 3: 7, 4: 6, 5: 5 };
const EXTRA_GIVENS: Record<Difficulty, number> = { 1: 8, 2: 5, 3: 2, 4: 0, 5: 0 };

function generate(rng: Rng, difficulty: Difficulty): TangoPuzzle {
  const solution = randomFull(rng.fork('fill'));
  const edges: [number, number][] = [];
  for (let i = 0; i < N * N; i++) {
    if (i % N < N - 1) edges.push([i, i + 1]);
    if (i + N < N * N) edges.push([i, i + N]);
  }
  const signs: Sign[] = rng
    .fork('signs')
    .shuffle(edges)
    .slice(0, SIGNS[difficulty])
    .map(([a, b]) => ({ a, b, same: solution[a] === solution[b] }));

  const givens = solution.slice() as Value[];
  const order = rng.fork('dig').shuffle([...Array(N * N).keys()]);
  const removable: number[] = [];
  for (const cell of order) {
    const keep = givens[cell]!;
    givens[cell] = 0;
    if (countSolutions(givens, signs) === 1) removable.push(cell);
    else givens[cell] = keep;
  }
  // Easier levels hand back a few of the removed cells.
  for (const cell of removable.slice(0, EXTRA_GIVENS[difficulty])) givens[cell] = solution[cell]!;
  return { givens, signs, solution, difficulty };
}

/** Cells involved in a broken rule, for red marking. */
export function violations(p: TangoPuzzle, s: TangoState): Set<number> {
  const bad = new Set<number>();
  const v = s.values;
  for (const line of LINES) {
    for (const x of [1, 2] as Value[]) {
      const cells = line.filter((c) => v[c] === x);
      if (cells.length > N / 2) cells.forEach((c) => bad.add(c));
    }
    for (let k = 2; k < N; k++) {
      const a = line[k - 2]!, b = line[k - 1]!, c = line[k]!;
      if (v[a] && v[a] === v[b] && v[b] === v[c]) [a, b, c].forEach((x) => bad.add(x));
    }
  }
  for (const sg of p.signs) {
    if (v[sg.a] && v[sg.b] && (v[sg.a] === v[sg.b]) !== sg.same) {
      bad.add(sg.a);
      bad.add(sg.b);
    }
  }
  return bad;
}

function applyMove(p: TangoPuzzle, s: TangoState, move: TangoMove): TangoState {
  if (move.kind === 'hint') {
    const cell = s.values.findIndex((x, i) => x !== p.solution[i]);
    if (cell === -1) return s;
    const values = s.values.slice();
    values[cell] = p.solution[cell]!;
    return { ...s, values, moves: s.moves + 1, hintsUsed: s.hintsUsed + 1 };
  }
  if (p.givens[move.cell]) return s;
  const values = s.values.slice();
  values[move.cell] = (((s.values[move.cell]! + 1) % 3) as Value);
  const before = violations(p, s).size;
  const next = { ...s, values };
  const broke = violations(p, next).size > before;
  return { ...next, moves: s.moves + 1, mistakes: s.mistakes + (broke ? 1 : 0) };
}

const isSolved = (p: TangoPuzzle, s: TangoState) => s.values.every((x, i) => x === p.solution[i]);

export const tango: GameModule<TangoPuzzle, TangoState, TangoMove> = {
  meta: {
    id: 'tango',
    name: 'שמש וירח',
    tagline: 'שלוש שמשות ושלושה ירחים בכל שורה',
    howTo: [
      'ממלאים כל משבצת בשמש או בירח.',
      'בכל שורה ובכל טור יש שלוש שמשות ושלושה ירחים.',
      'אסור שלושה סימנים זהים ברצף.',
      '= בין משבצות אומר שהן זהות, × אומר שהן שונות.',
      'נגיעה מחליפה: שמש, ירח, ריק.',
    ],
    category: 'logic',
    minutes: 2,
    parMs: { 1: 60_000, 2: 80_000, 3: 110_000, 4: 150_000, 5: 200_000 },
  },
  competition: {
    rule: 'first-to-solve',
    progress: (p, s) => {
      const open = p.givens.filter((x) => !x).length;
      const right = s.values.filter((x, i) => !p.givens[i] && x === p.solution[i]).length;
      return open ? right / open : 1;
    },
    result: (p, s, timeMs) => ({ solved: isSolved(p, s), timeMs, moves: s.moves, mistakes: s.mistakes, hintsUsed: s.hintsUsed }),
    compare: compareBy['first-to-solve'],
  },
  generate,
  createState: (p) => ({ values: p.givens.slice(), moves: 0, mistakes: 0, hintsUsed: 0 }),
  applyMove,
  isSolved,
  hint: (p, s) => (isSolved(p, s) ? null : { kind: 'hint' }),
  serializePuzzle: (p) => JSON.stringify(p),
  deserializePuzzle: (raw) => JSON.parse(raw) as TangoPuzzle,
  serializeState: (s) => JSON.stringify(s),
  deserializeState: (raw) => JSON.parse(raw) as TangoState,
};
