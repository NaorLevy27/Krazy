import { compareBy, dealOne, type Difficulty, type GameModule, type Rng } from '@krazy/game-sdk';
import { songById, SONGS, songsIn, type Kind, type Lang, type Song } from './songs';

/*
 * Nachshir (נחשיר): name the song from emoji. It opens with the title spelled in emoji; every
 * wrong guess, skip or hint opens the next clue, as Bandle adds an instrument:
 *   1. the title in emoji           2. a second angle in emoji
 *   3. decade and style             4. who sings it, and the first letter of the name
 *   5. the shape of the title: each word's first letter and length
 * Six guesses. Guesses are picked from the song list, so spelling never costs a turn.
 */

export interface NachshirPuzzle {
  readonly answer: string;
  readonly lang: Lang;
  readonly difficulty: Difficulty;
}

export interface NachshirState {
  /** Song ids guessed, in order; '' is a skip. */
  readonly guesses: readonly string[];
  readonly hintsUsed: number;
  readonly moves: number;
}

export type NachshirMove = { readonly kind: 'guess'; readonly id: string } | { readonly kind: 'skip' } | { readonly kind: 'hint' };

export const MAX_GUESSES = 6;
export const CLUES = 5;

/**
 * Each level's own shelf: the songs in order of how well known they are, cut into five. No song
 * is met on two levels, and the last level holds the ones for music lovers.
 */
function shelf(pool: readonly Song[], difficulty: Difficulty): readonly Song[] {
  const ordered = [...pool].sort((a, b) => a.tier - b.tier);
  const size = Math.ceil(ordered.length / 5);
  return ordered.slice((difficulty - 1) * size, difficulty * size);
}

export const isSolved = (p: NachshirPuzzle, s: NachshirState) => s.guesses.includes(p.answer);
export const isOver = (p: NachshirPuzzle, s: NachshirState) => isSolved(p, s) || s.guesses.length >= MAX_GUESSES;

/** How many clues are showing: the first, plus one per miss, skip or hint. */
export const cluesShown = (p: NachshirPuzzle, s: NachshirState) =>
  isOver(p, s) ? CLUES : Math.min(CLUES, 1 + s.guesses.filter((g) => g !== p.answer).length + s.hintsUsed);

const KIND_WORD: Record<Kind, string> = { m: 'זמר', f: 'זמרת', band: 'להקה', duo: 'צמד', pair: 'שני אמנים' };

/** The name a performer is known by, without "להקת"/"The", for the first-letter clue. */
const bareName = (artist: string) => artist.replace(/^(להקת|הלהקה|The)\s+/u, '');

export const decadeWord = (s: Song) => (s.decade === null ? null : s.decade === 2000 ? 'שנות ה־2000' : s.decade === 2010 ? 'שנות ה־2010' : s.decade === 2020 ? 'שנות ה־2020' : `שנות ה־${String(s.decade).slice(2)}`);

/** Each word's first letter, the rest as blanks: "H____ C_________". */
export const titleShape = (title: string) =>
  title
    .split(/\s+/)
    .map((w) => {
      const letters = [...w];
      const first = letters.findIndex((ch) => /\p{L}|\p{N}/u.test(ch));
      return letters.map((ch, i) => (i === first || !/\p{L}|\p{N}/u.test(ch) ? ch : '_')).join('');
    })
    .join('  ');

export interface Clue {
  readonly label: string;
  readonly text: string;
  /** Emoji clues are shown big. */
  readonly big: boolean;
}

/** All five clues of a song, in the order they open. */
export function cluesOf(song: Song): readonly Clue[] {
  const era = decadeWord(song);
  const words = song.title.trim().split(/\s+/).length;
  const first = [...bareName(song.artist)][0]!;
  return [
    { label: `השם באימוג׳ים · ${words === 1 ? 'מילה אחת' : `${words} מילים`}`, text: song.emoji, big: true },
    { label: 'עוד זווית', text: song.theme, big: true },
    { label: 'תקופה וסגנון', text: era ? `${era} · ${song.style}` : song.style, big: false },
    { label: 'מי שר', text: `${KIND_WORD[song.kind]} · השם מתחיל ב־${first}`, big: false },
    { label: 'צורת השם', text: titleShape(song.title), big: false },
  ];
}

const misses = (p: NachshirPuzzle, s: NachshirState) => s.guesses.filter((g) => g !== p.answer).length;

function makeModule(lang: Lang): GameModule<NachshirPuzzle, NachshirState, NachshirMove> {
  const he = lang === 'he';
  const pool = songsIn(lang);
  return {
    meta: {
      id: he ? 'nachshir' : 'nachshir-en',
      name: he ? 'נחשיר' : 'נחשיר באנגלית',
      tagline: he ? 'איזה שיר מסתתר באימוג׳ים?' : 'להיטים באנגלית, באימוג׳ים',
      howTo: [
        `שם של שיר ${he ? 'בעברית' : 'באנגלית'} כתוב באימוג׳ים. צריך לנחש איזה שיר זה.`,
        'בוחרים ניחוש מהרשימה שנפתחת כשמקלידים: שם השיר או הזמר.',
        'כל ניחוש שגוי, דילוג או רמז פותח את הרמז הבא: עוד אימוג׳ים, התקופה והסגנון, מי שר, וצורת השם.',
        `יש ${MAX_GUESSES} ניחושים. ניחוש מוקדם שווה יותר כוכבים.`,
      ],
      daily: true,
      category: 'challenges',
      minutes: 2,
    },
    competition: {
      rule: 'fewest-attempts',
      progress: (p, s) => (isSolved(p, s) ? 1 : s.guesses.length / MAX_GUESSES),
      result: (p, s, timeMs) => ({ solved: isSolved(p, s), timeMs, attempts: s.guesses.length, moves: s.moves, mistakes: misses(p, s), hintsUsed: s.hintsUsed }),
      compare: compareBy['fewest-attempts'],
      // A hint costs like a guess: both open a clue.
      rate: (r) => {
        const cost = (r.attempts ?? MAX_GUESSES) + r.hintsUsed;
        return { rating: cost <= 2 ? 3 : cost <= 4 ? 2 : 1, why: '3 כוכבים: עד שני ניחושים · 2: עד ארבעה · רמז נספר כניחוש' };
      },
    },
    generate: (rng: Rng, difficulty: Difficulty) => {
      return { answer: dealOne(`nachshir-${lang}`, shelf(pool, difficulty), difficulty, rng).id, lang, difficulty };
    },
    createState: () => ({ guesses: [], hintsUsed: 0, moves: 0 }),
    applyMove: (p, s, move) => {
      if (isOver(p, s)) return s;
      if (move.kind === 'hint') {
        if (cluesShown(p, s) >= CLUES) return s;
        return { ...s, hintsUsed: s.hintsUsed + 1, moves: s.moves + 1 };
      }
      if (move.kind === 'skip') return { ...s, guesses: [...s.guesses, ''], moves: s.moves + 1 };
      const song = songById.get(move.id);
      if (!song || song.lang !== lang || s.guesses.includes(move.id)) return s;
      return { ...s, guesses: [...s.guesses, move.id], moves: s.moves + 1 };
    },
    isSolved,
    isOver,
    hint: (p, s) => (isOver(p, s) || cluesShown(p, s) >= CLUES ? null : { kind: 'hint' }),
    describeSolution: (p) => {
      const song = songById.get(p.answer)!;
      return `${song.title} · ${song.artist}`;
    },
    serializePuzzle: (p) => JSON.stringify(p),
    deserializePuzzle: (raw) => JSON.parse(raw) as NachshirPuzzle,
    serializeState: (s) => JSON.stringify(s),
    deserializeState: (raw) => JSON.parse(raw) as NachshirState,
  };
}

export const nachshir = makeModule('he');
export const nachshirEnglish = makeModule('en');

/** Other names people type for a performer. */
const ALSO: Readonly<Record<string, string>> = {
  'נטע': 'נטע ברזילי', 'תיסלם': 'טיסלאם', 'סטטיק ובן אל': 'סטטיק ובן אל תבורי', 'כוורת': 'פוגי',
  'Beyoncé': 'ביונסה', 'Adele': 'אדל', 'Queen': 'קווין', 'The Beatles': 'ביטלס', 'ABBA': 'אבבא', 'Coldplay': 'קולדפליי', 'Rihanna': 'ריהאנה',
  'Madonna': 'מדונה', 'Michael Jackson': 'מייקל ג׳קסון', 'Britney Spears': 'בריטני ספירס', 'Taylor Swift': 'טיילור סוויפט', 'Ed Sheeran': 'אד שירן', 'Lady Gaga': 'ליידי גאגא',
};

const wordsOf = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ׳'"״.,!?&’]/g, '')
    .split(/[\s\-־()/]+/)
    .filter(Boolean);

/** Songs for the guess box: every typed word starts a word of the title or the performer; best title match first. */
export function searchSongs(lang: Lang, text: string, exclude: readonly string[], limit = 6): Song[] {
  const typed = wordsOf(text);
  if (!typed.length) return [];
  const whole = typed.join('');
  const score = (s: Song): number => {
    const title = wordsOf(s.title), artist = [...wordsOf(s.artist), ...wordsOf(ALSO[s.artist] ?? '')];
    const joined = title.join('');
    if (joined === whole) return 5;
    if (joined.startsWith(whole)) return 4;
    if (typed.every((w) => title.some((t) => t.startsWith(w)))) return 3;
    if (typed.every((w) => [...title, ...artist].some((t) => t.startsWith(w)))) return 2;
    return joined.includes(whole) || artist.join('').includes(whole) ? 1 : 0;
  };
  return songsIn(lang)
    .filter((s) => !exclude.includes(s.id))
    .map((s) => ({ s, n: score(s) }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n)
    .slice(0, limit)
    .map((x) => x.s);
}

export { SONGS, songById, songsIn };
export type { Lang, Song };
