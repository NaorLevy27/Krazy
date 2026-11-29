import ladderData from '../data/he-ladder.json';
import wordleData from '../data/he-wordle.json';

/** The 22 regular Hebrew letters, in the order used by the packed word lists. */
export const LETTERS = 'אבגדהוזחטיכלמנסעפצקרשת';

const TO_REGULAR: Record<string, string> = { 'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ' };
const TO_FINAL: Record<string, string> = { 'כ': 'ך', 'מ': 'ם', 'נ': 'ן', 'פ': 'ף', 'צ': 'ץ' };

/** Final letters count as their regular form everywhere in game logic. */
export function normalize(word: string): string {
  return [...word].map((ch) => TO_REGULAR[ch] ?? ch).join('');
}

/** How a letter is shown: the last letter of a word takes its final form. */
export function displayLetter(letter: string, isLast: boolean): string {
  return isLast ? (TO_FINAL[letter] ?? letter) : letter;
}

export function displayWord(word: string): string {
  const chars = [...word];
  return chars.map((ch, i) => displayLetter(ch, i === chars.length - 1)).join('');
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
  /** Common four-letter words, normalised, most common first: the path hints walk through. */
  readonly common: readonly string[];
  isWord(word: string): boolean;
}

let ladderCache: LadderLexicon | null = null;

/** Four-letter Hebrew words for the word ladder, from the same wordfreq source as Wordle. */
/** How many of the most common four-letter forms the ladder accepts. */
export const LADDER_WORDS = 7000;

export function ladderLexicon(): LadderLexicon {
  if (ladderCache) return ladderCache;
  const { length, answers, guesses } = ladderData as { length: number; answers: string; guesses: string };
  // The list runs from most to least common; past the first few thousand it is mostly noise
  // (typos, Yiddish, names), so only those count as words.
  const set = new Set([...unpack(guesses, length).slice(0, LADDER_WORDS), ...unpack(answers, length)]);
  const common = unpack(answers, length);
  ladderCache = { common, isWord: (w) => set.has(normalize(w)) };
  return ladderCache;
}
