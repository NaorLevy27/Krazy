import { compareBy, type Difficulty, type GameModule, type Rng } from '@krazy/game-sdk';

/*
 * Water sort: pour between tubes until every tube holds a single colour. Pouring needs an
 * empty tube or a matching top colour. Every generated puzzle is checked solvable.
 */

export const CAPACITY = 4;

export interface WaterPuzzle {
  /** Bottom to top, colour ids. */
  readonly tubes: readonly (readonly number[])[];
  readonly colors: number;
  readonly difficulty: Difficulty;
}

export interface WaterState {
  readonly tubes: readonly (readonly number[])[];
  readonly moves: number;
  readonly hintsUsed: number;
  /** Remaining hint plan, valid only while the tubes still match `planFor`. */
  readonly plan?: readonly (readonly [number, number])[];
  readonly planFor?: string;
}

export type WaterMove = { readonly kind: 'pour'; readonly from: number; readonly to: number } | { readonly kind: 'hint' } | { readonly kind: 'reset' };

const COLORS: Record<Difficulty, number> = { 1: 5, 2: 6, 3: 8, 4: 9, 5: 10 };
const EMPTY_TUBES = 2;

type Tubes = readonly (readonly number[])[];

const top = (t: readonly number[]) => t[t.length - 1];
const snapshot = (tubes: Tubes) => tubes.map((t) => t.join(',')).join('|');

/** How many of the top colour would move from `a` into `b`, or 0. */
export function pourAmount(a: readonly number[], b: readonly number[]): number {
  if (a.length === 0 || b.length >= CAPACITY) return 0;
  if (b.length > 0 && top(b) !== top(a)) return 0;
  let run = 1;
  while (run < a.length && a[a.length - 1 - run] === top(a)) run++;
  return Math.min(run, CAPACITY - b.length);
}

function pour(tubes: Tubes, from: number, to: number): Tubes | null {
  const n = pourAmount(tubes[from]!, tubes[to]!);
  if (!n || from === to) return null;
  const a = tubes[from]!.slice(0, tubes[from]!.length - n);
  const b = [...tubes[to]!, ...tubes[from]!.slice(tubes[from]!.length - n)];
  return tubes.map((t, i) => (i === from ? a : i === to ? b : t));
}

const done = (t: readonly number[]) => t.length === 0 || (t.length === CAPACITY && t.every((x) => x === t[0]));
const solvedTubes = (tubes: Tubes) => tubes.every(done);

/** Depth-first search over pours, tubes treated as interchangeable. Returns the moves, or null. */
export function solve(start: Tubes, budget = 60_000): [number, number][] | null {
  const seen = new Set<string>();
  const key = (tubes: Tubes) => tubes.map((t) => t.join(',')).sort().join('|');
  const moves: [number, number][] = [];
  let nodes = 0;
  const walk = (tubes: Tubes): boolean => {
    if (solvedTubes(tubes)) return true;
    if (++nodes > budget) return false;
    const k = key(tubes);
    if (seen.has(k)) return false;
    seen.add(k);
    for (let from = 0; from < tubes.length; from++) {
      const a = tubes[from]!;
      if (a.length === 0 || done(a)) continue;
      const uniform = a.every((x) => x === a[0]);
      for (let to = 0; to < tubes.length; to++) {
        if (to === from) continue;
        const b = tubes[to]!;
        if (b.length === 0 && uniform) continue; // moving a single-colour tube into an empty one is pointless
        const next = pour(tubes, from, to);
        if (!next) continue;
        moves.push([from, to]);
        if (walk(next)) return true;
        moves.pop();
      }
    }
    return false;
  };
  return walk(start) ? moves : null;
}

function generate(rng: Rng, difficulty: Difficulty): WaterPuzzle {
  const colors = COLORS[difficulty];
  for (let attempt = 0; ; attempt++) {
    const sub = rng.fork(`w${attempt}`);
    const balls = sub.shuffle(Array.from({ length: colors * CAPACITY }, (_, i) => Math.floor(i / CAPACITY)));
    const tubes: number[][] = Array.from({ length: colors }, (_, t) => balls.slice(t * CAPACITY, t * CAPACITY + CAPACITY));
    for (let e = 0; e < EMPTY_TUBES; e++) tubes.push([]);
    if (tubes.some((t) => t.length && done(t))) continue;
    if (attempt < 50 && !solve(tubes)) continue;
    return { tubes, colors, difficulty };
  }
}

function applyMove(p: WaterPuzzle, s: WaterState, move: WaterMove): WaterState {
  if (move.kind === 'pour') {
    const next = pour(s.tubes, move.from, move.to);
    return next ? { ...s, tubes: next, moves: s.moves + 1, plan: undefined, planFor: undefined } : s;
  }
  if (move.kind === 'reset') return s.moves === 0 ? s : { tubes: p.tubes.map((t) => t.slice()), moves: s.moves + 1, hintsUsed: s.hintsUsed };
  // Follow one plan across hints, so consecutive hints never undo each other.
  const plan = s.plan && s.planFor === snapshot(s.tubes) ? s.plan : solve(s.tubes);
  if (!plan?.length) return s;
  const [from, to] = plan[0]!;
  const tubes = pour(s.tubes, from, to)!;
  return { ...s, tubes, moves: s.moves + 1, hintsUsed: s.hintsUsed + 1, plan: plan.slice(1), planFor: snapshot(tubes) };
}

export const waterSort: GameModule<WaterPuzzle, WaterState, WaterMove> = {
  meta: {
    id: 'water-sort',
    name: 'מבחנות צבע',
    tagline: 'למזוג עד שבכל מבחנה צבע אחד',
    howTo: [
      'נוגעים במבחנה ואז במבחנה אחרת כדי למזוג.',
      'מוזגים רק לתוך מבחנה ריקה, או על צבע זהה.',
      'בכל מבחנה נכנסות ארבע מנות.',
      'המטרה: שבכל מבחנה יהיה צבע אחד בלבד.',
      'נתקעת? ״ביטול״ מחזיר מזיגה אחת, ו״מההתחלה״ מחזיר את הלוח כמו שהיה.',
    ],
    category: 'spatial',
    minutes: 3,
    parMs: { 1: 45_000, 2: 70_000, 3: 100_000, 4: 160_000, 5: 220_000 },
  },
  competition: {
    rule: 'first-to-solve',
    progress: (p, s) => s.tubes.filter((t) => t.length === CAPACITY && done(t)).length / p.colors,
    result: (p, s, timeMs) => ({ solved: solvedTubes(s.tubes), timeMs, moves: s.moves, mistakes: 0, hintsUsed: s.hintsUsed }),
    compare: compareBy['first-to-solve'],
  },
  generate,
  createState: (p) => ({ tubes: p.tubes.map((t) => t.slice()), moves: 0, hintsUsed: 0 }),
  applyMove,
  isSolved: (_p, s) => solvedTubes(s.tubes),
  hint: (_p, s) => (solvedTubes(s.tubes) ? null : { kind: 'hint' }),
  nudge: (_p, s, lv) => waterNudge(s, lv),
  serializePuzzle: (p) => JSON.stringify(p),
  deserializePuzzle: (raw) => JSON.parse(raw) as WaterPuzzle,
  serializeState: (s) => JSON.stringify(s),
  deserializeState: (raw) => JSON.parse(raw) as WaterState,
};

/** "the 2nd from the right in the top row": the board is laid out right to left, two rows past seven tubes. */
export function tubePlace(i: number, count: number): string {
  const perRow = count > 7 ? Math.ceil(count / 2) : count;
  const row = Math.floor(i / perRow);
  const place = `ה־${(i % perRow) + 1} מימין`;
  return count > 7 ? `${place} בשורה ה${row === 0 ? 'עליונה' : 'תחתונה'}` : place;
}

/** Which tube to work on first, then what to look for as its target. */
export function waterNudge(s: WaterState, level = 0): string | null {
  const plan = s.plan && s.planFor === snapshot(s.tubes) ? s.plan : solve(s.tubes);
  if (!plan) return 'מכאן כבר אי אפשר לסיים. אפשר לבטל כמה מזיגות, או ללחוץ ״מההתחלה״.';
  if (!plan.length) return null;
  const [from, to] = plan[0]!;
  const n = s.tubes.length;
  if (level === 0) return `כדאי למזוג עכשיו מהמבחנה ${tubePlace(from, n)}.`;
  if (level === 1) return s.tubes[to]!.length === 0 ? `מהמבחנה ${tubePlace(from, n)}: המזיגה הטובה היא למבחנה ריקה.` : `מהמבחנה ${tubePlace(from, n)}: יש מבחנה אחרת שאותו צבע כבר למעלה בה.`;
  return `למזוג מהמבחנה ${tubePlace(from, n)} אל המבחנה ${tubePlace(to, n)}.`;
}
