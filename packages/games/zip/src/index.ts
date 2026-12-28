import { compareBy, type Difficulty, type GameModule, type Rng } from '@krazy/game-sdk';
import { adjacent, randomHamiltonianPath } from '@krazy/grid-kit';

/*
 * Zip: draw one line that fills every cell and passes the numbered dots in order,
 * from 1 to the last. Any line that does so wins, not only the generator's.
 */

export interface ZipPuzzle {
  readonly rows: number;
  readonly cols: number;
  /** Cells of the numbered dots, in order. */
  readonly checkpoints: readonly number[];
  readonly solution: readonly number[];
  readonly difficulty: Difficulty;
}

export interface ZipState {
  readonly path: readonly number[];
  readonly moves: number;
  readonly hintsUsed: number;
}

export type ZipMove = { readonly kind: 'to'; readonly cell: number } | { readonly kind: 'reset' } | { readonly kind: 'hint' };

const SHAPE: Record<Difficulty, { size: number; dots: number }> = {
  1: { size: 6, dots: 10 },
  2: { size: 6, dots: 7 },
  3: { size: 7, dots: 8 },
  4: { size: 8, dots: 11 },
  5: { size: 9, dots: 13 },
};

function generate(rng: Rng, difficulty: Difficulty): ZipPuzzle {
  const { size, dots } = SHAPE[difficulty];
  const g = { rows: size, cols: size };
  const solution = randomHamiltonianPath(g, rng.fork('path'));
  const last = solution.length - 1;
  // Dots spread along the line: evenly spaced slots, each nudged a little.
  const picks = new Set<number>([0, last]);
  const step = last / (dots - 1);
  for (let k = 1; k < dots - 1; k++) {
    const base = Math.round(k * step);
    const jitter = rng.int(-Math.floor(step / 3), Math.floor(step / 3));
    picks.add(Math.min(last - 1, Math.max(1, base + jitter)));
  }
  const checkpoints = [...picks].sort((a, b) => a - b).map((i) => solution[i]!);
  return { rows: size, cols: size, checkpoints, solution, difficulty };
}

const total = (p: ZipPuzzle) => p.rows * p.cols;

function applyMove(p: ZipPuzzle, s: ZipState, move: ZipMove): ZipState {
  const g = { rows: p.rows, cols: p.cols };
  if (move.kind === 'reset') return s.path.length ? { ...s, path: [], moves: s.moves + 1 } : s;
  if (move.kind === 'hint') {
    if (isSolved(p, s)) return s;
    const { keep, line } = planFor(p, s.path);
    return { ...s, path: line.slice(0, Math.max(keep + 1, 2)), moves: s.moves + 1, hintsUsed: s.hintsUsed + 1 };
  }
  const { cell } = move;
  if (s.path.length === 0) return cell === p.checkpoints[0] ? { ...s, path: [cell], moves: s.moves + 1 } : s;
  const at = s.path.indexOf(cell);
  if (at >= 0) {
    // Going back over the line erases it to that point.
    return at === s.path.length - 1 ? s : { ...s, path: s.path.slice(0, at + 1), moves: s.moves + 1 };
  }
  const end = s.path[s.path.length - 1]!;
  if (!adjacent(g, end, cell)) return s;
  const reached = s.path.filter((c) => p.checkpoints.includes(c)).length;
  if (reached === p.checkpoints.length) return s; // the last dot ends the line
  const dot = p.checkpoints.indexOf(cell);
  if (dot >= 0 && dot !== reached) return s; // dots in order only
  if (dot === p.checkpoints.length - 1 && s.path.length + 1 < total(p)) return s; // last dot comes last
  return { ...s, path: [...s.path, cell], moves: s.moves + 1 };
}

/**
 * A way to finish from the line as drawn, or null. Depth-first, always trying the cell with the
 * fewest exits first, and giving up on a position that cuts off part of the board.
 */
export function completeFrom(p: ZipPuzzle, path: readonly number[], budget = 40_000): number[] | null {
  const n = total(p);
  const near = (c: number) => {
    const out: number[] = [];
    const x = c % p.cols;
    if (c >= p.cols) out.push(c - p.cols);
    if (c + p.cols < n) out.push(c + p.cols);
    if (x > 0) out.push(c - 1);
    if (x < p.cols - 1) out.push(c + 1);
    return out;
  };
  const dot = new Map(p.checkpoints.map((c, i) => [c, i]));
  const line = path.length ? [...path] : [p.checkpoints[0]!];
  const used = new Uint8Array(n);
  line.forEach((c) => (used[c] = 1));
  let next = line.filter((c) => dot.has(c)).length;
  let nodes = 0;
  const whole = (from: number) => {
    // Every empty cell must still be reachable, and only the last dot may be a dead end.
    const seen = new Uint8Array(n);
    const stack = [from];
    let count = 0;
    while (stack.length) {
      for (const c of near(stack.pop()!)) if (!used[c] && !seen[c]) (seen[c] = 1), count++, stack.push(c);
    }
    if (count !== n - line.length) return false;
    let dead = 0;
    for (let c = 0; c < n; c++) {
      if (used[c]) continue;
      const exits = near(c).filter((x) => !used[x] || x === from).length;
      if (exits === 0) return false;
      if (exits === 1 && c !== p.checkpoints[p.checkpoints.length - 1] && ++dead > 0) return false;
    }
    return true;
  };
  const walk = (): boolean => {
    if (line.length === n) return line[n - 1] === p.checkpoints[p.checkpoints.length - 1];
    if (++nodes > budget) return false;
    const at = line[line.length - 1]!;
    if (!whole(at)) return false;
    const options = near(at)
      .filter((c) => !used[c] && (!dot.has(c) || (dot.get(c) === next && (next < p.checkpoints.length - 1 || line.length === n - 1))))
      .sort((a, b) => near(a).filter((x) => !used[x]).length - near(b).filter((x) => !used[x]).length);
    for (const c of options) {
      const isDot = dot.has(c);
      line.push(c);
      used[c] = 1;
      if (isDot) next++;
      if (walk()) return true;
      line.pop();
      used[c] = 0;
      if (isDot) next--;
    }
    return false;
  };
  return walk() ? line : null;
}

/** The line to steer towards: the drawn one if it can be finished, else back to where it could. */
function planFor(p: ZipPuzzle, path: readonly number[]): { keep: number; line: readonly number[] } {
  if (path.length <= p.solution.length && path.every((c, i) => c === p.solution[i])) return { keep: path.length, line: p.solution };
  for (let keep = path.length; keep > 0; keep--) {
    const line = completeFrom(p, path.slice(0, keep), keep === path.length ? 40_000 : 6_000);
    if (line) return { keep, line };
  }
  return { keep: 0, line: p.solution };
}

const isSolved = (p: ZipPuzzle, s: ZipState) =>
  s.path.length === total(p) && s.path[s.path.length - 1] === p.checkpoints[p.checkpoints.length - 1];

export const zip: GameModule<ZipPuzzle, ZipState, ZipMove> = {
  meta: {
    id: 'zip',
    name: 'זיפ',
    tagline: 'קו אחד דרך כל המשבצות, לפי המספרים',
    howTo: [
      'מציירים קו אחד שעובר בכל המשבצות, כל משבצת פעם אחת.',
      'הקו עובר דרך המספרים לפי הסדר: מ-1 ועד המספר האחרון.',
      'גוררים מהמספר 1. חזרה על הקו מוחקת אותו עד לנקודה הזו. אפשר גם לגעת במשבצת הבאה, או להזיז עם חיצי המקלדת.',
    ],
    category: 'spatial',
    minutes: 2,
    parMs: { 1: 30_000, 2: 45_000, 3: 60_000, 4: 90_000, 5: 120_000 },
  },
  competition: {
    rule: 'first-to-solve',
    progress: (p, s) => s.path.length / total(p),
    result: (p, s, timeMs) => ({ solved: isSolved(p, s), timeMs, moves: s.moves, mistakes: 0, hintsUsed: s.hintsUsed }),
    compare: compareBy['first-to-solve'],
  },
  generate,
  createState: () => ({ path: [], moves: 0, hintsUsed: 0 }),
  applyMove,
  isSolved,
  hint: (p, s) => (isSolved(p, s) ? null : { kind: 'hint' }),
  nudge: (p, s, lv) => zipNudge(p, s, lv),
  serializePuzzle: (p) => JSON.stringify(p),
  deserializePuzzle: (raw) => JSON.parse(raw) as ZipPuzzle,
  serializeState: (s) => JSON.stringify(s),
  deserializeState: (raw) => JSON.parse(raw) as ZipState,
};

const stepName = (p: ZipPuzzle, a: number, b: number) => (b === a - p.cols ? 'למעלה' : b === a + p.cols ? 'למטה' : b === a + 1 ? 'ימינה' : 'שמאלה');

/** Where the path went off, or which way it goes next from where it stands. */
export function zipNudge(p: ZipPuzzle, s: ZipState, level = 0): string | null {
  if (isSolved(p, s)) return null;
  const { keep: k, line } = planFor(p, s.path);
  if (k < s.path.length) {
    if (level === 0) return 'מהמקום הזה כבר אי אפשר לעבור בכל המשבצות. כדאי לחזור קצת על הקו.';
    const dot = p.checkpoints.filter((c) => line.slice(0, k).includes(c)).length;
    return `עד המשבצת ה־${k} הדרך טובה (קצת אחרי המספר ${dot}). [חזרי|חזור] לשם ו[נסי|נסה] כיוון אחר.`;
  }
  const at = line[k - 1] ?? line[0]!;
  const next = line[k]!;
  const dr = Math.floor(next / p.cols) - Math.floor(at / p.cols);
  const dc = (next % p.cols) - (at % p.cols);
  const way = dr < 0 ? 'למעלה' : dr > 0 ? 'למטה' : dc > 0 ? 'ימינה' : 'שמאלה';
  if (k === 0) return level === 0 ? 'מתחילים מהמספר 1. כדאי קודם להסתכל על הפינות: מהן יש רק שתי דרכים.' : `מהמספר 1 כדאי לצאת ${stepName(p, line[0]!, line[1]!)}.`;
  if (level === 0) return `מהמשבצת שבה הדרך נגמרת, הצעד הבא הוא ${way}. אחר כך הלאה לבד!`;
  const after = line[k + 1];
  if (after === undefined) return `הצעד האחרון: ${way}.`;
  const dr2 = Math.floor(after / p.cols) - Math.floor(next / p.cols), dc2 = (after % p.cols) - (next % p.cols);
  const way2 = dr2 < 0 ? 'למעלה' : dr2 > 0 ? 'למטה' : dc2 > 0 ? 'ימינה' : 'שמאלה';
  return `שני הצעדים הבאים: ${way}, ואז ${way2}.`;
}
