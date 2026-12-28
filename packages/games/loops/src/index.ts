import { compareBy, type Difficulty, type GameModule, type Rng } from '@krazy/game-sdk';

/*
 * Loops: rotate tiles until every line meets another, with no loose ends. Built from a random
 * set of connections, then every tile is spun; any fully connected arrangement wins.
 */

export const N = 1, E = 2, S = 4, W = 8;

export interface LoopsPuzzle {
  readonly rows: number;
  readonly cols: number;
  /** Connection mask per tile in the solved board. */
  readonly tiles: readonly number[];
  /** Starting quarter turns per tile. */
  readonly start: readonly number[];
  readonly difficulty: Difficulty;
}

export interface LoopsState {
  /** Quarter turns per tile; never reduced mod 4, so the view can animate forward. */
  readonly turns: readonly number[];
  readonly moves: number;
  readonly hintsUsed: number;
}

export type LoopsMove = { readonly kind: 'rotate'; readonly cell: number } | { readonly kind: 'hint' };

const SHAPE: Record<Difficulty, { rows: number; cols: number }> = {
  1: { rows: 6, cols: 5 },
  2: { rows: 7, cols: 6 },
  3: { rows: 8, cols: 6 },
  4: { rows: 9, cols: 7 },
  5: { rows: 10, cols: 8 },
};

/** Rotate a mask clockwise by `q` quarter turns. */
export function rotate(mask: number, q: number): number {
  let m = mask;
  for (let i = 0; i < ((q % 4) + 4) % 4; i++) m = ((m << 1) | (m >> 3)) & 15;
  return m;
}

const bits = (m: number) => (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1) + ((m >> 3) & 1);

function generate(rng: Rng, difficulty: Difficulty): LoopsPuzzle {
  const { rows, cols } = SHAPE[difficulty];
  const tiles = new Array<number>(rows * cols).fill(0);
  const link = (a: number, b: number, da: number, db: number) => {
    tiles[a]! |= da;
    tiles[b]! |= db;
  };
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      // Fewer junctions read better: links stop once a tile already has three.
      if (c < cols - 1 && rng.next() < 0.5 && bits(tiles[i]!) < 3 && bits(tiles[i + 1]!) < 3) link(i, i + 1, E, W);
      if (r < rows - 1 && rng.next() < 0.5 && bits(tiles[i]!) < 3 && bits(tiles[i + cols]!) < 3) link(i, i + cols, S, N);
    }
  // No blank tiles: give each a link to a random neighbour.
  tiles.forEach((m, i) => {
    if (m) return;
    const r = Math.floor(i / cols), c = i % cols;
    const opts: [number, number, number][] = [];
    if (c < cols - 1) opts.push([i + 1, E, W]);
    if (c > 0) opts.push([i - 1, W, E]);
    if (r < rows - 1) opts.push([i + cols, S, N]);
    if (r > 0) opts.push([i - cols, N, S]);
    const [j, da, db] = rng.pick(opts);
    link(i, j, da, db);
  });
  const spin = rng.fork('spin');
  let start = tiles.map(() => spin.int(0, 3));
  // Never hand out an already-solved board.
  if (tiles.every((m, i) => rotate(m, start[i]!) === m)) start = start.map((q, i) => (i === 0 ? q + 1 : q));
  return { rows, cols, tiles, start, difficulty };
}

export const maskAt = (p: LoopsPuzzle, s: LoopsState, i: number) => rotate(p.tiles[i]!, s.turns[i]!);

/** Tiles whose every line meets a neighbour's. */
export function connectedTiles(p: LoopsPuzzle, s: LoopsState): boolean[] {
  return p.tiles.map((_, i) => {
    const m = maskAt(p, s, i);
    const r = Math.floor(i / p.cols), c = i % p.cols;
    const ok = (dir: number, j: number | null, back: number) => {
      const has = (m & dir) !== 0;
      const other = j === null ? false : (maskAt(p, s, j) & back) !== 0;
      return has === other;
    };
    return (
      ok(N, r > 0 ? i - p.cols : null, S) &&
      ok(E, c < p.cols - 1 ? i + 1 : null, W) &&
      ok(S, r < p.rows - 1 ? i + p.cols : null, N) &&
      ok(W, c > 0 ? i - 1 : null, E)
    );
  });
}

const isSolved = (p: LoopsPuzzle, s: LoopsState) => connectedTiles(p, s).every(Boolean);

function applyMove(p: LoopsPuzzle, s: LoopsState, move: LoopsMove): LoopsState {
  if (move.kind === 'rotate') {
    if (bits(p.tiles[move.cell]!) === 4) return s; // a cross looks the same every way
    const turns = s.turns.slice();
    turns[move.cell]!++;
    return { ...s, turns, moves: s.moves + 1 };
  }
  const cell = p.tiles.findIndex((m, i) => maskAt(p, s, i) !== m);
  if (cell === -1) return s;
  const turns = s.turns.slice();
  while (rotate(p.tiles[cell]!, turns[cell]!) !== p.tiles[cell]) turns[cell]!++;
  return { ...s, turns, moves: s.moves + 1, hintsUsed: s.hintsUsed + 1 };
}

export const loops: GameModule<LoopsPuzzle, LoopsState, LoopsMove> = {
  meta: {
    id: 'loops',
    name: 'לולאות',
    tagline: 'לסובב אריחים עד שכל הקווים מתחברים',
    howTo: [
      'כל אריח הוא חלק נפרד, ונגיעה מסובבת אותו ברבע סיבוב.',
      'המטרה: שכל קו ייפגש עם קו של האריח השכן.',
      'שום קו לא מסתיים באוויר או מול קצה הלוח.',
      'כשהכל מחובר, הלוח נסגר לצורה אחת.',
    ],
    category: 'spatial',
    minutes: 2,
    parMs: { 1: 75_000, 2: 110_000, 3: 140_000, 4: 190_000, 5: 260_000 },
  },
  competition: {
    rule: 'first-to-solve',
    progress: (p, s) => connectedTiles(p, s).filter(Boolean).length / p.tiles.length,
    result: (p, s, timeMs) => ({ solved: isSolved(p, s), timeMs, moves: s.moves, mistakes: 0, hintsUsed: s.hintsUsed }),
    compare: compareBy['first-to-solve'],
  },
  generate,
  createState: (p) => ({ turns: p.start.slice(), moves: 0, hintsUsed: 0 }),
  applyMove,
  isSolved,
  hint: (p, s) => (isSolved(p, s) ? null : { kind: 'hint' }),
  nudge: (p, s, lv) => loopsNudge(p, s, lv),
  serializePuzzle: (p) => JSON.stringify(p),
  deserializePuzzle: (raw) => JSON.parse(raw) as LoopsPuzzle,
  serializeState: (s) => JSON.stringify(s),
  deserializeState: (raw) => JSON.parse(raw) as LoopsState,
};

const rowName = (i: number, cols: number) => Math.floor(i / cols) + 1;
const colName = (i: number, cols: number) => (i % cols) + 1;

/** Which line has a tile facing the wrong way: a place to look, not a turn to make. */
export function loopsNudge(p: LoopsPuzzle, s: LoopsState, level = 0): string | null {
  const ok = connectedTiles(p, s);
  const loose = ok.findIndex((v) => !v);
  if (loose < 0) return null;
  if (level === 0) return 'כדאי להתחיל מהפינות ומהקצוות: שם שום קו לא יכול לפנות החוצה, ולכן נשארים מעט כיוונים.';
  // A tile that isn't as in the finished board and touches the edge has the fewest options.
  const wrong = p.tiles.map((_, i) => i).filter((i) => maskAt(p, s, i) !== p.tiles[i]);
  const edge = (i: number) => i < p.cols || i >= p.cols * (p.rows - 1) || i % p.cols === 0 || i % p.cols === p.cols - 1;
  const at = wrong.find(edge) ?? wrong[0] ?? loose;
  if (level === 1) return `בשורה ${rowName(at, p.cols)} מלמעלה יש אריח שעוד צריך סיבוב.`;
  return `האריח בשורה ${rowName(at, p.cols)}, מספר ${colName(at, p.cols)} משמאל, עוד לא בכיוון הנכון.`;
}
