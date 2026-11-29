import { compareBy, type Difficulty, type GameModule, type Rng } from '@krazy/game-sdk';
import { QUESTIONS } from './questions';

/*
 * Magnitudle: guess how big, how many or how far. One guess per question; points for landing
 * in the right order of magnitude, full marks for landing close.
 */

export { QUESTIONS };

export interface MagnitudlePuzzle {
  /** Indices into QUESTIONS. */
  readonly questions: readonly number[];
  readonly difficulty: Difficulty;
}

export interface MagnitudleState {
  readonly guesses: readonly number[];
  /** Questions where the hint (the order of magnitude) was taken. */
  readonly hinted: readonly number[];
  readonly moves: number;
  readonly hintsUsed: number;
}

export type MagnitudleMove = { readonly kind: 'guess'; readonly value: number } | { readonly kind: 'hint' };

export const ROUND = 5;
export const MAX_POINTS = 100;
/** Orders of magnitude off that still earn points: generous at first, strict at the top. */
export const TOLERANCE: Record<Difficulty, number> = { 1: 2, 2: 1.6, 3: 1.3, 4: 1, 5: 0.75 };
/** Points needed, out of 500, to count as a win. */
export const PASS = 250;
/** A hinted question earns at most this. */
export const HINT_CAP = 60;

export const question = (p: MagnitudlePuzzle, k: number) => QUESTIONS[p.questions[k]!]!;

/** Points for a guess: 100 when spot on, falling to 0 a tolerance's worth of tens away. */
export function points(p: MagnitudlePuzzle, k: number, guess: number, hinted = false): number {
  const answer = question(p, k)[1];
  if (guess <= 0) return 0;
  const err = Math.abs(Math.log10(guess / answer));
  const raw = Math.max(0, Math.round(MAX_POINTS * (1 - err / TOLERANCE[p.difficulty])));
  return hinted ? Math.min(HINT_CAP, raw) : raw;
}

/** How far off, in words: "פי 3 יותר מדי", "קרוב מאוד"... */
export function verdict(answer: number, guess: number): string {
  const ratio = guess / answer;
  if (ratio > 0.9 && ratio < 1.1) return 'בול!';
  const f = ratio >= 1 ? ratio : 1 / ratio;
  const times = f < 10 ? f.toFixed(1).replace(/\.0$/, '') : Math.round(f).toLocaleString('he-IL');
  return ratio > 1 ? `פי ${times} יותר מדי` : `פי ${times} פחות מדי`;
}

export function total(p: MagnitudlePuzzle, s: MagnitudleState): number {
  return s.guesses.reduce((sum, g, k) => sum + points(p, k, g, s.hinted.includes(k)), 0);
}

/** The order of magnitude, as the hint shows it: "בין אלף לעשרת אלפים". */
export function magnitudeHint(answer: number): string {
  const e = Math.floor(Math.log10(answer));
  return `בין ${spell(10 ** e)} ל־${spell(10 ** (e + 1))}`;
}

export function spell(n: number): string {
  const names: [number, string][] = [
    [1e12, 'טריליון'],
    [1e9, 'מיליארד'],
    [1e6, 'מיליון'],
    [1e3, 'אלף'],
  ];
  for (const [v, name] of names) if (n >= v) {
    const k = n / v;
    return k === 1 ? name : `${k.toLocaleString('he-IL')} ${name}`;
  }
  return n.toLocaleString('he-IL');
}

const isOver = (_p: MagnitudlePuzzle, s: MagnitudleState) => s.guesses.length >= ROUND;
const isSolved = (p: MagnitudlePuzzle, s: MagnitudleState) => isOver(p, s) && total(p, s) >= PASS;

export const magnitudle: GameModule<MagnitudlePuzzle, MagnitudleState, MagnitudleMove> = {
  meta: {
    id: 'magnitudle',
    name: 'מגניטודל',
    tagline: 'כמה, כמה גדול, כמה רחוק?',
    howTo: [
      'חמש שאלות של הערכה: כמה עצמות, כמה ק״מ, כמה אנשים. לכל שאלה ניחוש אחד.',
      'מקלידים מספר. אפשר להוסיף אלף, מיליון או מיליארד בלחיצה.',
      'הניקוד לפי סדר הגודל: [קולעת|קולע] בדיוק — 100. [טועה|טועה] פי עשרה — הרבה פחות.',
      'ברמות הגבוהות צריך לדייק יותר. רמז אומר בין איזה סדרי גודל התשובה, אבל מגביל את הניקוד ל־60.',
      `ניצחון: לפחות ${PASS} נקודות מתוך 500.`,
    ],
    daily: true,
    category: 'numbers',
    minutes: 3,
  },
  competition: {
    rule: 'high-score',
    progress: (_p, s) => s.guesses.length / ROUND,
    result: (p, s, timeMs) => ({ solved: isSolved(p, s), timeMs, score: total(p, s), moves: s.moves, mistakes: s.guesses.filter((g, k) => points(p, k, g) < 50).length, hintsUsed: s.hintsUsed }),
    compare: compareBy['high-score'],
  },
  generate: (rng: Rng, difficulty: Difficulty) => ({ questions: rng.shuffle(QUESTIONS.map((_, i) => i)).slice(0, ROUND), difficulty }),
  createState: () => ({ guesses: [], hinted: [], moves: 0, hintsUsed: 0 }),
  applyMove: (p, s, move) => {
    if (isOver(p, s)) return s;
    const k = s.guesses.length;
    if (move.kind === 'hint') {
      if (s.hinted.includes(k)) return s;
      return { ...s, hinted: [...s.hinted, k], moves: s.moves + 1, hintsUsed: s.hintsUsed + 1 };
    }
    if (!(move.value > 0) || !Number.isFinite(move.value)) return s;
    return { ...s, guesses: [...s.guesses, move.value], moves: s.moves + 1 };
  },
  isSolved,
  isOver,
  hint: (p, s) => (isOver(p, s) || s.hinted.includes(s.guesses.length) ? null : { kind: 'hint' }),
  describeSolution: (p) => p.questions.map((i) => `${QUESTIONS[i]![1].toLocaleString('he-IL')} ${QUESTIONS[i]![2]}`).join(' · '),
  serializePuzzle: (p) => JSON.stringify(p),
  deserializePuzzle: (raw) => JSON.parse(raw) as MagnitudlePuzzle,
  serializeState: (s) => JSON.stringify(s),
  deserializeState: (raw) => JSON.parse(raw) as MagnitudleState,
};
