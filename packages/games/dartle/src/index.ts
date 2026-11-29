import { compareBy, type Difficulty, type GameModule, type Rng } from '@krazy/game-sdk';
import { CATEGORIES, type Category } from './categories';

/*
 * Dartle: a category and a target. Throw up to three answers; each one's number is revealed
 * and taken off the target. Hit zero exactly to win; a throw past zero bounces off.
 */

export { CATEGORIES };
export type { Category };

export interface DartlePuzzle {
  readonly category: string;
  readonly target: number;
  readonly difficulty: Difficulty;
}

export interface DartleState {
  /** Names thrown, in order. */
  readonly darts: readonly string[];
  /** A name the hint points to, part of a winning throw. */
  readonly hint: string | null;
  readonly moves: number;
  readonly hintsUsed: number;
}

export type DartleMove = { readonly kind: 'throw'; readonly name: string } | { readonly kind: 'hint' };

export const DARTS = 3;

export const categoryOf = (p: DartlePuzzle) => CATEGORIES.find((c) => c.id === p.category)!;
export const valueOf = (p: DartlePuzzle, name: string) => categoryOf(p).items.find(([n]) => n === name)?.[1];

/** Remaining after each dart; a dart that would pass zero bounces (counts nothing). */
export function remaining(p: DartlePuzzle, s: DartleState): { left: number; bounced: boolean[] } {
  let left = p.target;
  const bounced: boolean[] = [];
  for (const name of s.darts) {
    const v = valueOf(p, name) ?? 0;
    if (v > left) bounced.push(true);
    else (left -= v), bounced.push(false);
  }
  return { left, bounced };
}

/** Every way to hit the target with one to three distinct answers. */
export function solutions(c: Category, target: number, darts = DARTS): string[][] {
  const out: string[][] = [];
  const items = c.items;
  const walk = (from: number, left: number, picked: string[]) => {
    if (left === 0 && picked.length) out.push(picked.slice());
    if (picked.length === darts || left <= 0) return;
    for (let i = from; i < items.length; i++) {
      const [name, v] = items[i]!;
      if (v > left) continue;
      picked.push(name);
      walk(i + 1, left - v, picked);
      picked.pop();
    }
  };
  walk(0, target, []);
  return out;
}

const isSolved = (p: DartlePuzzle, s: DartleState) => remaining(p, s).left === 0;
const isOver = (p: DartlePuzzle, s: DartleState) => isSolved(p, s) || s.darts.length >= DARTS;

/** Level 1–2 aim at the classic 100 where the category reaches it; higher levels draw a target. */
function targetFor(rng: Rng, c: Category, d: Difficulty): number {
  if (d <= 2 && solutions(c, 100).length) return 100;
  // A target hit by three answers, with few enough ways that it takes knowing the values.
  for (let i = 0; i < 200; i++) {
    const three = rng.shuffle(c.items.slice()).slice(0, 3);
    const t = three.reduce((sum, [, v]) => sum + v, 0);
    const ways = solutions(c, t).length;
    if (ways >= 1 && ways <= (d >= 5 ? 6 : 14)) return t;
  }
  return c.items.slice(0, 3).reduce((sum, [, v]) => sum + v, 0);
}

export const dartle: GameModule<DartlePuzzle, DartleState, DartleMove> = {
  meta: {
    id: 'dartle',
    name: 'דארטל',
    tagline: 'שלושה חצים, מספר מטרה אחד',
    howTo: [
      'מקבלים קטגוריה ומספר מטרה. לכל תשובה בקטגוריה יש מספר: יסוד לפי המספר האטומי, נשיא לפי מספרו, אות לפי הגימטריה.',
      'בוחרים עד שלוש תשובות. המספר של כל אחת נחשף ומורד מהמטרה.',
      'צריך להגיע בדיוק לאפס. חץ שעובר את האפס ניתז, והוא לא נחשב.',
      'ברמות הגבוהות המטרה משתנה ויש פחות דרכים להגיע אליה. רמז מסמן תשובה אחת שמובילה לניצחון.',
    ],
    daily: true,
    category: 'numbers',
    minutes: 2,
  },
  competition: {
    rule: 'fewest-attempts',
    progress: (p, s) => 1 - remaining(p, s).left / p.target,
    result: (p, s, timeMs) => ({ solved: isSolved(p, s), timeMs, attempts: s.darts.length, moves: s.moves, mistakes: remaining(p, s).bounced.filter(Boolean).length, hintsUsed: s.hintsUsed }),
    compare: compareBy['fewest-attempts'],
    // Every win takes three darts or fewer, so stars go by how clean the throw was.
    rate: (r) => {
      const bounces = r.mistakes ?? 0;
      return {
        rating: bounces === 0 ? 3 : bounces === 1 ? 2 : 1,
        why: '3 כוכבים: אף חץ לא ניתז · 2: חץ אחד ניתז · 1: שניים',
      };
    },
  },
  generate: (rng: Rng, difficulty: Difficulty) => {
    const pool = CATEGORIES.filter((c) => c.from <= difficulty);
    const c = rng.pick(pool);
    return { category: c.id, target: targetFor(rng, c, difficulty), difficulty };
  },
  createState: () => ({ darts: [], hint: null, moves: 0, hintsUsed: 0 }),
  applyMove: (p, s, move) => {
    if (isOver(p, s)) return s;
    if (move.kind === 'hint') {
      if (s.hint) return s;
      const left = remaining(p, s).left;
      const ways = solutions(categoryOf(p), left, DARTS - s.darts.length).filter((w) => w.every((n) => !s.darts.includes(n)));
      const name = ways[0]?.[0];
      return name ? { ...s, hint: name, moves: s.moves + 1, hintsUsed: s.hintsUsed + 1 } : s;
    }
    if (valueOf(p, move.name) === undefined || s.darts.includes(move.name)) return s;
    return { ...s, darts: [...s.darts, move.name], hint: s.hint === move.name ? null : s.hint, moves: s.moves + 1 };
  },
  isSolved,
  isOver,
  hint: (p, s) => (isOver(p, s) || s.hint ? null : { kind: 'hint' }),
  nudge: (p, s) => dartleNudge(p, s),
  describeSolution: (p) => {
    const w = solutions(categoryOf(p), p.target)[0] ?? [];
    return w.map((n) => `${n} (${valueOf(p, n)})`).join(' + ');
  },
  serializePuzzle: (p) => JSON.stringify(p),
  deserializePuzzle: (raw) => JSON.parse(raw) as DartlePuzzle,
  serializeState: (s) => JSON.stringify(s),
  deserializeState: (raw) => JSON.parse(raw) as DartleState,
};

/** How many darts it can still be done in, and whether to aim high or low; never a name. */
export function dartleNudge(p: DartlePuzzle, s: DartleState): string | null {
  if (isOver(p, s)) return null;
  const left = remaining(p, s).left;
  const darts = DARTS - s.darts.length;
  for (let n = 1; n <= darts; n++) {
    const ways = solutions(categoryOf(p), left, n).filter((w) => w.every((x) => !s.darts.includes(x)));
    if (ways.length) return n === 1 ? `נשאר ${left}: אפשר לסגור את זה בחץ אחד!` : `נשאר ${left}: אפשר לסגור בעוד ${n} חצים. [כווני|כוון] קודם לגבוה, ואחר כך לדיוק.`;
  }
  return `נשאר ${left}, וזה כבר קשה לסגור. [נסי|נסה] להתקרב כמה שאפשר.`;
}
