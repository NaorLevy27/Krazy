import ladderData from '../data/he-ladder.json';
import { LADDER_ENDS, LADDER_EXTRA, LADDER_NOT_PATH } from './ladderWords';
import wordleData from '../data/he-wordle.json';

/** The 22 regular Hebrew letters, in the order used by the packed word lists. */
export const LETTERS = 'אבגדהוזחטיכלמנסעפצקרשת';

const TO_REGULAR: Record<string, string> = { 'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ' };
const TO_FINAL: Record<string, string> = { 'כ': 'ך', 'מ': 'ם', 'נ': 'ן', 'פ': 'ף', 'צ': 'ץ' };

/** Final letters count as their regular form everywhere in game logic. */
export function normalize(word: string): string {
  return [...word].map((ch) => TO_REGULAR[ch] ?? ch).join('');
}

/** Borrowed words that end in a hard P: it is written פ there too, never ף. */
const HARD_P = new Set(['קטשופ', 'טיפ', 'קיקלופ', 'טלסקופ', 'מיקרוסקופ', 'סטטוסקופ', 'הורוסקופ', 'איזוטופ', 'טראמפ', 'פיליפ', 'קליפ', 'ציפ', 'גיפ', 'סטופ', 'סקופ', 'מייקאפ', 'קרפ', 'רמפ', 'פופ', 'היפ', 'טופ', 'סירופ', 'קולאפ', 'סטארטאפ', 'גולאפ']);

/** How a letter is shown: the last letter of a word takes its final form. `word` is the whole word, for the few that don't. */
export function displayLetter(letter: string, isLast: boolean, word?: string): string {
  if (letter === 'פ' && word && HARD_P.has(normalize(word))) return letter;
  return isLast ? (TO_FINAL[letter] ?? letter) : letter;
}

export function displayWord(word: string): string {
  const chars = [...word];
  return chars.map((ch, i) => displayLetter(ch, i === chars.length - 1, word)).join('');
}

function unpack(packed: string, length: number): string[] {
  const out: string[] = [];
  for (let i = 0; i < packed.length; i += length) {
    let word = '';
    for (let j = 0; j < length; j++) word += LETTERS[packed.charCodeAt(i + j) - 97];
    out.push(word);
  }
  return out;
}

export interface WordleLexicon {
  readonly length: number;
  /** Ordered by frequency: earlier = more common. */
  readonly answers: readonly string[];
  isValidGuess(word: string): boolean;
}

let cached: WordleLexicon | null = null;

export function wordleLexicon(): WordleLexicon {
  if (cached) return cached;
  const { length, answers, guesses } = wordleData as { length: number; answers: string; guesses: string };
  const answerList = unpack(answers, length);
  const guessSet = new Set(unpack(guesses, length));
  answerList.forEach((w) => guessSet.add(w));
  cached = {
    length,
    answers: answerList,
    isValidGuess: (word) => guessSet.has(normalize(word)),
  };
  return cached;
}

export { THEMES, type Theme } from './themes';

export interface LadderLexicon {
  /** Everyday four-letter words, normalised, most common first: the only words a hint walks through. */
  readonly common: readonly string[];
  /** Words a ladder may start or end on. */
  readonly ends: readonly string[];
  /** A word the ladder takes at once. */
  isWord(word: string): boolean;
  /** Found in the full list only: rare, or a slip; taken if the player insists. */
  isRare(word: string): boolean;
}

let ladderCache: LadderLexicon | null = null;

/** How many of the most common four-letter forms the ladder takes without asking. */
export const LADDER_WORDS = 7000;

/** Four-letter Hebrew words for the word ladder, from the same wordfreq source as Wordle. */
export function ladderLexicon(): LadderLexicon {
  if (ladderCache) return ladderCache;
  const { length, answers, guesses } = ladderData as { length: number; answers: string; guesses: string };
  // The list runs from most to least common; past the first few thousand it is mostly noise
  // (typos, Yiddish, names), so those words need a second press.
  const all = unpack(guesses, length);
  const extra = LADDER_EXTRA.filter((w) => w.length === length);
  const ends = [...new Set(LADDER_ENDS.filter((w) => w.length === length))];
  const listed = unpack(answers, length);
  const taken = new Set([...all.slice(0, LADDER_WORDS), ...listed, ...extra, ...ends]);
  const rare = new Set(all);
  const common = [...new Set([...listed, ...extra, ...ends])].filter((w) => !LADDER_NOT_PATH.has(w) || ends.includes(w));
  ladderCache = { common, ends, isWord: (w) => taken.has(normalize(w)), isRare: (w) => !taken.has(normalize(w)) && rare.has(normalize(w)) };
  return ladderCache;
}

export { WORDLE_EASY, WORDLE_HARD, WORDLE_MEDIUM, WORDLE_RARE } from './wordleWords';
export * from './kinds';
