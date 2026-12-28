import { compareBy, dealMany, type Difficulty, type GameModule, type Rng } from '@krazy/game-sdk';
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
    rate: (r) => {
      const score = r.score ?? 0;
      return { rating: score >= 400 ? 3 : score >= 325 ? 2 : 1, why: `3 כוכבים: 400 נקודות · 2: 325 · 1: ${PASS}` };
    },
  },
  generate: (rng: Rng, difficulty: Difficulty) => ({ questions: dealMany('magnitudle', shelf(difficulty), ROUND, difficulty, rng), difficulty }),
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
  nudge: (p, s, lv) => magnitudleNudge(p, s, lv),
  hint: (p, s) => (isOver(p, s) || s.hinted.includes(s.guesses.length) ? null : { kind: 'hint' }),
  describeSolution: (p) => p.questions.map((i) => `${QUESTIONS[i]![1].toLocaleString('he-IL')} ${QUESTIONS[i]![2]}`).join(' · '),
  serializePuzzle: (p) => JSON.stringify(p),
  deserializePuzzle: (raw) => JSON.parse(raw) as MagnitudlePuzzle,
  serializeState: (s) => JSON.stringify(s),
  deserializeState: (raw) => JSON.parse(raw) as MagnitudleState,
};

/**
 * Which level each question belongs to, set by hand: 1 is something you know or can count, 2 you
 * can picture, 3 takes general knowledge, 4 is for people who like numbers, and all the others,
 * the cosmic and the never thought of, are 5. The numbers are places in QUESTIONS.
 */
const LEVELS: Readonly<Record<1 | 2 | 3 | 4, string>> = {
  1: '4 17 21 24 27 30 37 38 52 58 63 64 66 68 83 84 86 88 92 95 97 98 100 105 151 152 163 164 170 171 172 173 183 186 191 200 205 209 215 216 218 219 221 222',
  2: '0 2 3 11 16 18 22 25 31 32 33 35 45 46 54 62 69 70 72 74 75 79 85 89 90 91 93 96 99 101 103 104 107 126 127 144 153 157 158 160 166 167 168 184 185 187 189 204 206 207 208 210 211 212 217 220 223 229 233',
  3: '1 5 7 8 14 15 19 23 29 34 36 41 42 47 49 50 53 55 57 67 71 73 76 77 78 80 94 106 108 109 110 111 118 119 120 121 122 123 124 129 131 132 133 136 140 147 148 150 155 159 165 169 177 180 181 182 190 192 193 213 227 230 231 232 234',
  4: '12 20 28 39 43 51 56 59 60 61 65 82 87 112 116 117 125 130 134 135 142 145 146 149 154 156 175 176 178 179 188 199 202 203 224',
};
const shelves = Object.values(LEVELS).map((s) => s.split(' ').map(Number));
const placed = new Set(shelves.flat());
shelves.push(QUESTIONS.map((_, i) => i).filter((i) => !placed.has(i)));
const shelf = (difficulty: Difficulty): readonly number[] => shelves[difficulty - 1]!;

/** How many digits, then which way to lean from a round number. */
export function magnitudleNudge(p: MagnitudlePuzzle, s: MagnitudleState, level = 0): string | null {
  if (isOver(p, s)) return null;
  const [, answer, unit] = question(p, s.guesses.length);
  const digits = Math.floor(Math.log10(answer)) + 1;
  const mid = 10 ** (digits - 1) * 3;
  if (level === 0) return answer < 100 ? 'המספר קטן ממה שנדמה: פחות ממאה.' : answer < 10_000 ? 'מדובר במאות או באלפים, לא יותר.' : answer < 10_000_000 ? 'גדול, אבל עוד לא עשרות מיליונים.' : 'מספר ענק: עשרות מיליונים ומעלה.';
  if (level === 1) return `בתשובה יש ${digits === 1 ? 'ספרה אחת' : `${digits} ספרות`}.`;
  return `${answer >= mid ? 'יותר' : 'פחות'} מ־${mid.toLocaleString('he-IL')} ${unit}.`;
}
