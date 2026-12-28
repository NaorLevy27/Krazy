import { compareBy, type Difficulty, type GameModule, type Rng } from '@krazy/game-sdk';

/*
 * Quick glance (מבט חטוף): squares light up for a moment; tap them from memory. Each round
 * lights one more square. A wrong tap costs a life and replays the round with a new pattern.
 */

export interface GlancePuzzle {
  readonly size: number;
  /** Lit squares per round; extra patterns follow, used when a round is replayed. */
  readonly rounds: readonly (readonly number[])[];
  readonly spares: readonly (readonly number[])[];
  readonly difficulty: Difficulty;
  /** Played without lives: see GameModule.endless. */
  readonly endless?: boolean;
}

export interface GlanceState {
  readonly round: number;
  /** Which pattern of the round is showing: 0 is the first, then the spares in turn. */
  readonly attempt: number;
  readonly hit: readonly number[];
  readonly lives: number;
  readonly moves: number;
  readonly mistakes: number;
  readonly hintsUsed: number;
}

export type GlanceMove = { readonly kind: 'tap'; readonly cell: number } | { readonly kind: 'hint' };

export const LIVES = 3;
const SHAPE: Record<Difficulty, { size: number; from: number; rounds: number }> = {
  1: { size: 4, from: 3, rounds: 6 },
  2: { size: 5, from: 4, rounds: 7 },
  3: { size: 5, from: 5, rounds: 8 },
  4: { size: 6, from: 5, rounds: 8 },
  5: { size: 6, from: 6, rounds: 8 },
};

const pattern = (rng: Rng, size: number, k: number) => rng.shuffle(Array.from({ length: size * size }, (_, i) => i)).slice(0, k).sort((a, b) => a - b);

function generate(rng: Rng, difficulty: Difficulty): GlancePuzzle {
  const { size, from, rounds } = SHAPE[difficulty];
  const lengths = Array.from({ length: rounds }, (_, r) => from + r);
  return {
    size,
    rounds: lengths.map((k, r) => pattern(rng.fork(`r${r}`), size, k)),
    spares: lengths.flatMap((k, r) => Array.from({ length: LIVES }, (_, j) => pattern(rng.fork(`s${r}-${j}`), size, k))),
    difficulty,
  };
}

/** The pattern being played right now. */
export function current(p: GlancePuzzle, s: GlanceState): readonly number[] {
  return s.attempt === 0 ? p.rounds[s.round]! : p.spares[s.round * LIVES + s.attempt - 1]!;
}

function applyMove(p: GlancePuzzle, s: GlanceState, move: GlanceMove): GlanceState {
  if (s.round >= p.rounds.length || s.lives <= 0) return s;
  const target = current(p, s);
  const next = (hit: number[], extra: Partial<GlanceState>): GlanceState => {
    const done = hit.length === target.length;
    return { ...s, ...extra, hit: done ? [] : hit, round: done ? s.round + 1 : s.round, attempt: done ? 0 : s.attempt, moves: s.moves + 1 };
  };
  if (move.kind === 'hint') {
    const cell = target.find((c) => !s.hit.includes(c));
    if (cell === undefined) return s;
    return next([...s.hit, cell], { hintsUsed: s.hintsUsed + 1 });
  }
  if (s.hit.includes(move.cell)) return s;
  if (target.includes(move.cell)) return next([...s.hit, move.cell], {});
  // Wrong square: a life lost, and the same round again with a fresh pattern.
  return { ...s, hit: [], lives: p.endless ? s.lives : s.lives - 1, attempt: p.endless ? (s.attempt % LIVES) + 1 : Math.min(s.attempt + 1, LIVES), moves: s.moves + 1, mistakes: s.mistakes + 1 };
}

const isSolved = (p: GlancePuzzle, s: GlanceState) => s.round >= p.rounds.length;

export const glance: GameModule<GlancePuzzle, GlanceState, GlanceMove> = {
  meta: {
    id: 'glance',
    name: 'מבט חטוף',
    tagline: 'משבצות נדלקות לרגע. איפה הן היו?',
    howTo: [
      'כמה משבצות נדלקות לשנייה ונכבות.',
      'נוגעים בכל המשבצות שנדלקו, בכל סדר.',
      'בכל סיבוב נדלקת עוד משבצת. טעות מורידה לב ומתחילה את הסיבוב מחדש עם דוגמה חדשה.',
      'יש שלושה לבבות. פעם אחת בכל סיבוב אפשר לבקש ״להראות שוב״, לפני הנגיעה הראשונה.',
    ],
    category: 'memory',
    minutes: 2,
    parMs: { 1: 40_000, 2: 60_000, 3: 80_000, 4: 100_000, 5: 130_000 },
  },
  competition: {
    rule: 'first-to-solve',
    progress: (p, s) => s.round / p.rounds.length,
    result: (p, s, timeMs) => ({ solved: isSolved(p, s), timeMs, moves: s.moves, mistakes: s.mistakes, hintsUsed: s.hintsUsed }),
    compare: compareBy['first-to-solve'],
  },
  generate,
  createState: () => ({ round: 0, attempt: 0, hit: [], lives: LIVES, moves: 0, mistakes: 0, hintsUsed: 0 }),
  applyMove,
  isSolved,
  isOver: (p, s) => isSolved(p, s) || s.lives <= 0,
  endless: (p) => ({ ...p, endless: true }),
  hint: (p, s) => (isSolved(p, s) || s.lives <= 0 ? null : { kind: 'hint' }),
  nudge: (p, s, lv) => glanceNudge(p, s, lv),
  serializePuzzle: (p) => JSON.stringify(p),
  deserializePuzzle: (raw) => JSON.parse(raw) as GlancePuzzle,
  serializeState: (s) => JSON.stringify(s),
  deserializeState: (raw) => JSON.parse(raw) as GlanceState,
};

/** How many lit squares are left, then which row still has one. */
export function glanceNudge(p: GlancePuzzle, s: GlanceState, level = 0): string | null {
  const target = current(p, s);
  const left = target.filter((c) => !s.hit.includes(c));
  if (!left.length) return null;
  if (level === 0) return `נשארו עוד ${left.length} משבצות מוארות. [עצמי|עצום] עיניים ו[נסי|נסה] לראות את הצורה.`;
  if (level === 1) return `אחת מהן בשורה ${Math.floor(left[0]! / p.size) + 1} מלמעלה.`;
  return `בשורה ${Math.floor(left[0]! / p.size) + 1} מלמעלה, ${(left[0]! % p.size) < p.size / 2 ? 'בצד ימין' : 'בצד שמאל'}.`;
}
