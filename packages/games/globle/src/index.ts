import { compareBy, dealOne, type Difficulty, type GameModule, type Rng } from '@krazy/game-sdk';
import { ANSWERS, borderKm, byId, COUNTRIES, countryClue, fameOf } from '@krazy/geo';

/*
 * Globle: find the mystery country on a globe. Every guess is coloured by how close its
 * border is to the answer's, from pale (far) to deep (touching).
 */

export interface GloblePuzzle {
  readonly answer: string;
  readonly difficulty: Difficulty;
  /** Guesses allowed, in the short cut of a match. */
  readonly cap?: number;
}

export interface GlobleState {
  readonly guesses: readonly string[];
  readonly moves: number;
  readonly hintsUsed: number;
}

export type GlobleMove = { readonly kind: 'guess'; readonly id: string } | { readonly kind: 'hint' };

const FAME: Record<Difficulty, readonly number[]> = { 1: [1], 2: [1, 2], 3: [2, 3], 4: [3, 4], 5: [4, 5] };

export const closenessKm = (p: GloblePuzzle, id: string) => borderKm(byId.get(id)!, byId.get(p.answer)!);

/** Guesses in the short cut. */
export const SHORT_GUESSES = 8;
const isSolved = (p: GloblePuzzle, s: GlobleState) => s.guesses.includes(p.answer);
const isOver = (p: GloblePuzzle, s: GlobleState) => isSolved(p, s) || (p.cap !== undefined && s.guesses.length >= p.cap);

export const globle: GameModule<GloblePuzzle, GlobleState, GlobleMove> = {
  meta: {
    id: 'globle',
    name: 'גלובל',
    tagline: 'חם או קר, על פני כדור הארץ',
    howTo: [
      'מנחשים מדינה, והיא נצבעת על הגלובוס.',
      'ככל שהצבע כהה יותר, הגבול שלה קרוב יותר למדינה הסודית. מדינה שכנה כמעט שחורה.',
      'אין הגבלה על ניחושים. המטרה: כמה שפחות. עד חמישה ניחושים שווים שלושה כוכבים.',
      'גוררים כדי לסובב את הגלובוס.',
    ],
    daily: true,
    category: 'geography',
    minutes: 3,
  },
  competition: {
    rule: 'fewest-attempts',
    progress: (p, s) => (isSolved(p, s) ? 1 : Math.max(0, ...s.guesses.map((g) => 1 - closenessKm(p, g) / 15000))),
    result: (p, s, timeMs) => ({ solved: isSolved(p, s), timeMs, attempts: s.guesses.length, moves: s.guesses.length, mistakes: Math.max(0, s.guesses.length - 1), hintsUsed: s.hintsUsed }),
    compare: compareBy['fewest-attempts'],
    rate: (r) => {
      const n = r.attempts ?? 99;
      return { rating: n <= 5 ? 3 : n <= 9 ? 2 : 1, why: '3 כוכבים: עד 5 ניחושים · 2: עד 9 · 1: יותר' };
    },
  },
  generate: (rng: Rng, difficulty: Difficulty) => {
    const pool = ANSWERS.filter((c) => c.globe && FAME[difficulty].includes(fameOf(c.id)));
    return { answer: dealOne('globle', pool, difficulty, rng).id, difficulty };
  },
  createState: () => ({ guesses: [], moves: 0, hintsUsed: 0 }),
  applyMove: (p, s, move) => {
    if (isOver(p, s)) return s;
    if (move.kind === 'hint') {
      // The closest country not yet guessed, other than the answer itself.
      const options = COUNTRIES.filter((c) => c.globe && c.id !== p.answer && !s.guesses.includes(c.id));
      const best = options.reduce((a, b) => (closenessKm(p, b.id) < closenessKm(p, a.id) ? b : a));
      return { ...s, guesses: [...s.guesses, best.id], moves: s.moves + 1, hintsUsed: s.hintsUsed + 1 };
    }
    if (!byId.has(move.id) || s.guesses.includes(move.id)) return s;
    return { ...s, guesses: [...s.guesses, move.id], moves: s.moves + 1 };
  },
  isSolved,
  isOver,
  short: (p) => ({ ...p, cap: SHORT_GUESSES }),
  hint: (p, s) => (isOver(p, s) ? null : { kind: 'hint' }),
  nudge: (p, s, lv) => (isSolved(p, s) ? null : countryNudge(p.answer, lv)),
  describeSolution: (p) => byId.get(p.answer)!.he,
  serializePuzzle: (p) => JSON.stringify(p),
  deserializePuzzle: (raw) => JSON.parse(raw) as GloblePuzzle,
  serializeState: (s) => JSON.stringify(s),
  deserializeState: (raw) => JSON.parse(raw) as GlobleState,
};

/** The region first, then its size: a direction on the map, never the name. */
const countryNudge = countryClue;
