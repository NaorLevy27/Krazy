import { compareBy, type Difficulty, type GameModule, type Rng } from '@krazy/game-sdk';
import { around, cellOf, colOf, neighbors, rowOf, type Grid } from '@krazy/grid-kit';

export type Mark = 0 | 1 | 2; // empty, cross, queen

export interface QueensPuzzle {
  readonly n: number;
  /** Region id per cell (0..n-1). */
  readonly regions: readonly number[];
  /** Column of the queen in each row. */
  readonly solution: readonly number[];
  readonly difficulty: Difficulty;
}

export interface QueensState {
  readonly marks: readonly Mark[];
  readonly moves: number;
  readonly mistakes: number;
  readonly hintsUsed: number;
}

export type QueensMove =
  | { readonly kind: 'cycle'; readonly cell: number }
  | { readonly kind: 'set'; readonly cell: number; readonly mark: Mark }
  | { readonly kind: 'hint' };

const SIZE: Record<Difficulty, number> = { 1: 5, 2: 6, 3: 7, 4: 8, 5: 9 };

/** One queen per row, columns all different, never touching the queen in the row above. */
function placeQueens(n: number, rng: Rng): number[] | null {
  const cols: number[] = [];
  const used = new Set<number>();
  const walk = (r: number): boolean => {
    if (r === n) return true;
    for (const c of rng.shuffle([...Array(n).keys()])) {
      if (used.has(c) || (r > 0 && Math.abs(c - cols[r - 1]!) <= 1)) continue;
      cols.push(c);
      used.add(c);
      if (walk(r + 1)) return true;
      cols.pop();
      used.delete(c);
    }
    return false;
  };
  return walk(0) ? cols : null;
}

/** Grow one region from each queen until the board is covered, favouring smaller regions. */
function growRegions(g: Grid, queens: number[], rng: Rng): number[] {
  const n = g.rows;
  const regions = new Array<number>(n * n).fill(-1);
  const sizes = new Array<number>(n).fill(1);
  queens.forEach((c, r) => (regions[cellOf(g, r, c)] = r));
  let left = n * n - n;
  while (left > 0) {
    const order = [...Array(n).keys()].sort((a, b) => sizes[a]! - sizes[b]! + (rng.next() - 0.5) * 3);
    let grew = false;
    for (const region of order) {
      const frontier: number[] = [];
      regions.forEach((rg, i) => {
        if (rg !== region) return;
        for (const nb of neighbors(g, i)) if (regions[nb] === -1) frontier.push(nb);
      });
      if (frontier.length === 0) continue;
      regions[rng.pick(frontier)] = region;
      sizes[region]!++;
      left--;
      grew = true;
      break;
    }
    if (!grew) break;
  }
  return regions;
}

/** Solutions as column-per-row arrays, stopping at `limit`: rows, columns, regions once, none touching. */
export function findSolutions(n: number, regions: readonly number[], limit = 2): number[][] {
  const colUsed = new Array<boolean>(n).fill(false);
  const regUsed = new Array<boolean>(n).fill(false);
  const found: number[][] = [];
  const cols: number[] = [];
  const walk = (r: number) => {
    if (found.length >= limit) return;
    if (r === n) {
      found.push(cols.slice());
      return;
    }
    for (let c = 0; c < n; c++) {
      const reg = regions[r * n + c]!;
      if (colUsed[c] || regUsed[reg] || (r > 0 && Math.abs(c - cols[r - 1]!) <= 1)) continue;
      colUsed[c] = regUsed[reg] = true;
      cols.push(c);
      walk(r + 1);
      cols.pop();
      colUsed[c] = regUsed[reg] = false;
    }
  };
  walk(0);
  return found;
}

export const countSolutions = (n: number, regions: readonly number[], limit = 2) => findSolutions(n, regions, limit).length;

function connectedWithout(g: Grid, regions: readonly number[], region: number, removed: number): boolean {
  const cells = regions.flatMap((rg, i) => (rg === region && i !== removed ? [i] : []));
  if (cells.length === 0) return false;
  const seen = new Set([cells[0]!]);
  const queue = [cells[0]!];
  while (queue.length) {
    const x = queue.pop()!;
    for (const nb of neighbors(g, x)) {
      if (nb !== removed && regions[nb] === region && !seen.has(nb)) {
        seen.add(nb);
        queue.push(nb);
      }
    }
  }
  return seen.size === cells.length;
}

/**
 * Breaks alternative solutions one at a time: a cell where the alternative puts a queen joins a
 * neighbouring region that already holds another of its queens, so that alternative now has two
 * queens in one region. The true queens never move, so the intended solution always survives.
 */
function refine(g: Grid, regions: number[], truth: number[], rng: Rng, rounds = 120): boolean {
  const n = g.rows;
  const isTrue = (i: number) => truth[rowOf(g, i)] === colOf(g, i);
  for (let round = 0; round < rounds; round++) {
    const sols = findSolutions(n, regions, 2);
    const alt = sols.find((s) => s.some((c, r) => c !== truth[r]));
    if (!alt) return sols.length === 1;
    const altCells = alt.map((c, r) => cellOf(g, r, c));
    const altRegions = new Set(altCells.map((i) => regions[i]!));
    let moved = false;
    for (const x of rng.shuffle(altCells.filter((i) => !isTrue(i)))) {
      const from = regions[x]!;
      const targets = rng.shuffle(neighbors(g, x).map((nb) => regions[nb]!).filter((rg) => rg !== from && altRegions.has(rg)));
      if (targets.length === 0 || !connectedWithout(g, regions, from, x)) continue;
      regions[x] = targets[0]!;
      moved = true;
      break;
    }
    if (!moved) return false;
  }
  return countSolutions(n, regions, 2) === 1;
}

function generate(rng: Rng, difficulty: Difficulty): QueensPuzzle {
  const n = SIZE[difficulty];
  const g = { rows: n, cols: n };
  for (let attempt = 0; attempt < 400; attempt++) {
    const sub = rng.fork(`a${attempt}`);
    const queens = placeQueens(n, sub);
    if (!queens) continue;
    for (let tries = 0; tries < 8; tries++) {
      const regions = growRegions(g, queens, sub.fork(`r${tries}`));
      if (regions.includes(-1)) continue;
      if (refine(g, regions, queens, sub.fork(`f${tries}`))) return { n, regions, solution: queens, difficulty };
    }
  }
  throw new Error('Queens: no unique puzzle found');
}

const queenCells = (p: QueensPuzzle, s: QueensState) => s.marks.flatMap((m, i) => (m === 2 ? [i] : []));

/** Queens that clash with another queen: same row, column, region, or touching. */
export function conflicts(p: QueensPuzzle, s: QueensState): Set<number> {
  const g = { rows: p.n, cols: p.n };
  const qs = queenCells(p, s);
  const bad = new Set<number>();
  for (let a = 0; a < qs.length; a++)
    for (let b = a + 1; b < qs.length; b++) {
      const x = qs[a]!, y = qs[b]!;
      if (rowOf(g, x) === rowOf(g, y) || colOf(g, x) === colOf(g, y) || p.regions[x] === p.regions[y] || around(g, x).includes(y)) {
        bad.add(x);
        bad.add(y);
      }
    }
  return bad;
}

const isQueenCell = (p: QueensPuzzle, cell: number) => p.solution[Math.floor(cell / p.n)] === cell % p.n;

function applyMove(p: QueensPuzzle, s: QueensState, move: QueensMove): QueensState {
  if (move.kind === 'hint') {
    const row = p.solution.findIndex((c, r) => s.marks[r * p.n + c] !== 2);
    if (row === -1) return s;
    const marks = s.marks.slice();
    marks[row * p.n + p.solution[row]!] = 2;
    return { ...s, marks, moves: s.moves + 1, hintsUsed: s.hintsUsed + 1 };
  }
  const current = s.marks[move.cell]!;
  const next: Mark = move.kind === 'cycle' ? (((current + 1) % 3) as Mark) : move.mark;
  if (next === current) return s;
  const marks = s.marks.slice();
  marks[move.cell] = next;
  const wrong = next === 2 && !isQueenCell(p, move.cell);
  return { ...s, marks, moves: s.moves + 1, mistakes: s.mistakes + (wrong ? 1 : 0) };
}

function isSolved(p: QueensPuzzle, s: QueensState): boolean {
  return p.solution.every((c, r) => s.marks[r * p.n + c] === 2) && queenCells(p, s).length === p.n;
}

export const queens: GameModule<QueensPuzzle, QueensState, QueensMove> = {
  meta: {
    id: 'queens',
    name: 'מלכות',
    tagline: 'מלכה אחת בכל שורה, טור ואזור',
    howTo: [
      'מציבים מלכה אחת בכל שורה, בכל טור ובכל אזור צבע.',
      'שתי מלכות לא נוגעות זו בזו, גם לא באלכסון.',
      'נגיעה אחת מסמנת איקס, נגיעה שנייה מציבה מלכה. גרירה מסמנת הרבה איקסים.',
      'מלכות שמתנגשות נצבעות באדום.',
    ],
    category: 'logic',
    minutes: 3,
    parMs: { 1: 60_000, 2: 100_000, 3: 150_000, 4: 240_000, 5: 360_000 },
  },
  competition: {
    rule: 'first-to-solve',
    progress: (p, s) => p.solution.filter((c, r) => s.marks[r * p.n + c] === 2).length / p.n,
    result: (p, s, timeMs) => ({ solved: isSolved(p, s), timeMs, moves: s.moves, mistakes: s.mistakes, hintsUsed: s.hintsUsed }),
    compare: compareBy['first-to-solve'],
  },
  generate,
  createState: (p) => ({ marks: new Array<Mark>(p.n * p.n).fill(0), moves: 0, mistakes: 0, hintsUsed: 0 }),
  applyMove,
  isSolved,
  hint: (p, s) => (isSolved(p, s) ? null : { kind: 'hint' }),
  serializePuzzle: (p) => JSON.stringify(p),
  deserializePuzzle: (raw) => JSON.parse(raw) as QueensPuzzle,
  serializeState: (s) => JSON.stringify(s),
  deserializeState: (raw) => JSON.parse(raw) as QueensState,
};
