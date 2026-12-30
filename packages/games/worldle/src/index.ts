import { compareBy, dealOne, type Difficulty, type GameModule, type Rng } from '@krazy/game-sdk';
import { ANSWERS, bearing, fameOf, byId, distanceKm, proximity, countryClue, type Country } from '@krazy/geo';

/*
 * Worldle: name the country from its silhouette. Each wrong guess says how far away it is and
 * in which direction the answer lies.
 */

export interface WorldlePuzzle {
  readonly answer: string;
  readonly difficulty: Difficulty;
  /** Guesses allowed, in the short cut of a match. */
  readonly cap?: number;
}

export interface WorldleState {
  readonly guesses: readonly string[];
  /** How many letters of the name the hints have shown. */
  readonly revealed: number;
  readonly moves: number;
  readonly hintsUsed: number;
}

export type WorldleMove = { readonly kind: 'guess'; readonly id: string } | { readonly kind: 'hint' };

export const MAX_GUESSES = 6;
/** Guesses in the short cut. */
export const SHORT_GUESSES = 4;
export const guessesOf = (p: WorldlePuzzle) => p.cap ?? MAX_GUESSES;

/** From countries everyone can picture to ones only map lovers place. */
const FAME: Record<Difficulty, readonly number[]> = { 1: [1], 2: [1, 2], 3: [2, 3], 4: [3, 4], 5: [4, 5] };

export interface Feedback {
  readonly country: Country;
  readonly km: number;
  readonly bearing: number;
  readonly proximity: number;
}

export function feedback(p: WorldlePuzzle, id: string): Feedback {
  const country = byId.get(id)!, answer = byId.get(p.answer)!;
  const km = distanceKm(country, answer);
  return { country, km: id === p.answer ? 0 : km, bearing: bearing(country, answer), proximity: id === p.answer ? 100 : proximity(km) };
}

const isSolved = (p: WorldlePuzzle, s: WorldleState) => s.guesses.includes(p.answer);
const isOver = (p: WorldlePuzzle, s: WorldleState) => isSolved(p, s) || s.guesses.length >= guessesOf(p);

export const worldle: GameModule<WorldlePuzzle, WorldleState, WorldleMove> = {
  meta: {
    id: 'worldle',
    name: 'וורלדל',
    tagline: 'איזו מדינה מסתתרת בצללית?',
    howTo: [
      'מנחשים את המדינה לפי הצורה שלה. יש שש הזדמנויות.',
      'אחרי כל ניחוש רואים כמה קילומטרים הוא רחוק, ולאיזה כיוון צריך ללכת.',
      'האחוז אומר כמה קרוב: 100% זה בדיוק.',
      'רמז חושף עוד אות משם המדינה.',
    ],
    daily: true,
    category: 'geography',
    minutes: 2,
  },
  competition: {
    rule: 'fewest-attempts',
    progress: (p, s) => (isSolved(p, s) ? 1 : Math.max(0, ...s.guesses.map((g) => feedback(p, g).proximity)) / 100),
    result: (p, s, timeMs) => ({ solved: isSolved(p, s), timeMs, attempts: s.guesses.length, moves: s.guesses.length, mistakes: s.guesses.filter((g) => g !== p.answer).length, hintsUsed: s.hintsUsed }),
    compare: compareBy['fewest-attempts'],
  },
  generate: (rng: Rng, difficulty: Difficulty) => {
    const pool = ANSWERS.filter((c) => FAME[difficulty].includes(fameOf(c.id)));
    return { answer: dealOne('worldle', pool, difficulty, rng).id, difficulty };
  },
  createState: () => ({ guesses: [], revealed: 0, moves: 0, hintsUsed: 0 }),
  applyMove: (p, s, move) => {
    if (isOver(p, s)) return s;
    if (move.kind === 'hint') {
      const name = [...byId.get(p.answer)!.he.replace(/\s/g, '')];
      if (s.revealed >= name.length - 1) return s;
      return { ...s, revealed: s.revealed + 1, moves: s.moves + 1, hintsUsed: s.hintsUsed + 1 };
    }
    if (!byId.has(move.id) || s.guesses.includes(move.id)) return s;
    return { ...s, guesses: [...s.guesses, move.id], moves: s.moves + 1 };
  },
  isSolved,
  isOver,
  short: (p) => ({ ...p, cap: SHORT_GUESSES }),
  hint: (p, s) => (isOver(p, s) ? null : { kind: 'hint' }),
  nudge: (p, s, lv) => (isOver(p, s) ? null : countryNudge(p.answer, lv)),
  describeSolution: (p) => byId.get(p.answer)!.he,
  serializePuzzle: (p) => JSON.stringify(p),
  deserializePuzzle: (raw) => JSON.parse(raw) as WorldlePuzzle,
  serializeState: (s) => JSON.stringify(s),
  deserializeState: (raw) => JSON.parse(raw) as WorldleState,
};

/** The region first, then its size: a direction on the map, never the name. */
const countryNudge = countryClue;
