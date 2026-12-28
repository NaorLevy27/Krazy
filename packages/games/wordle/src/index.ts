import { compareBy, dealOne, type Difficulty, type GameModule, type Rng } from '@krazy/game-sdk';
import { displayWord, LETTERS, normalize, WORDLE_EASY, WORDLE_HARD, WORDLE_MEDIUM, WORDLE_RARE, wordleLexicon } from '@krazy/lexicon';

export type Mark = 'correct' | 'present' | 'absent';

export interface WordlePuzzle {
  /** Normalized: final letters stored as regular letters. */
  readonly answer: string;
  readonly maxGuesses: number;
  readonly difficulty: Difficulty;
}

export interface WordleState {
  readonly guesses: readonly string[];
  readonly marks: readonly (readonly Mark[])[];
  readonly current: string;
  /** Positions revealed by hints. */
  readonly revealed: readonly number[];
  readonly error: 'short' | 'unknown' | null;
  /** Bumps on every rejected submit, so the view can replay its shake. */
  readonly errorSeq: number;
  readonly moves: number;
  readonly hintsUsed: number;
}

export type WordleMove =
  | { readonly kind: 'type'; readonly letter: string }
  | { readonly kind: 'back' }
  | { readonly kind: 'submit' }
  | { readonly kind: 'reveal' };

const LENGTH = 5;
const MAX_GUESSES = 6;

/** The answers each level deals from: things, then ideas, then the ones on the tip of the tongue. */
const half = (list: readonly string[], k: 0 | 1) => list.filter((_, i) => i % 2 === k);
const POOL: Record<Difficulty, readonly string[]> = {
  1: half(WORDLE_EASY, 0),
  2: half(WORDLE_EASY, 1),
  3: WORDLE_MEDIUM,
  4: WORDLE_HARD.filter((w) => !WORDLE_RARE.has(w)),
  5: WORDLE_HARD.filter((w) => WORDLE_RARE.has(w)),
};

/** Standard two-pass scoring, correct with repeated letters. */
export function evaluate(guess: string, answer: string): Mark[] {
  const marks: Mark[] = new Array<Mark>(guess.length).fill('absent');
  const left = new Map<string, number>();
  for (let i = 0; i < answer.length; i++) {
    if (guess[i] === answer[i]) marks[i] = 'correct';
    else left.set(answer[i]!, (left.get(answer[i]!) ?? 0) + 1);
  }
  for (let i = 0; i < guess.length; i++) {
    if (marks[i] === 'correct') continue;
    const n = left.get(guess[i]!) ?? 0;
    if (n > 0) {
      marks[i] = 'present';
      left.set(guess[i]!, n - 1);
    }
  }
  return marks;
}

const RANK: Record<Mark, number> = { absent: 0, present: 1, correct: 2 };

/** Best-known mark per letter, for coloring the keyboard. */
export function keyboardMarks(state: WordleState): Map<string, Mark> {
  const out = new Map<string, Mark>();
  state.guesses.forEach((g, row) => {
    [...g].forEach((ch, i) => {
      const mark = state.marks[row]![i]!;
      const prev = out.get(ch);
      if (!prev || RANK[mark] > RANK[prev]) out.set(ch, mark);
    });
  });
  return out;
}

const solved = (p: WordlePuzzle, s: WordleState) => s.guesses.at(-1) === p.answer;
const over = (p: WordlePuzzle, s: WordleState) => solved(p, s) || s.guesses.length >= p.maxGuesses;

function generate(rng: Rng, difficulty: Difficulty): WordlePuzzle {
  return { answer: dealOne('wordle', POOL[difficulty], difficulty, rng), maxGuesses: MAX_GUESSES, difficulty };
}

function applyMove(puzzle: WordlePuzzle, state: WordleState, move: WordleMove): WordleState {
  if (over(puzzle, state)) return state;
  switch (move.kind) {
    case 'type': {
      const letter = normalize(move.letter);
      if (state.current.length >= LENGTH || !LETTERS.includes(letter) || letter.length !== 1) return state;
      return { ...state, current: state.current + letter, error: null };
    }
    case 'back': {
      if (state.current.length === 0) return state;
      return { ...state, current: state.current.slice(0, -1), error: null };
    }
    case 'submit': {
      if (state.current.length < LENGTH) return { ...state, error: 'short', errorSeq: state.errorSeq + 1 };
      // A word missing from the list is flagged once; confirming again plays it anyway, since no
      // list of Hebrew forms is complete (צפרתי, a perfectly good word, is not in it).
      if (!wordleLexicon().isValidGuess(state.current) && state.error !== 'unknown') return { ...state, error: 'unknown', errorSeq: state.errorSeq + 1 };
      return {
        ...state,
        guesses: [...state.guesses, state.current],
        marks: [...state.marks, evaluate(state.current, puzzle.answer)],
        current: '',
        error: null,
        moves: state.moves + 1,
      };
    }
    case 'reveal': {
      const known = new Set(state.revealed);
      state.marks.forEach((row) => row.forEach((m, i) => m === 'correct' && known.add(i)));
      const next = [...Array(LENGTH).keys()].find((i) => !known.has(i));
      if (next === undefined) return state;
      return { ...state, revealed: [...state.revealed, next], hintsUsed: state.hintsUsed + 1 };
    }
  }
}

export const wordle: GameModule<WordlePuzzle, WordleState, WordleMove> = {
  meta: {
    id: 'wordle',
    name: 'וורדל',
    tagline: 'מילה בת חמש אותיות, שש הזדמנויות',
    howTo: [
      'מנחשים מילה בת חמש אותיות. יש שש הזדמנויות.',
      'ירוק: האות במקום הנכון.',
      'זהב: האות במילה, אבל במקום אחר.',
      'כהה: האות לא במילה.',
      'אותיות סופיות נחשבות כמו רגילות. אם לא מצליחים, המילה תתגלה בסוף.',
    ],
    daily: true,
    category: 'words',
    minutes: 4,
  },

  competition: {
    rule: 'fewest-attempts',
    progress(puzzle, state) {
      if (solved(puzzle, state)) return 1;
      const best = Math.max(0, ...state.marks.map((row) => row.filter((m) => m === 'correct').length));
      return best / LENGTH;
    },
    result(puzzle, state, timeMs) {
      const won = solved(puzzle, state);
      return {
        solved: won,
        timeMs,
        moves: state.moves,
        mistakes: 0,
        hintsUsed: state.hintsUsed,
        // Guesses only: hints are paid for in stars (and break duel ties). A loss ranks below six.
        attempts: won ? state.guesses.length : puzzle.maxGuesses + 1,
      };
    },
    compare: compareBy['fewest-attempts'],
  },

  generate,
  createState: () => ({ guesses: [], marks: [], current: '', revealed: [], error: null, errorSeq: 0, moves: 0, hintsUsed: 0 }),
  applyMove,
  isSolved: solved,
  isOver: over,
  hint: (puzzle, state) => (over(puzzle, state) ? null : { kind: 'reveal' }),
  nudge: (p, s, lv) => wordleNudge(p, s, lv),
  describeSolution: (puzzle) => displayWord(puzzle.answer),
  serializePuzzle: (p) => JSON.stringify(p),
  deserializePuzzle: (raw) => JSON.parse(raw) as WordlePuzzle,
  serializeState: (s) => JSON.stringify(s),
  deserializeState: (raw) => JSON.parse(raw) as WordleState,
};

/**
 * Three letters, one of them in the word: a direction, not a letter. Prefers a letter of the
 * answer she hasn't found yet; the other two are letters she hasn't tried.
 */
export function wordleNudge(p: WordlePuzzle, s: WordleState, level = 0): string | null {
  const known = new Set<string>();
  const tried = new Set<string>();
  s.guesses.forEach((g, gi) => [...g].forEach((ch, i) => {
    tried.add(ch);
    if (s.marks[gi]?.[i] !== 'absent') known.add(ch);
  }));
  const answer = [...p.answer];
  const PLACES = ['הראשון', 'השני', 'השלישי', 'הרביעי', 'החמישי'];
  if (level >= 1) {
    // A square not yet pinned down, and three letters for it, one of them right.
    const spot = answer.findIndex((ch, i) => !s.guesses.some((g, gi) => g[i] === ch && s.marks[gi]?.[i] === 'correct'));
    if (spot >= 0) {
      const seed2 = [...p.answer].reduce((n, ch) => n * 17 + ch.charCodeAt(0), spot) >>> 0;
      const others = [...LETTERS].filter((ch) => ch !== answer[spot] && !s.guesses.some((g) => g[spot] === ch));
      const opts = [answer[spot]!, others[seed2 % others.length]!, others[(seed2 >> 5) % others.length]!];
      const uniq = [...new Set(opts)].sort((a, b) => ((a.charCodeAt(0) * 11 + seed2) % 17) - ((b.charCodeAt(0) * 11 + seed2) % 17));
      return level === 1 ? `במקום ${PLACES[spot]} (מימין) יש אחת מהאותיות: ${uniq.join(', ')}.` : `במקום ${PLACES[spot]} (מימין) יש אחת מ: ${uniq.filter((ch) => ch === answer[spot] || ch === uniq.find((x) => x !== answer[spot])).join(' או ')}.`;
    }
  }
  const hidden = answer.filter((ch) => !known.has(ch));
  if (!hidden.length) {
    const spot = answer.findIndex((ch, i) => !s.guesses.some((g) => g[i] === ch));
    return spot >= 0 ? `כל האותיות כבר אצלך! עכשיו רק לסדר: המקום ה${['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי'][spot]} (מימין) עוד לא במקומו.` : null;
  }
  // Deterministic per puzzle and stage, so asking again gives the same nudge.
  const seed = [...p.answer].reduce((n, ch) => n * 31 + ch.charCodeAt(0), s.guesses.length) >>> 0;
  const pick = hidden[seed % hidden.length]!;
  const decoys = [...LETTERS].filter((ch) => !tried.has(ch) && !answer.includes(ch));
  const a = decoys[seed % decoys.length] ?? 'ש', b = decoys[(seed >> 3) % decoys.length] ?? 'ר';
  const three = [...new Set([pick, a, b])];
  three.sort((x, y) => ((x.charCodeAt(0) * 7 + seed) % 11) - ((y.charCodeAt(0) * 7 + seed) % 11));
  return `אחת מהאותיות ${three.join(', ')} נמצאת במילה (ורק אחת).`;
}
