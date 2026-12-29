import { compareBy, dealOne, type Difficulty, type GameModule, type Rng } from '@krazy/game-sdk';
import { ANIMALS, CITIES, FOODS, JOBS, LETTERS, normalize, PHRASES, PLANTS, THINGS } from '@krazy/lexicon';

/*
 * איש תלוי, hanging from a bunch of balloons: guess the hidden word a letter at a time. Every
 * letter that isn't in it pops a balloon, and with the last one he lands in the pond.
 * Final letters count as their regular form, and a space or a hyphen is always shown.
 */

export type Kind = 'animal' | 'plant' | 'city' | 'thing' | 'job' | 'food' | 'phrase';
export const KIND_NAME: Readonly<Record<Kind, string>> = { animal: 'חי', plant: 'צומח', city: 'עיר', thing: 'חפץ', job: 'מקצוע', food: 'מאכל', phrase: 'ביטוי או צירוף' };

export interface HangmanPuzzle {
  /** As it is written, final letters and all. */
  readonly word: string;
  readonly kind: Kind;
  readonly lives: number;
  /** Letters open from the start. */
  readonly given: readonly string[];
  /** The kind is told only after this many misses; 0: from the start. */
  readonly kindAfter: number;
  readonly difficulty: Difficulty;
  /** In a match nobody drops out: the balloons never run out. */
  readonly endless?: boolean;
}
export interface HangmanState {
  readonly guessed: readonly string[];
  readonly hintsUsed: number;
}
export type HangmanMove = { readonly kind: 'guess'; readonly letter: string } | { readonly kind: 'hint'; readonly letter: string };

const isLetter = (ch: string) => LETTERS.includes(normalize(ch));
/** The word's letters in their regular form, once each. */
export const lettersOf = (word: string): readonly string[] => [...new Set([...normalize(word)].filter((ch) => LETTERS.includes(ch)))];
const size = (word: string) => [...word].filter(isLetter).length;

type Entry = readonly [string, Kind];
const of = (words: readonly string[], kind: Kind): Entry[] => words.map((w) => [w, kind] as const);
const NEAR: readonly Entry[] = [...of(ANIMALS, 'animal'), ...of(FOODS, 'food'), ...of(THINGS, 'thing')];
const WIDE: readonly Entry[] = [...NEAR, ...of(PLANTS, 'plant'), ...of(JOBS, 'job'), ...of(CITIES, 'city')];
/** Longer words are the easier ones: more letters to hit. */
const POOLS: Readonly<Record<Difficulty, readonly Entry[]>> = {
  1: NEAR.filter(([w]) => size(w) >= 6),
  2: NEAR.filter(([w]) => size(w) === 5),
  3: [...of(PHRASES, 'phrase'), ...of(CITIES, 'city').filter(([w]) => size(w) >= 6), ...of(JOBS, 'job').filter(([w]) => size(w) >= 5)],
  4: WIDE.filter(([w]) => size(w) === 4),
  5: WIDE.filter(([w]) => size(w) === 3),
};
const LIVES: Readonly<Record<Difficulty, number>> = { 1: 8, 2: 8, 3: 7, 4: 7, 5: 7 };

function generate(rng: Rng, difficulty: Difficulty): HangmanPuzzle {
  const [word, kind] = dealOne('hangman', POOLS[difficulty], difficulty, rng.fork('word'));
  return { word, kind, lives: LIVES[difficulty], given: difficulty === 1 ? [lettersOf(word)[0]!] : [], kindAfter: difficulty === 5 ? 2 : 0, difficulty };
}

export const missesOf = (p: Pick<HangmanPuzzle, 'word'>, s: HangmanState): readonly string[] => {
  const has = new Set(lettersOf(p.word));
  return s.guessed.filter((l) => !has.has(l));
};
export const openLetters = (p: Pick<HangmanPuzzle, 'given'>, s: HangmanState): ReadonlySet<string> => new Set([...p.given, ...s.guessed]);
const isSolved = (p: HangmanPuzzle, s: HangmanState) => {
  const open = openLetters(p, s);
  return lettersOf(p.word).every((l) => open.has(l));
};
export const livesLeft = (p: HangmanPuzzle, s: HangmanState) => Math.max(p.endless ? 1 : 0, p.lives - missesOf(p, s).length);
const isLost = (p: HangmanPuzzle, s: HangmanState) => livesLeft(p, s) === 0;

function applyMove(p: HangmanPuzzle, s: HangmanState, move: HangmanMove): HangmanState {
  const letter = normalize(move.letter);
  if (!LETTERS.includes(letter) || openLetters(p, s).has(letter) || isSolved(p, s) || isLost(p, s)) return s;
  return { guessed: [...s.guessed, letter], hintsUsed: s.hintsUsed + (move.kind === 'hint' ? 1 : 0) };
}

/** The hidden letter that shows up least: help, without giving the word away. */
function hint(p: HangmanPuzzle, s: HangmanState): HangmanMove | null {
  const open = openLetters(p, s), all = [...normalize(p.word)];
  const left = lettersOf(p.word).filter((l) => !open.has(l));
  if (!left.length || isLost(p, s)) return null;
  const count = (l: string) => all.filter((x) => x === l).length;
  return { kind: 'hint', letter: [...left].sort((a, b) => count(a) - count(b))[0]! };
}

function nudge(p: HangmanPuzzle, s: HangmanState, level: number): string | null {
  const open = openLetters(p, s);
  const left = lettersOf(p.word).filter((l) => !open.has(l));
  if (!left.length) return null;
  const easy = left.filter((l) => 'אהוי'.includes(l)).length;
  if (level === 0) return easy ? `מבין א, ה, ו, י נשארו במילה ${easy === 1 ? 'אחת' : easy} שעוד לא נוחשו.` : 'א, ה, ו, י כבר לא מסתתרות כאן. כדאי לנסות אותיות אחרות.';
  if (level === 1) return `נשארו ${left.length === 1 ? 'אות אחת' : `${left.length} אותיות שונות`} לגלות.`;
  const half = LETTERS.length / 2;
  const early = left.filter((l) => LETTERS.indexOf(l) < half).length;
  return early * 2 >= left.length ? 'רוב מה שחסר נמצא בחצי הראשון של האלף־בית, בין א לכ.' : 'רוב מה שחסר נמצא בחצי השני של האלף־בית, בין ל לת.';
}

export const hangman: GameModule<HangmanPuzzle, HangmanState, HangmanMove> = {
  meta: {
    id: 'hangman',
    name: 'איש תלוי',
    tagline: 'לגלות את המילה לפני שהבלונים נגמרים',
    howTo: [
      'מילה מסתתרת מאחורי הקווים. בכל פעם מנחשים אות אחת.',
      'אות נכונה נפתחת בכל המקומות שלה. אות שלא במילה מפוצצת בלון.',
      'כשהבלון האחרון מתפוצץ, האיש נוחת בבריכה והמשחק נגמר.',
      'כ, מ, נ, פ, צ מתאימות גם לאות סופית.',
    ],
    category: 'words',
    minutes: 2,
    parMs: { 1: 40_000, 2: 45_000, 3: 60_000, 4: 60_000, 5: 60_000 },
  },
  competition: {
    rule: 'first-to-solve',
    progress: (p, s) => {
      const open = openLetters(p, s), all = lettersOf(p.word);
      return all.filter((l) => open.has(l)).length / all.length;
    },
    result: (p, s, timeMs) => ({ solved: isSolved(p, s), timeMs, moves: s.guessed.length, mistakes: missesOf(p, s).length, hintsUsed: s.hintsUsed }),
    compare: compareBy['first-to-solve'],
    // Misses are the game, not the clock.
    rate: (r) => (r.mistakes <= 2 ? { rating: 3, why: 'כמעט כל הבלונים נשארו' } : r.mistakes <= 4 ? { rating: 2, why: `${r.mistakes} בלונים התפוצצו` } : { rating: 1, why: `${r.mistakes} בלונים התפוצצו` }),
  },
  generate,
  createState: () => ({ guessed: [], hintsUsed: 0 }),
  applyMove,
  isSolved,
  isOver: isLost,
  endless: (p) => ({ ...p, endless: true }),
  hint,
  nudge,
  describeSolution: (p) => p.word,
  serializePuzzle: (p) => JSON.stringify(p),
  deserializePuzzle: (raw) => JSON.parse(raw) as HangmanPuzzle,
  serializeState: (s) => JSON.stringify(s),
  deserializeState: (raw) => JSON.parse(raw) as HangmanState,
};
