import type { Difficulty } from '@krazy/game-sdk';
import { TOURER_FROM } from './claw';
import { STORY_SERIES } from './krazyks';
import type { TourPrize, TourResult } from './tour';

/*
 * The journey: a story in six chapters of ten stations. A station is one game, at a level, with a
 * goal. Inside a chapter they open one after another; a chapter opens with a level of heat, and
 * after the one before it. Failing never blocks: another board, and after two tries a way round
 * for coins. It is read from the games that were played, so only prizes and skips are written down.
 */
export type StoryGoal = 'solve' | 'two' | 'three' | 'clean';
export interface StoryStation {
  readonly game: string;
  readonly level: Difficulty;
  readonly goal: StoryGoal;
}
export interface StoryChapter {
  readonly name: string;
  /** The level of heat it opens at. */
  readonly heat: number;
  /** Told by the one who comes along, and joins the shelf at the end. */
  readonly intro: readonly string[];
  readonly outro: string;
  readonly stations: readonly StoryStation[];
}
const way = (s: string): readonly StoryStation[] =>
  s.split(' ').map((x) => {
    const [game, how] = x.split('/') as [string, string];
    return { game, level: Number(how[0]) as Difficulty, goal: ({ s: 'solve', 2: 'two', 3: 'three', c: 'clean' } as const)[how[1] as 's' | '2' | '3' | 'c'] };
  });
export const STORY: readonly StoryChapter[] = [
  {
    name: 'הכניסה',
    heat: 1,
    intro: ['ערב אחד האולם לא נדלק. לא השלט, לא המנוף, אפילו לא המנורה הקטנה במקרר.', 'נורית, נורה עם המון ביטחון, טוענת שהיא יודעת מה קרה. היא לא.', 'אבל דבר אחד היא יודעת: כל חידה שנפתרת מדליקה נורה.'],
    outro: 'הכניסה מוארת! על הרצפה מתגלים עקבות קטנים, דביקים מסוכר. הם נעלמים מאחורי המנוף.',
    stations: way('zip/1s wordle/1s pairs/1s sudoku/1s worldle/1s word-search/1s flow/12 trivia/1s connections/12 crossword/1s'),
  },
  {
    name: 'מאחורי המנוף',
    heat: 5,
    intro: ['מאחורי המנוף יש ערמה של כבלים. אחד מהם זז.', 'זה כבלון. הוא מחובר להכול, חוץ מלחשמל.', 'הוא ראה מישהו עובר כאן בלילה עם שק על הגב, ומשהו בשק צלצל.'],
    outro: 'מהשק נשאר שובל: מטבע, מטבע, סוכרייה, מטבע. השובל יורד במדרגות.',
    stations: way('loops/1s hangman/2s nonogram/1s globle/2s glance/2s word-ladder/12 water-sort/2s magnitudle/2s wordle/22 travle/2s'),
  },
  {
    name: 'המרתף',
    heat: 10,
    intro: ['במרתף חם, חשוך, ומישהו שורק.', 'פיוזי שומר על ארון החשמל. הוא נשרף פעמיים ביום ולא לוקח ללב.', 'כל הנורות בארון חסרות, ובמקומן פתק: ״לקחתי רק לרגע״.'],
    outro: 'פיוזי מזהה את כתב היד. ככה כותבים רק באגף הניאון.',
    stations: way('zip/22 sequence/2s sudoku/22 bordle/2s nachshir/2s magic-square/2s places/2s flow/2c connections/22 crossword/22'),
  },
  {
    name: 'אגף הניאון',
    heat: 16,
    intro: ['באגף הניאון כבוי הכול, חוץ משלט אחד: ״פתוח. סגור. תלוי״.', 'חלודי, הרובוט שבנה את המכונות הראשונות, חורק שלום.', '״אף אחד לא גנב את הנורות״, הוא אומר. ״מישהו אוסף אותן. למעלה.״'],
    outro: 'חלודי מושך ידית שאיש לא משך עשרים שנה. סולם יורד מהתקרה, והוא מוביל אל הגג.',
    stations: way('loops/32 word-square/2s dartle/3s pairs/32 worldle/3s wordle/32 nonogram/2c trivia/3s water-sort/32 escape-room/2s'),
  },
  {
    name: 'הגג',
    heat: 26,
    intro: ['על הגג יש רוח, אנטנה, וקול שחוזר על הכול באיחור קל.', 'זה הדהוד. הדהוד. הוא עונה רק כששואלים פעמיים.', 'רחוק, בקצה הגג, נוצצת ערמה של אור.'],
    outro: 'מקרוב רואים שזו לא ערמה. זה כוכב ענק מנורות, וכמעט גמור.',
    stations: way('zip/32 globle/3s word-ladder/3s sudoku/32 glance/32 travle/3s magnitudle/3s hangman/3c connections/32 crossword/32'),
  },
  {
    name: 'חדר הבקרה',
    heat: 38,
    intro: ['ליד הכוכב יושב מדליק האורות, הקרייזיק הכי ותיק באולם.', '״רציתי שיראו אותנו גם מרחוק״, הוא לוחש. ״ונגמרו לי הידיים.״', 'נשארו עשר נורות אחרונות. מחברים אותן יחד.'],
    outro: 'הכוכב נדלק, ואיתו כל האולם. מרחוק זה נראה כמו הזמנה: בואו לשחק.',
    stations: way('flow/4s bordle/3s sequence/32 nachshir/3s magic-square/3s loops/42 word-square/3s nonogram/32 wordle/42 crossword/4s'),
  },
];
export const STATIONS = 10;
export const chapterFriend = (chapter: number) => `${STORY_SERIES}:${TOURER_FROM + chapter}`;
/** A player well past a chapter's own level gets it a little harder. */
export const LEVELS_AHEAD = 15;
export const stationLevel = (chapter: number, station: number, heatLevel: number): Difficulty => Math.min(5, STORY[chapter]!.stations[station]!.level + (heatLevel >= STORY[chapter]!.heat + LEVELS_AHEAD ? 1 : 0)) as Difficulty;

/* ---------- ids ---------- */

export const storySeed = (chapter: number, station: number, level: Difficulty, variant: number) => `story:${chapter}:${station}:${level}:${variant}`;
export function readStory(seed: string): { readonly chapter: number; readonly station: number; readonly level: Difficulty; readonly variant: number } | null {
  const m = /^story:(\d):(\d):([1-5]):(\d+)$/.exec(seed);
  return m && STORY[Number(m[1])]?.stations[Number(m[2])] ? { chapter: Number(m[1]), station: Number(m[2]), level: Number(m[3]) as Difficulty, variant: Number(m[4]) } : null;
}
export const storyBonus = (chapter: number, station: number) => `story:${chapter}:${station}`;
export const skipItem = (chapter: number, station: number) => `storyskip:${chapter}:${station}`;
export const TRIES = 2, SKIP_PRICE = 1_000;

/* ---------- prizes ---------- */

/** One prize a station; the last brings the chapter's companion. */
export function storyPrizes(chapter: number, station: number): readonly TourPrize[] {
  if (station === STATIONS - 1) return [{ kind: 'krazyk', id: chapterFriend(chapter) }, { kind: 'coins', n: 1_500 + 500 * chapter }];
  if (station === 4) return [{ kind: 'capsule', rarity: chapter < 3 ? 'rare' : 'epic' }];
  if (station === 2 || station === 7) return [{ kind: 'coins', n: 400 + 125 * chapter }];
  return [{ kind: 'coins', n: 300 + 100 * chapter }];
}

/* ---------- where a player stands ---------- */

export const reached = (goal: StoryGoal, r: Pick<TourResult, 'rating' | 'result'>): boolean =>
  r.result.solved && (goal === 'solve' || (goal === 'clean' ? !r.result.hintsUsed : (r.rating ?? 0) >= (goal === 'two' ? 2 : 3)));

export interface StoryState {
  /** Stations passed, by chapter; a skipped one counts. */
  readonly passed: readonly number[];
  readonly skipped: ReadonlySet<string>;
  /** Finished without the goal, at the station that is open now. */
  readonly tries: number;
  /** The one to play now; null when the next chapter still waits for heat, and at the end of it all. */
  readonly next: { readonly chapter: number; readonly station: number } | null;
  /** The chapter that waits for heat, when that is what is missing. */
  readonly waits: number | null;
  readonly over: boolean;
  /** Stations won whose prize was not given yet. */
  readonly owed: readonly { readonly chapter: number; readonly station: number }[];
}
export function storyState(results: readonly TourResult[], skipped: ReadonlySet<string>, paid: { has(id: string): boolean }, heatLevel: number): StoryState {
  const won = new Set<string>(), failed = new Map<string, number>();
  for (const r of results) {
    const s = r.seed.startsWith('story:') ? readStory(r.seed) : null;
    if (!s) continue;
    const at = STORY[s.chapter]!.stations[s.station]!, key = storyBonus(s.chapter, s.station);
    if (r.gameId === at.game && reached(at.goal, r)) won.add(key);
    else failed.set(key, (failed.get(key) ?? 0) + 1);
  }
  const owed: { chapter: number; station: number }[] = [];
  const passed = STORY.map((c, chapter) => {
    let n = 0;
    while (n < c.stations.length && (won.has(storyBonus(chapter, n)) || paid.has(storyBonus(chapter, n)) || skipped.has(skipItem(chapter, n)))) {
      if (won.has(storyBonus(chapter, n)) && !paid.has(storyBonus(chapter, n))) owed.push({ chapter, station: n });
      n++;
    }
    return n;
  });
  const chapter = passed.findIndex((n) => n < STATIONS), over = chapter < 0;
  // One that was begun stays open, whatever happens to the numbers.
  const open = !over && (passed[chapter]! > 0 || heatLevel >= STORY[chapter]!.heat);
  return { passed, skipped, over, owed, next: open ? { chapter, station: passed[chapter]! } : null, waits: over || open ? null : chapter, tries: open ? (failed.get(storyBonus(chapter, passed[chapter]!)) ?? 0) : 0 };
}
