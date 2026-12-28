import { compareBy, type Difficulty, type GameModule, type Rng } from '@krazy/game-sdk';

/*
 * Sequence (רצף): pads light up in order; play the order back. Each round adds one step.
 * A wrong pad costs a life and plays the round again from the start.
 */

export interface SequencePuzzle {
  readonly pads: number;
  /** The full sequence; round r plays its first `start + r` steps. */
  readonly steps: readonly number[];
  readonly start: number;
  readonly difficulty: Difficulty;
  /** Played without lives: see GameModule.endless. */
  readonly endless?: boolean;
}

export interface SequenceState {
  /** Steps in the round being played. */
  readonly length: number;
  /** How many steps of it were played back correctly. */
  readonly at: number;
  readonly lives: number;
  readonly moves: number;
  readonly mistakes: number;
  readonly hintsUsed: number;
}

export type SequenceMove = { readonly kind: 'press'; readonly pad: number } | { readonly kind: 'hint' };

export const LIVES = 3;
const SHAPE: Record<Difficulty, { pads: number; start: number; goal: number }> = {
  1: { pads: 4, start: 3, goal: 8 },
  2: { pads: 4, start: 4, goal: 10 },
  3: { pads: 6, start: 4, goal: 11 },
  4: { pads: 6, start: 5, goal: 13 },
  5: { pads: 9, start: 5, goal: 15 },
};

function generate(rng: Rng, difficulty: Difficulty): SequencePuzzle {
  const { pads, start, goal } = SHAPE[difficulty];
  const steps: number[] = [];
  while (steps.length < goal) {
    const pad = rng.int(0, pads - 1);
    // No pad three times running: it blurs together on screen.
    if (steps.length >= 2 && steps[steps.length - 1] === pad && steps[steps.length - 2] === pad) continue;
    steps.push(pad);
  }
  return { pads, steps, start, difficulty };
}

function applyMove(p: SequencePuzzle, s: SequenceState, move: SequenceMove): SequenceState {
  if (s.length > p.steps.length || s.lives <= 0) return s;
  const advance = (extra: Partial<SequenceState>): SequenceState => {
    const at = s.at + 1;
    return at === s.length ? { ...s, ...extra, length: s.length + 1, at: 0, moves: s.moves + 1 } : { ...s, ...extra, at, moves: s.moves + 1 };
  };
  if (move.kind === 'hint') return advance({ hintsUsed: s.hintsUsed + 1 });
  if (p.steps[s.at] === move.pad) return advance({});
  return { ...s, at: 0, lives: p.endless ? s.lives : s.lives - 1, moves: s.moves + 1, mistakes: s.mistakes + 1 };
}

const isSolved = (p: SequencePuzzle, s: SequenceState) => s.length > p.steps.length;

export const sequence: GameModule<SequencePuzzle, SequenceState, SequenceMove> = {
  meta: {
    id: 'sequence',
    name: 'רצף',
    tagline: 'לזכור את הסדר, צעד אחרי צעד',
    howTo: [
      'הכפתורים נדלקים אחד אחרי השני. צריך ללחוץ עליהם באותו סדר.',
      'בכל סיבוב מתווסף עוד צעד לרצף.',
      'טעות מורידה לב, והסיבוב מתנגן שוב מההתחלה. יש שלושה לבבות.',
      'לכל כפתור צליל משלו, אז אפשר גם להקשיב.',
    ],
    category: 'memory',
    minutes: 2,
    parMs: { 1: 50_000, 2: 75_000, 3: 100_000, 4: 130_000, 5: 170_000 },
  },
  competition: {
    rule: 'first-to-solve',
    progress: (p, s) => Math.max(0, s.length - p.start) / (p.steps.length - p.start + 1),
    result: (p, s, timeMs) => ({ solved: isSolved(p, s), timeMs, moves: s.moves, mistakes: s.mistakes, hintsUsed: s.hintsUsed }),
    compare: compareBy['first-to-solve'],
  },
  generate,
  createState: (p) => ({ length: p.start, at: 0, lives: LIVES, moves: 0, mistakes: 0, hintsUsed: 0 }),
  applyMove,
  isSolved,
  isOver: (p, s) => isSolved(p, s) || s.lives <= 0,
  endless: (p) => ({ ...p, endless: true }),
  hint: (p, s) => (isSolved(p, s) || s.lives <= 0 ? null : { kind: 'hint' }),
  nudge: (p, s, lv) => sequenceNudge(p, s, lv),
  serializePuzzle: (p) => JSON.stringify(p),
  deserializePuzzle: (raw) => JSON.parse(raw) as SequencePuzzle,
  serializeState: (s) => JSON.stringify(s),
  deserializeState: (raw) => JSON.parse(raw) as SequenceState,
};

/** Where she is in the round, then whether the next pad repeats one she just pressed. */
export function sequenceNudge(p: SequencePuzzle, s: SequenceState, level = 0): string | null {
  const next = p.steps[s.at];
  if (next === undefined) return null;
  if (level === 0) return `עוד ${s.length - s.at} צעדים בסבב הזה. הבא הוא הצעד ה־${s.at + 1}.`;
  const prev = s.at > 0 ? p.steps[s.at - 1] : undefined;
  const earlier = p.steps.slice(0, s.at).lastIndexOf(next);
  if (prev === next) return 'הצעד הבא חוזר על אותו כפתור שוב.';
  return earlier >= 0 ? `הצעד הבא הוא אותו כפתור כמו בצעד ה־${earlier + 1}.` : 'הצעד הבא הוא כפתור שעוד לא היה בסבב הזה.';
}
