import { compareBy, dealOne, type Difficulty, type GameModule, type Rng } from '@krazy/game-sdk';
import { ANSWERS, byId, COUNTRIES, fameOf, regionOf } from '@krazy/geo';

/*
 * דרכון: get from one country to another over land. She names the countries in between, in
 * any order; the round is won once the countries she named link the two by land borders.
 * Each guess is coloured by how useful it is: on a shortest route, one step off it, or away.
 */

export interface TravlePuzzle {
  readonly start: string;
  readonly target: string;
  readonly difficulty: Difficulty;
}

export interface TravleState {
  /** Countries she named, in order. */
  readonly guesses: readonly string[];
  /** Countries handed over by a hint (also in the route, not counted as guesses). */
  readonly given: readonly string[];
  readonly moves: number;
  readonly hintsUsed: number;
}

export type TravleMove = { readonly kind: 'guess'; readonly id: string } | { readonly kind: 'hint' };

/** How a guess fits: on a shortest route, one country off it, or no help. */
export type Fit = 'path' | 'near' | 'far';

/* ---------------- the border graph ---------------- */

/** Countries drawn on the map, linked by their land borders. */
const GRAPH: ReadonlyMap<string, readonly string[]> = new Map(
  COUNTRIES.filter((c) => c.globe).map((c) => [c.id, c.neighbors.filter((n) => byId.get(n)?.globe)]),
);

/** Border crossings from a country to every country reachable from it. */
export function distancesFrom(id: string): Map<string, number> {
  const dist = new Map<string, number>([[id, 0]]);
  const queue = [id];
  for (let i = 0; i < queue.length; i++) {
    const at = queue[i]!;
    for (const n of GRAPH.get(at) ?? []) {
      if (dist.has(n)) continue;
      dist.set(n, dist.get(at)! + 1);
      queue.push(n);
    }
  }
  return dist;
}

const cache = new Map<string, Map<string, number>>();
const dist = (id: string) => {
  let d = cache.get(id);
  if (!d) cache.set(id, (d = distancesFrom(id)));
  return d;
};

/** How many countries lie between the two on the shortest route. */
export const between = (p: TravlePuzzle) => dist(p.start).get(p.target)! - 1;

export function fitOf(p: TravlePuzzle, id: string): Fit {
  const a = dist(p.start).get(id);
  const b = dist(p.target).get(id);
  if (a === undefined || b === undefined) return 'far';
  const extra = a + b - (between(p) + 1);
  return extra === 0 ? 'path' : extra === 1 ? 'near' : 'far';
}

/** Whether the countries named so far link start and target by land. */
export function linked(p: TravlePuzzle, s: TravleState): boolean {
  const have = new Set([p.target, ...s.guesses, ...s.given]);
  const seen = new Set([p.start]);
  const queue = [p.start];
  for (let i = 0; i < queue.length; i++) {
    for (const n of GRAPH.get(queue[i]!) ?? []) {
      if (n === p.target) return true;
      if (!have.has(n) || seen.has(n)) continue;
      seen.add(n);
      queue.push(n);
    }
  }
  return false;
}

/**
 * The route that uses the most of what she already has: fewest countries she hasn't named,
 * then fewest crossings. What a hint follows and what the end of the round shows.
 */
export function bestRoute(p: TravlePuzzle, s: TravleState): string[] {
  const have = new Set([...s.guesses, ...s.given]);
  // 0-1 BFS: stepping into a named country is free, into a new one costs one.
  const cost = new Map<string, number>([[p.start, 0]]);
  const prev = new Map<string, string>();
  const deque: string[] = [p.start];
  while (deque.length) {
    const at = deque.shift()!;
    for (const n of GRAPH.get(at) ?? []) {
      const step = n === p.target || have.has(n) ? 0 : 1;
      const c = cost.get(at)! + step;
      if (c < (cost.get(n) ?? Infinity)) {
        cost.set(n, c);
        prev.set(n, at);
        if (step === 0) deque.unshift(n);
        else deque.push(n);
      }
    }
  }
  const route: string[] = [];
  for (let at = prev.get(p.target); at && at !== p.start; at = prev.get(at)) route.unshift(at);
  return route;
}

/* ---------------- dealing a puzzle ---------------- */

/** Countries in between, by level. */
const SPAN: Record<Difficulty, [number, number]> = { 1: [1, 2], 2: [2, 3], 3: [3, 4], 4: [4, 5], 5: [5, 7] };
/** How well known both ends are, at most. */
const FAME: Record<Difficulty, number> = { 1: 1, 2: 2, 3: 3, 4: 4, 5: 5 };
/** Guesses allowed on top of the shortest route. */
export const SPARE: Record<Difficulty, number> = { 1: 4, 2: 4, 3: 5, 4: 5, 5: 6 };

const ENDPOINTS = (d: Difficulty) => ANSWERS.filter((c) => c.globe && fameOf(c.id) <= FAME[d] && (GRAPH.get(c.id)?.length ?? 0) > 0);

export function pairs(d: Difficulty): [string, string][] {
  const [lo, hi] = SPAN[d];
  const ends = ENDPOINTS(d);
  const out: [string, string][] = [];
  for (const a of ends)
    for (const b of ends) {
      if (a.id >= b.id) continue;
      const k = dist(a.id).get(b.id);
      if (k !== undefined && k - 1 >= lo && k - 1 <= hi) out.push([a.id, b.id]);
    }
  return out;
}

const pairCache = new Map<Difficulty, [string, string][]>();

export const maxGuesses = (p: TravlePuzzle) => between(p) + SPARE[p.difficulty];

const isSolved = (p: TravlePuzzle, s: TravleState) => linked(p, s);
const isOver = (p: TravlePuzzle, s: TravleState) => isSolved(p, s) || s.guesses.length >= maxGuesses(p);

export const travle: GameModule<TravlePuzzle, TravleState, TravleMove> = {
  meta: {
    id: 'travle',
    name: 'דרכון',
    tagline: 'מדינה אחרי מדינה, עד היעד',
    howTo: [
      'שתי מדינות על המפה: נקודת יציאה ויעד. צריך לעבור ביניהן ביבשה.',
      'כותבים מדינות שבדרך, באיזה סדר שרוצים. כשהמדינות שכתבת מחברות בין השתיים, הגעת.',
      'ירוק: על הדרך הקצרה ביותר. כתום: קרוב, צעד אחד ממנה. אדום: לא בכיוון.',
      'כמה מדינות לפחות יש באמצע כתוב למעלה. הרמז אומר באיזה אזור מחפשים.',
    ],
    daily: true,
    category: 'geography',
    minutes: 3,
  },
  competition: {
    rule: 'fewest-attempts',
    progress: (p, s) => {
      const need = between(p);
      return isSolved(p, s) ? 1 : Math.min(0.95, s.guesses.filter((g) => fitOf(p, g) === 'path').length / Math.max(1, need));
    },
    result: (p, s, timeMs) => ({
      solved: isSolved(p, s),
      timeMs,
      attempts: s.guesses.length,
      moves: s.moves,
      // Guesses beyond what the shortest route needs.
      mistakes: Math.max(0, s.guesses.length - between(p)),
      hintsUsed: s.hintsUsed,
    }),
    compare: compareBy['fewest-attempts'],
    rate: (r) => {
      // Compared with the shortest route this puzzle allows; a hint counts like a guess.
      const over = r.mistakes + r.hintsUsed;
      return { rating: over <= 0 ? 3 : over <= 2 ? 2 : 1, why: '3 כוכבים: בדרך הקצרה ביותר · 2: עד שתי מדינות מיותרות · רמז נספר כניחוש' };
    },
  },
  generate: (rng: Rng, difficulty: Difficulty) => {
    let list = pairCache.get(difficulty);
    if (!list) pairCache.set(difficulty, (list = pairs(difficulty)));
    const [a, b] = dealOne('travle', list, difficulty, rng);
    return rng.next() < 0.5 ? { start: a, target: b, difficulty } : { start: b, target: a, difficulty };
  },
  createState: () => ({ guesses: [], given: [], moves: 0, hintsUsed: 0 }),
  nudge: (p, s, lv) => travleNudge(p, s, lv),
  applyMove: (p, s, move) => {
    if (isOver(p, s)) return s;
    if (move.kind === 'hint') {
      const next = bestRoute(p, s).find((id) => !s.guesses.includes(id) && !s.given.includes(id));
      if (!next) return s;
      return { ...s, given: [...s.given, next], moves: s.moves + 1, hintsUsed: s.hintsUsed + 1 };
    }
    const { id } = move;
    if (!byId.has(id) || id === p.start || id === p.target || s.guesses.includes(id) || s.given.includes(id)) return s;
    return { ...s, guesses: [...s.guesses, id], moves: s.moves + 1 };
  },
  isSolved,
  isOver,
  hint: (p, s) => (isOver(p, s) ? null : { kind: 'hint' }),
  describeSolution: (p) => {
    const route = bestRoute(p, { guesses: [], given: [], moves: 0, hintsUsed: 0 });
    return [p.start, ...route, p.target].map((id) => byId.get(id)!.he).join(' ← ');
  },
  serializePuzzle: (p) => JSON.stringify(p),
  deserializePuzzle: (raw) => JSON.parse(raw) as TravlePuzzle,
  serializeState: (s) => JSON.stringify(s),
  deserializeState: (raw) => JSON.parse(raw) as TravleState,
};

/** The next country on the way: its region and size, then who it borders, then its first letter. */
export function travleNudge(p: TravlePuzzle, s: TravleState, level = 0): string | null {
  if (isOver(p, s)) return null;
  const next = bestRoute(p, s).find((id) => !s.guesses.includes(id) && !s.given.includes(id));
  if (!next) return null;
  const c = byId.get(next)!;
  const have = [p.start, ...s.guesses, ...s.given, p.target];
  const beside = c.neighbors.filter((n) => have.includes(n)).map((n) => byId.get(n)!.he);
  if (level === 0) return `אחת המדינות שחסרות בדרך נמצאת באזור: ${regionOf(c)}.`;
  if (level === 1) return beside.length ? `יש מדינה שגובלת ב${beside.join(' וגם ב')} ומקדמת אל היעד.` : `המדינה החסרה גובלת עם ${c.neighbors.length} מדינות, באזור ${regionOf(c)}.`;
  return `השם שלה מתחיל באות ${[...c.he][0]}, ויש בו ${c.he.replace(/\s/g, '').length} אותיות.`;
}
