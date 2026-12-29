import { compareBy, type Difficulty, type GameModule, type Rng } from '@krazy/game-sdk';
import { ANSWERS, cleanName, findCountry, namesOf } from '@krazy/geo';
import { ANIMALS, CITIES, FOODS, NAMES, PLANTS, THINGS } from '@krazy/lexicon';

/*
 * ארץ עיר alone, against the clock: a letter, six headings, and a word for as many as the level
 * asks. A word counts when it starts with the letter and is in our lists, so nobody has to judge.
 */
export type Heading = 'land' | 'city' | 'animal' | 'plant' | 'thing' | 'name';
export const HEADINGS: readonly { readonly id: Heading; readonly name: string }[] = [
  { id: 'land', name: 'ארץ' },
  { id: 'city', name: 'עיר' },
  { id: 'animal', name: 'חי' },
  { id: 'plant', name: 'צומח' },
  { id: 'thing', name: 'דומם' },
  { id: 'name', name: 'שם' },
];
export interface PlacesPuzzle {
  readonly letter: string;
  /** Words it takes to finish. */
  readonly goal: number;
  readonly difficulty: Difficulty;
}
export interface PlacesState {
  readonly right: Readonly<Partial<Record<Heading, string>>>;
  /** Words that were sent and not taken, the last for each heading. */
  readonly no: Readonly<Partial<Record<Heading, string>>>;
  readonly mistakes: number;
  readonly moves: number;
  readonly hintsUsed: number;
}
export type PlacesMove = { readonly kind: 'word'; readonly heading: Heading; readonly text: string } | { readonly kind: 'hint'; readonly heading: Heading };

const LISTS: Readonly<Record<Exclude<Heading, 'land'>, readonly string[]>> = { city: CITIES, animal: ANIMALS, plant: PLANTS, thing: [...THINGS, ...FOODS], name: NAMES };
const clean = new Map<Heading, ReadonlySet<string>>();
const setOf = (h: Exclude<Heading, 'land'>) => clean.get(h) ?? (clean.set(h, new Set(LISTS[h].map(cleanName))), clean.get(h)!);
/** In our lists under that heading, however it is spelled there. */
export const isKnown = (h: Heading, text: string): boolean => (h === 'land' ? Boolean(findCountry(text)) : setOf(h).has(cleanName(text)));
export const fits = (text: string | undefined, letter: string) => cleanName(text ?? '').length > 1 && cleanName(text!)[0] === letter;

/** Known words for a letter, the shorter first: they are the more familiar ones. */
export function wordsFor(h: Heading, letter: string): readonly string[] {
  const all = h === 'land' ? ANSWERS.map((c) => namesOf(c)[0]!) : LISTS[h];
  return all.filter((w) => fits(w, letter)).sort((a, b) => a.length - b.length);
}
/** Letters with plenty of words come first; the hard levels get the ones that make you think. */
const LETTERS: Readonly<Record<Difficulty, string>> = { 1: 'אבקסמ', 2: 'גלפנש', 3: 'טעצחת', 4: 'דכרהי', 5: 'זהויח' };
const GOAL: Readonly<Record<Difficulty, number>> = { 1: 4, 2: 5, 3: 5, 4: 5, 5: 5 };

function generate(rng: Rng, difficulty: Difficulty): PlacesPuzzle {
  const all = [...LETTERS[difficulty]];
  return { letter: all[Math.floor(rng.next() * all.length)]!, goal: GOAL[difficulty], difficulty };
}
const count = (s: PlacesState) => Object.keys(s.right).length;
const isSolved = (p: PlacesPuzzle, s: PlacesState) => count(s) >= p.goal;

function applyMove(p: PlacesPuzzle, s: PlacesState, move: PlacesMove): PlacesState {
  if (isSolved(p, s) || s.right[move.heading]) return s;
  if (move.kind === 'hint') {
    const word = wordsFor(move.heading, p.letter)[0];
    return word ? { ...s, right: { ...s.right, [move.heading]: word }, hintsUsed: s.hintsUsed + 1, moves: s.moves + 1 } : s;
  }
  const text = move.text.trim();
  if (!text) return s;
  if (fits(text, p.letter) && isKnown(move.heading, text)) {
    const { [move.heading]: _, ...no } = s.no;
    return { ...s, right: { ...s.right, [move.heading]: text }, no, moves: s.moves + 1 };
  }
  // The same word again changes nothing. One we don't have is not a mistake: the list is ours.
  if (s.no[move.heading] === text) return s;
  return { ...s, no: { ...s.no, [move.heading]: text }, mistakes: s.mistakes + (fits(text, p.letter) ? 0 : 1), moves: s.moves + 1 };
}
/** The open heading with the most words to find. */
function easiest(p: PlacesPuzzle, s: PlacesState): Heading | null {
  return HEADINGS.filter((h) => !s.right[h.id]).map((h) => ({ id: h.id, n: wordsFor(h.id, p.letter).length })).sort((a, b) => b.n - a.n)[0]?.id ?? null;
}

export const places: GameModule<PlacesPuzzle, PlacesState, PlacesMove> = {
  meta: {
    id: 'places',
    name: 'ארץ עיר',
    tagline: 'אות אחת, שש קטגוריות, נגד השעון',
    howTo: [
      'יוצאת אות. בכל קטגוריה כותבים מילה שמתחילה בה.',
      'מילה שנמצאת במאגר נתפסת ומסומנת ✓. מה שאין במאגר לא נחשב טעות, פשוט מנסים אחרת.',
      'לא חייבים את כל הקטגוריות: מספר המילים שצריך כתוב למעלה.',
    ],
    category: 'words',
    minutes: 2,
    parMs: { 1: 60_000, 2: 90_000, 3: 100_000, 4: 120_000, 5: 150_000 },
  },
  competition: {
    rule: 'first-to-solve',
    progress: (p, s) => Math.min(1, count(s) / p.goal),
    result: (p, s, timeMs) => ({ solved: isSolved(p, s), timeMs, moves: s.moves, mistakes: s.mistakes, hintsUsed: s.hintsUsed }),
    compare: compareBy['first-to-solve'],
  },
  generate,
  createState: () => ({ right: {}, no: {}, mistakes: 0, moves: 0, hintsUsed: 0 }),
  applyMove,
  isSolved,
  hint: (p, s) => {
    const heading = easiest(p, s);
    return heading ? { kind: 'hint', heading } : null;
  },
  nudge: (p, s, level) => {
    const h = easiest(p, s);
    if (!h) return null;
    const word = wordsFor(h, p.letter)[0], name = HEADINGS.find((x) => x.id === h)!.name;
    if (!word) return null;
    if (level === 0) return `ב״${name}״ יש הכי הרבה אפשרויות באות ${p.letter}.`;
    if (level === 1) return `ב״${name}״ יש מילה של ${cleanName(word).length} אותיות.`;
    return `ב״${name}״ יש מילה שמתחילה ב״${cleanName(word).slice(0, 2)}״.`;
  },
  serializePuzzle: (p) => JSON.stringify(p),
  deserializePuzzle: (raw) => JSON.parse(raw) as PlacesPuzzle,
  serializeState: (s) => JSON.stringify(s),
  deserializeState: (raw) => JSON.parse(raw) as PlacesState,
};
