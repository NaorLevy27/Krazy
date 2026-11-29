import { compareBy, type Difficulty, type GameModule, type Rng } from '@krazy/game-sdk';
import { ANSWERS, bearing, byId, distanceKm, proximity, regionOf, sizeWord, type Country } from '@krazy/geo';

/*
 * Worldle: name the country from its silhouette. Each wrong guess says how far away it is and
 * in which direction the answer lies.
 */

export interface WorldlePuzzle {
  readonly answer: string;
  readonly difficulty: Difficulty;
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

/** Smaller countries open up as levels rise. */
const MIN_AREA: Record<Difficulty, number> = { 1: 300_000, 2: 100_000, 3: 30_000, 4: 8_000, 5: 0 };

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
const isOver = (p: WorldlePuzzle, s: WorldleState) => isSolved(p, s) || s.guesses.length >= MAX_GUESSES;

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
    parMs: { 1: 40_000, 2: 60_000, 3: 80_000, 4: 100_000, 5: 120_000 },
  },
  competition: {
    rule: 'fewest-attempts',
    progress: (p, s) => (isSolved(p, s) ? 1 : Math.max(0, ...s.guesses.map((g) => feedback(p, g).proximity)) / 100),
    result: (p, s, timeMs) => ({ solved: isSolved(p, s), timeMs, attempts: s.guesses.length, moves: s.guesses.length, mistakes: s.guesses.filter((g) => g !== p.answer).length, hintsUsed: s.hintsUsed }),
    compare: compareBy['fewest-attempts'],
  },
  generate: (rng: Rng, difficulty: Difficulty) => {
    const pool = ANSWERS.filter((c) => c.area >= MIN_AREA[difficulty]);
    return { answer: rng.pick(pool).id, difficulty };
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
  hint: (p, s) => (isOver(p, s) ? null : { kind: 'hint' }),
  nudge: (p, s) => (isOver(p, s) ? null : countryNudge(p.answer, s.guesses.length)),
  describeSolution: (p) => byId.get(p.answer)!.he,
  serializePuzzle: (p) => JSON.stringify(p),
  deserializePuzzle: (raw) => JSON.parse(raw) as WorldlePuzzle,
  serializeState: (s) => JSON.stringify(s),
  deserializeState: (raw) => JSON.parse(raw) as WorldleState,
};

/** The region first, then its size: a direction on the map, never the name. */
const countryNudge = (answer: string, guesses: number) => {
  const c = byId.get(answer)!;
  return guesses < 2 ? `המדינה נמצאת ב${regionOf(c)}.` : `המדינה נמצאת ב${regionOf(c)}, והיא ${sizeWord(c.area)}.`;
};
