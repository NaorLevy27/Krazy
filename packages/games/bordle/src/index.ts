import { compareBy, type Difficulty, type GameModule, type Rng } from '@krazy/game-sdk';
import { ANSWERS, byId, regionOf, sizeWord } from '@krazy/geo';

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
const RANGE: Record<Difficulty, readonly [number, number, number]> = {
  1: [3, 6, 120_000],
  2: [3, 7, 40_000],
  3: [4, 8, 20_000],
  4: [5, 16, 0],
  5: [6, 16, 0],
};

export const neighborsOf = (p: BordlePuzzle): readonly string[] => byId.get(p.answer)!.neighbors;

export function pool(d: Difficulty) {
  const [lo, hi, area] = RANGE[d];
  return ANSWERS.filter((c) => c.globe && c.area >= area && c.neighbors.length >= lo && c.neighbors.length <= hi);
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
      'גבולות ימיים לא נחשבים. רמז חושף שכנה אחת.',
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
  generate: (rng: Rng, difficulty: Difficulty) => ({ answer: rng.pick(pool(difficulty)).id, difficulty }),
  createState: () => ({ found: [], wrong: [], given: [], moves: 0, hintsUsed: 0 }),
  applyMove: (p, s, move) => {
    if (isOver(p, s)) return s;
    const near = neighborsOf(p);
    if (move.kind === 'hint') {
      const missing = near.filter((id) => !s.found.includes(id));
      const id = missing[0];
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

/** A neighbour still missing: its region, then its size, then the letter it starts with. */
export function bordleNudge(p: BordlePuzzle, s: BordleState, level = 0): string | null {
  const missing = neighborsOf(p).filter((id) => !s.found.includes(id));
  if (!missing.length) return null;
  const c = byId.get(missing[0]!)!;
  if (level === 0) return `עוד ${missing.length} שכנות. אחת מהן נמצאת ב${regionOf(c)}.`;
  if (level === 1) return `אחת השכנות שחסרות נמצאת ב${regionOf(c)}, והיא ${sizeWord(c.area)}.`;
  return `אחת השכנות שחסרות מתחילה באות ${[...c.he][0]}.`;
}
