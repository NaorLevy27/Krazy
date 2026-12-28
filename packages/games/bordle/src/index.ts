import { compareBy, dealOne, type Difficulty, type GameModule, type Rng } from '@krazy/game-sdk';
import { ANSWERS, byId, fameOf } from '@krazy/geo';
import { bordleHint, hintFocus } from './hints';

/*
 * Bordle: the country is shown; name every country that shares a land border with it.
 * Wrong names cost a life.
 */

export interface BordlePuzzle {
  readonly answer: string;
  readonly difficulty: Difficulty;
}

export interface BordleState {
  readonly found: readonly string[];
  readonly wrong: readonly string[];
  /** Neighbours given away by hints, a subset of found. */
  readonly given: readonly string[];
  readonly moves: number;
  readonly hintsUsed: number;
}

export type BordleMove = { readonly kind: 'guess'; readonly id: string } | { readonly kind: 'hint' };

export const LIVES: Record<Difficulty, number> = { 1: 5, 2: 4, 3: 4, 4: 3, 5: 3 };

/** Neighbour counts by level: a handful at first, the crowded crossroads of the world at the top. */
const RANGE: Record<Difficulty, { readonly near: readonly [number, number]; readonly fame: number }> = {
  1: { near: [2, 5], fame: 1 },
  2: { near: [3, 7], fame: 2 },
  3: { near: [3, 8], fame: 3 },
  4: { near: [4, 16], fame: 4 },
  5: { near: [5, 16], fame: 5 },
};

/** How hard the neighbours are to name: the average of their fame. */
const neighbourFame = (ids: readonly string[]) => ids.reduce((n, id) => n + fameOf(id), 0) / ids.length;

export const neighborsOf = (p: BordlePuzzle): readonly string[] => byId.get(p.answer)!.neighbors;

export function pool(d: Difficulty) {
  const { near, fame } = RANGE[d];
  return ANSWERS.filter((c) => {
    if (!c.globe || c.neighbors.length < near[0] || c.neighbors.length > near[1] || fameOf(c.id) > fame) return false;
    const f = neighbourFame(c.neighbors);
    // Easy levels ask for neighbours people know; the hard ones for those they don't.
    return d <= 2 ? f <= d + 1 : d === 3 ? f >= 1.8 && f <= 3.6 : f >= 2.4;
  });
}

const isSolved = (p: BordlePuzzle, s: BordleState) => neighborsOf(p).every((id) => s.found.includes(id));
const isOver = (p: BordlePuzzle, s: BordleState) => isSolved(p, s) || s.wrong.length >= LIVES[p.difficulty];

export const bordle: GameModule<BordlePuzzle, BordleState, BordleMove> = {
  meta: {
    id: 'bordle',
    name: 'בורדל',
    tagline: 'כל השכנות של המדינה',
    howTo: [
      'מוצגת מדינה אחת. צריך לכתוב את כל המדינות שיש להן גבול יבשתי איתה.',
      'כל שכנה שמצאת נצבעת על המפה. המונה מראה כמה עוד חסרות.',
      'שם של מדינה שאינה שכנה עולה בלב אחד. כשהלבבות נגמרים, המשחק נגמר.',
      'גבולות ימיים לא נחשבים.',
    ],
    daily: true,
    category: 'geography',
    minutes: 3,
    parMs: { 1: 60_000, 2: 80_000, 3: 110_000, 4: 150_000, 5: 200_000 },
  },
  competition: {
    rule: 'first-to-solve',
    progress: (p, s) => s.found.length / neighborsOf(p).length,
    result: (p, s, timeMs) => ({ solved: isSolved(p, s), timeMs, moves: s.moves, mistakes: s.wrong.length, hintsUsed: s.hintsUsed }),
    compare: compareBy['first-to-solve'],
  },
  generate: (rng: Rng, difficulty: Difficulty) => ({ answer: dealOne('bordle', pool(difficulty), difficulty, rng).id, difficulty }),
  createState: () => ({ found: [], wrong: [], given: [], moves: 0, hintsUsed: 0 }),
  applyMove: (p, s, move) => {
    if (isOver(p, s)) return s;
    const near = neighborsOf(p);
    if (move.kind === 'hint') {
      // The reveal gives the same neighbour the hints were about.
      const id = hintFocus(near, s.found);
      if (!id) return s;
      return { ...s, found: [...s.found, id], given: [...s.given, id], moves: s.moves + 1, hintsUsed: s.hintsUsed + 1 };
    }
    const { id } = move;
    if (!byId.has(id) || id === p.answer || s.found.includes(id) || s.wrong.includes(id)) return s;
    return near.includes(id) ? { ...s, found: [...s.found, id], moves: s.moves + 1 } : { ...s, wrong: [...s.wrong, id], moves: s.moves + 1 };
  },
  isSolved,
  isOver,
  hint: (p, s) => (isOver(p, s) ? null : { kind: 'hint' }),
  nudge: (p, s, lv) => bordleNudge(p, s, lv),
  describeSolution: (p) => `${byId.get(p.answer)!.he} גובלת ב: ${neighborsOf(p).map((id) => byId.get(id)!.he).join(', ')}`,
  serializePuzzle: (p) => JSON.stringify(p),
  deserializePuzzle: (raw) => JSON.parse(raw) as BordlePuzzle,
  serializeState: (s) => JSON.stringify(s),
  deserializeState: (raw) => JSON.parse(raw) as BordleState,
};

/** A clue for one missing neighbour, more concrete at each level (see hints.ts). */
export function bordleNudge(p: BordlePuzzle, s: BordleState, level = 0): string | null {
  return bordleHint({ answer: p.answer, found: s.found, wrong: s.wrong }, level)?.text ?? null;
}

export { bordleHint, hintFocus, type BordleHint, type ClueKind } from './hints';
