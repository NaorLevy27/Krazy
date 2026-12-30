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
  /** Played without lives: see GameModule.endless. */
  readonly endless?: boolean;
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

/** How hard the neighbours are to name: the average of their fame. */
const neighbourFame = (ids: readonly string[]) => ids.reduce((n, id) => n + fameOf(id), 0) / ids.length;

export const neighborsOf = (p: BordlePuzzle): readonly string[] => byId.get(p.answer)!.neighbors;

/** Each level's countries, easiest first: few neighbours that everyone knows, up to many obscure ones. */
let ranked: ReturnType<typeof rank> | null = null;
function rank() {
  // The country is shown by name, so what counts is how hard its neighbours are to name, and how many.
  const ease = (c: (typeof ANSWERS)[number]) => neighbourFame(c.neighbors) + 0.35 * (c.neighbors.length - 1) + 0.7 * fameOf(c.id);
  return ANSWERS.filter((c) => c.globe && c.neighbors.length > 0)
    .map((c) => ({ c, n: ease(c) }))
    .sort((a, b) => a.n - b.n)
    .map((x) => x.c);
}
export function pool(d: Difficulty) {
  ranked ??= rank();
  // A single neighbour is a warm-up; from the third level on there are at least three to find.
  const least = d <= 1 ? 1 : d === 2 ? 2 : 3;
  const list = ranked.filter((c) => c.neighbors.length >= least);
  const size = Math.min(32, list.length);
  const from = Math.round(((list.length - size) * (d - 1)) / 4);
  return list.slice(from, from + size);
}

/** The most a short cut asks for. */
export const SHORT_NEIGHBORS = 4;
const isSolved = (p: BordlePuzzle, s: BordleState) => neighborsOf(p).every((id) => s.found.includes(id));
const isOver = (p: BordlePuzzle, s: BordleState) => isSolved(p, s) || (!p.endless && s.wrong.length >= LIVES[p.difficulty]);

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
  endless: (p) => ({ ...p, endless: true }),
  short: (p) => (neighborsOf(p).length <= SHORT_NEIGHBORS ? p : null),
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
