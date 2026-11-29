import { compareBy, type Difficulty, type GameModule, type Rng } from '@krazy/game-sdk';
import { QUESTIONS, type Question, type Tier } from './bank';

/*
 * Trivia (טריוויה): ten questions, four answers each. Answer, see whether it was right, move
 * on. Seven right answers or more and the round is won. A hint takes away two wrong answers.
 */

export interface TriviaQuestion {
  readonly id: number;
  readonly subject: string;
  readonly text: string;
  /** The four answers in the order shown. */
  readonly options: readonly string[];
  readonly correct: number;
  readonly tier: Tier;
}

export interface TriviaPuzzle {
  readonly questions: readonly TriviaQuestion[];
  readonly difficulty: Difficulty;
}

export interface TriviaState {
  /** The answer picked for each question so far, in order. */
  readonly picks: readonly number[];
  /** Answers a hint took away, per question index. */
  readonly removed: Readonly<Record<number, readonly number[]>>;
  readonly moves: number;
  readonly hintsUsed: number;
}

export type TriviaMove = { readonly kind: 'answer'; readonly choice: number } | { readonly kind: 'hint' };

export const ROUND = 10;
export const PASS = 7;

/** How many questions of each tier a round at each level draws. */
const MIX: Record<Difficulty, readonly [number, number, number]> = {
  1: [10, 0, 0],
  2: [6, 4, 0],
  3: [2, 6, 2],
  4: [0, 5, 5],
  5: [0, 2, 8],
};

function toQuestion(q: Question, rng: Rng): TriviaQuestion {
  const options = rng.shuffle([q.answer, ...q.wrong]);
  return { id: q.id, subject: q.subject, text: q.text, options, correct: options.indexOf(q.answer), tier: q.tier };
}

function generate(rng: Rng, difficulty: Difficulty): TriviaPuzzle {
  const picked: Question[] = [];
  const subjects = new Set<string>();
  MIX[difficulty].forEach((n, i) => {
    const pool = rng.shuffle(QUESTIONS.filter((q) => q.tier === i + 1));
    // Spread the subjects: a new subject first, repeats only when the pool runs short.
    const chosen: Question[] = [];
    for (const q of pool) {
      if (chosen.length === n) break;
      if (subjects.has(q.subject)) continue;
      chosen.push(q);
      subjects.add(q.subject);
    }
    for (const q of pool) if (chosen.length < n && !chosen.includes(q)) chosen.push(q);
    picked.push(...chosen);
  });
  // Easier first, so a round warms up.
  const questions = picked.sort((a, b) => a.tier - b.tier).map((q) => toQuestion(q, rng));
  return { questions, difficulty };
}

export const correctCount = (p: TriviaPuzzle, s: TriviaState) => s.picks.filter((pick, i) => pick === p.questions[i]!.correct).length;
const mistakesOf = (p: TriviaPuzzle, s: TriviaState) => s.picks.length - correctCount(p, s);
const finished = (p: TriviaPuzzle, s: TriviaState) => s.picks.length >= p.questions.length;
const isSolved = (p: TriviaPuzzle, s: TriviaState) => finished(p, s) && correctCount(p, s) >= Math.min(PASS, p.questions.length);

function applyMove(p: TriviaPuzzle, s: TriviaState, move: TriviaMove): TriviaState {
  if (finished(p, s)) return s;
  const at = s.picks.length;
  const q = p.questions[at]!;
  if (move.kind === 'hint') {
    if (s.removed[at]) return s;
    // Two wrong answers go, picked by the question itself so a replay hints the same.
    const wrong = q.options.map((_, i) => i).filter((i) => i !== q.correct);
    const keep = wrong[(q.id + at) % wrong.length]!;
    return { ...s, removed: { ...s.removed, [at]: wrong.filter((i) => i !== keep) }, hintsUsed: s.hintsUsed + 1, moves: s.moves + 1 };
  }
  if (move.choice < 0 || move.choice >= q.options.length || s.removed[at]?.includes(move.choice)) return s;
  return { ...s, picks: [...s.picks, move.choice], moves: s.moves + 1 };
}

export const trivia: GameModule<TriviaPuzzle, TriviaState, TriviaMove> = {
  meta: {
    id: 'trivia',
    name: 'טריוויה',
    tagline: 'עשר שאלות, ארבע תשובות',
    howTo: [
      'עשר שאלות מכל התחומים, ולכל אחת ארבע תשובות. בוחרים אחת.',
      'אחרי כל תשובה רואים אם צדקת, ואם לא, מה הייתה התשובה הנכונה.',
      `${PASS} תשובות נכונות ומעלה מנצחות. עשר מתוך עשר שוות שלושה כוכבים.`,
      'רמז מעלים שתי תשובות שגויות, אבל מוריד מהכוכבים.',
    ],
    category: 'challenges',
    minutes: 3,
  },
  competition: {
    rule: 'high-score',
    progress: (p, s) => s.picks.length / p.questions.length,
    result: (p, s, timeMs) => ({ solved: isSolved(p, s), timeMs, moves: s.moves, mistakes: mistakesOf(p, s), hintsUsed: s.hintsUsed, score: correctCount(p, s) }),
    compare: compareBy['high-score'],
    // Stars go by how many were right, not by the clock.
    rate: (r) => {
      const right = r.score ?? 0;
      return { rating: right >= 10 ? 3 : right >= 9 ? 2 : 1, why: '3 כוכבים: 10 מתוך 10 · 2: תשע · 1: שבע או שמונה' };
    },
  },
  generate,
  createState: () => ({ picks: [], removed: {}, moves: 0, hintsUsed: 0 }),
  applyMove,
  isSolved,
  isOver: finished,
  hint: (p, s) => (finished(p, s) || s.removed[s.picks.length] ? null : { kind: 'hint' }),
  describeSolution: () => 'התשובה הנכונה הופיעה אחרי כל שאלה',
  serializePuzzle: (p) => JSON.stringify(p),
  deserializePuzzle: (raw) => JSON.parse(raw) as TriviaPuzzle,
  serializeState: (s) => JSON.stringify(s),
  deserializeState: (raw) => JSON.parse(raw) as TriviaState,
};

export { QUESTIONS };
