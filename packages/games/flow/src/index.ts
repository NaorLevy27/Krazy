import { compareBy, type Difficulty, type GameModule, type Rng } from '@krazy/game-sdk';
import { adjacent, randomHamiltonianPath } from '@krazy/grid-kit';

/*
 * Flow: connect each pair of same-coloured dots with a pipe so that pipes never cross and
 * together fill the whole board. Built by cutting one random Hamiltonian path into pieces,
 * so a full solution always exists; any full, valid filling wins.
 */

export interface FlowPuzzle {
  readonly rows: number;
  readonly cols: number;
  /** Two end cells per colour. */
  readonly ends: readonly (readonly [number, number])[];
  readonly solution: readonly (readonly number[])[];
  readonly difficulty: Difficulty;
}

export interface FlowState {
  readonly paths: readonly (readonly number[])[];
  readonly moves: number;
  readonly hintsUsed: number;
}

export type FlowMove =
  | { readonly kind: 'draw'; readonly color: number; readonly cells: readonly number[] }
  | { readonly kind: 'clear'; readonly color: number }
  | { readonly kind: 'hint' };

const SHAPE: Record<Difficulty, { size: number; colors: number }> = {
  1: { size: 6, colors: 5 },
  2: { size: 7, colors: 6 },
  3: { size: 8, colors: 7 },
  4: { size: 9, colors: 8 },
  5: { size: 10, colors: 9 },
};

const MIN_PIPE = 3;

function generate(rng: Rng, difficulty: Difficulty): FlowPuzzle {
  const { size, colors } = SHAPE[difficulty];
  const g = { rows: size, cols: size };
  for (let attempt = 0; ; attempt++) {
    const path = randomHamiltonianPath(g, rng.fork(`p${attempt}`));
    // Random cut lengths, each at least MIN_PIPE, summing to the whole board.
    const sub = rng.fork(`c${attempt}`);
    const lengths = new Array<number>(colors).fill(MIN_PIPE);
    for (let left = path.length - colors * MIN_PIPE; left > 0; left--) lengths[sub.int(0, colors - 1)]!++;
    const pieces: number[][] = [];
    let at = 0;
    for (const len of lengths) {
      pieces.push(path.slice(at, at + len));
      at += len;
    }
    // A pipe whose ends touch makes a trivial pair: try another cut.
    if (pieces.some((pc) => adjacent(g, pc[0]!, pc[pc.length - 1]!)) && attempt < 30) continue;
    return {
      rows: size,
      cols: size,
      ends: pieces.map((pc) => [pc[0]!, pc[pc.length - 1]!] as const),
      solution: pieces,
      difficulty,
    };
  }
}

/** The colour whose dot sits on `cell`, or -1. */
export const dotAt = (p: FlowPuzzle, cell: number) => p.ends.findIndex(([a, b]) => a === cell || b === cell);

export const isConnected = (p: FlowPuzzle, path: readonly number[], color: number) => {
  const [a, b] = p.ends[color]!;
  return path.length >= 2 && ((path[0] === a && path[path.length - 1] === b) || (path[0] === b && path[path.length - 1] === a));
};

function setPath(p: FlowPuzzle, s: FlowState, color: number, cells: readonly number[]): FlowState {
  const g = { rows: p.rows, cols: p.cols };
  if (cells.length === 0) return s;
  const [a, b] = p.ends[color]!;
  if (cells[0] !== a && cells[0] !== b) return s;
  const clean: number[] = [];
  for (const c of cells) {
    if (clean.length && !adjacent(g, clean[clean.length - 1]!, c)) break;
    if (clean.includes(c)) break;
    const dot = dotAt(p, c);
    if (dot >= 0 && dot !== color) break; // other colours' dots block the pipe
    clean.push(c);
    if (clean.length > 1 && (c === a || c === b)) break; // reached the partner dot
  }
  const taken = new Set(clean);
  const paths = s.paths.map((pt, k) => {
    if (k === color) return clean;
    const cut = pt.findIndex((c) => taken.has(c));
    return cut === -1 ? pt : pt.slice(0, cut);
  });
  return { ...s, paths, moves: s.moves + 1 };
}

const samePath = (path: readonly number[], mine: readonly number[]) =>
  mine.length === path.length && (mine.every((c, i) => c === path[i]) || mine.every((c, i) => c === path[path.length - 1 - i]));

function applyMove(p: FlowPuzzle, s: FlowState, move: FlowMove): FlowState {
  if (move.kind === 'draw') return setPath(p, s, move.color, move.cells);
  if (move.kind === 'clear') {
    if (!s.paths[move.color]?.length) return s;
    return { ...s, paths: s.paths.map((pt, k) => (k === move.color ? [] : pt)), moves: s.moves + 1 };
  }
  // First a pair that isn't joined, then a joined one that leaves cells empty.
  const loose = p.ends.findIndex((_, k) => !isConnected(p, s.paths[k]!, k));
  const color = loose >= 0 ? loose : p.solution.findIndex((path, k) => !samePath(path, s.paths[k] ?? []));
  if (color === -1) return s;
  return { ...setPath(p, s, color, p.solution[color]!), hintsUsed: s.hintsUsed + 1 };
}

function isSolved(p: FlowPuzzle, s: FlowState): boolean {
  if (!p.ends.every((_, k) => isConnected(p, s.paths[k]!, k))) return false;
  return s.paths.reduce((n, pt) => n + pt.length, 0) === p.rows * p.cols;
}

export const flow: GameModule<FlowPuzzle, FlowState, FlowMove> = {
  meta: {
    id: 'flow',
    name: 'צינורות צבע',
    tagline: 'לחבר כל זוג צבעים ולמלא את הלוח',
    howTo: [
      'מחברים כל זוג נקודות באותו צבע בצינור.',
      'צינורות לא חוצים זה את זה.',
      'כל המשבצות בלוח צריכות להתמלא.',
      'גוררים מנקודה. נגיעה בצינור קיים ממשיכה אותו או מקצרת אותו.',
    ],
    category: 'spatial',
    minutes: 2,
    parMs: { 1: 30_000, 2: 50_000, 3: 75_000, 4: 110_000, 5: 160_000 },
  },
  competition: {
    rule: 'first-to-solve',
    progress: (p, s) => {
      const filled = s.paths.reduce((n, pt, k) => n + (isConnected(p, pt, k) ? pt.length : 0), 0);
      return filled / (p.rows * p.cols);
    },
    result: (p, s, timeMs) => ({ solved: isSolved(p, s), timeMs, moves: s.moves, mistakes: 0, hintsUsed: s.hintsUsed }),
    compare: compareBy['first-to-solve'],
  },
  generate,
  createState: (p) => ({ paths: p.ends.map(() => []), moves: 0, hintsUsed: 0 }),
  applyMove,
  isSolved,
  hint: (p, s) => (isSolved(p, s) ? null : { kind: 'hint' }),
  nudge: (p, s, lv) => flowNudge(p, s, lv),
  serializePuzzle: (p) => JSON.stringify(p),
  deserializePuzzle: (raw) => JSON.parse(raw) as FlowPuzzle,
  serializeState: (s) => JSON.stringify(s),
  deserializeState: (raw) => JSON.parse(raw) as FlowState,
};

const rowName = (i: number, cols: number) => Math.floor(i / cols) + 1;

/** Which pair of dots to join next (the shortest one still open), not the way to go. */
export const FLOW_COLORS = ['הוורוד', 'הירוק', 'הצהוב', 'הכחול', 'הסגול', 'הכתום', 'החום', 'הטורקיז', 'הבז׳', 'הכחול הכהה'];

export function flowNudge(p: FlowPuzzle, s: FlowState, level = 0): string | null {
  const open = p.solution.map((path, color) => ({ path, color })).filter(({ path, color }) => {
    return !samePath(path, s.paths[color] ?? []);
  });
  if (!open.length) return null;
  const allJoined = p.ends.every((_, k) => isConnected(p, s.paths[k]!, k));
  const { color, path } = open.sort((a, b) => a.path.length - b.path.length)[0]!;
  const name = FLOW_COLORS[color];
  if (allJoined && level === 0) return 'כל הצבעים מחוברים, אבל נשארו משבצות ריקות. צריך להאריך צינור אחד או יותר כדי למלא אותן.';
  if (level === 0) return `כדאי להתחיל מהצבע ${name}: הדרך שלו קצרה יחסית, והיא פותחת מקום לאחרים.`;
  const [a] = p.ends[color]!;
  const from = path[0] === a ? path : [...path].reverse();
  const d = from[1]! - from[0]!;
  const way = d === 1 ? 'ימינה' : d === -1 ? 'שמאלה' : d < 0 ? 'למעלה' : 'למטה';
  if (level === 1) return `הצינור ${name} באורך ${path.length} משבצות.`;
  return `הצינור ${name}: מהנקודה שבשורה ${rowName(a, p.cols)} יוצאים ${way}.`;
}
