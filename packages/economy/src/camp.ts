import { createRng } from '@krazy/game-sdk';
import { krazykAt, readKrazyk, type KMood } from './krazyks';

/*
 * The camp: small games to play together, and shows where everyone gets a ribbon. Nobody loses
 * here, nothing is ranked, and nothing that comes of it is worth anything on a board. What it
 * gives is a day of closeness, and ribbons for the shelf.
 */
export type CampGameId = 'rope' | 'catch' | 'dance' | 'race' | 'draw';
export interface CampGame {
  readonly id: CampGameId;
  readonly name: string;
  readonly icon: string;
  readonly how: string;
}
export const CAMP_GAMES: readonly CampGame[] = [
  { id: 'rope', name: 'קפיצה בחבל', icon: '🪢', how: 'לוחצים כשהחבל מגיע לרגליים' },
  { id: 'catch', name: 'תפוס פרי', icon: '🍓', how: 'גוררים לצדדים ותופסים מה שנופל' },
  { id: 'dance', name: 'ריקוד לפי קצב', icon: '🎵', how: 'לוחצים על הצבע כשהתו מגיע לקו' },
  { id: 'race', name: 'מירוץ', icon: '🏁', how: 'מחזיקים כדי לרוץ, ומשחררים רגע כדי לנשום' },
  { id: 'draw', name: 'ציור', icon: '🎨', how: 'הקרייזיק מדגמן, ומציירים אותו איך שבא' },
];
/** What each temper is good at. It never makes a game easier: it makes that day together count twice. */
const GOOD_AT: Readonly<Record<KMood, CampGameId>> = { hyper: 'rope', prankster: 'rope', grumpy: 'race', brainy: 'race', hungry: 'catch', shy: 'catch', proud: 'dance', dreamy: 'dance', sleepy: 'draw' };
export const talentOf = (key: string): CampGameId => {
  const k = readKrazyk(key);
  return k ? GOOD_AT[krazykAt(k.series, k.i).mood] : 'draw';
};
/** One for a day at the camp, and one more for the thing it loves. Both phones write the same. */
export const campItem = (key: string, day: string, loved = false) => `camp:${key}:${day}${loved ? ':love' : ''}`;

/* ---------- ribbons ---------- */

export const RIBBON_COLORS = { rose: '#ff5ca8', gold: '#ffd23f', rainbow: '#b06bff', orange: '#ff8a3d', green: '#5fd38d', blue: '#5ce1e6' } as const;
export type RibbonColor = keyof typeof RIBBON_COLORS;
/** Of a game, by how it went. All three are something to hang up. */
export const PLAY_RIBBONS: readonly { readonly color: RibbonColor; readonly name: string }[] = [
  { color: 'rose', name: 'סרט הכיף' },
  { color: 'gold', name: 'סרט הניצוץ' },
  { color: 'rainbow', name: 'סרט הקסם' },
];
export type Style = 'shiny' | 'funny' | 'cozy' | 'wild' | 'dreamy';
export const STYLES: Readonly<Record<Style, { readonly name: string; readonly color: RibbonColor; readonly says: readonly string[] }>> = {
  shiny: { name: 'הכי נוצץ', color: 'gold', says: ['הייתי צריך משקפי שמש', 'הבמה נדלקה לבד', 'גם המנורות מקנאות'] },
  funny: { name: 'הכי מצחיק', color: 'rose', says: ['צחקתי עד שנפל לי הכובע', 'שוב! מההתחלה!', 'מי הרשה להיות כזה מצחיק?'] },
  cozy: { name: 'הכי נעים', color: 'orange', says: ['בא לי להתכרבל עם זה', 'חם בלב, גם בלי מדורה', 'אפשר לישון פה?'] },
  wild: { name: 'הכי פרוע', color: 'green', says: ['לא הבנתי כלום. מושלם', 'השיח עדיין רועד', 'אומץ! הרבה אומץ!'] },
  dreamy: { name: 'הכי חלומי', color: 'blue', says: ['ריחפתי לרגע', 'זה היה כמו ענן עם רעיונות', 'שקט… עוד קצת'] },
};
export const STYLE_IDS = Object.keys(STYLES) as readonly Style[];

/** `what`: a game or a show; `grade`: how a game went, 0 to 2, or the style of a show. One of each for each Krazyk. */
export const ribbonItem = (what: string, key: string, grade: number | Style) => `ribbon:${what}:${key}:${grade}`;
export interface Ribbon {
  readonly id: string;
  readonly what: string;
  readonly key: string;
  readonly color: RibbonColor;
  readonly name: string;
  readonly from: string;
  readonly icon: string;
  readonly at: number;
}
export function ribbonsOf(purchases: readonly { readonly itemId: string; readonly at: number }[]): readonly Ribbon[] {
  const out = new Map<string, Ribbon>();
  for (const { itemId, at } of purchases) {
    if (!itemId.startsWith('ribbon:') || out.has(itemId)) continue;
    const [, what = '', series, i, grade = ''] = itemId.split(':'), key = `${series}:${i}`, game = CAMP_GAMES.find((g) => g.id === what), show = SHOWS.find((s) => s.id === what);
    if (!readKrazyk(key)) continue;
    const r = game ? PLAY_RIBBONS[Number(grade)] : show && Object.hasOwn(STYLES, grade) ? STYLES[grade as Style] : undefined;
    if (r) out.set(itemId, { id: itemId, what, key, color: r.color, name: r.name, from: (game ?? show)!.name, icon: (game ?? show)!.icon, at });
  }
  return [...out.values()].sort((a, b) => b.at - a.at);
}

/* ---------- shows ---------- */

export type ShowId = 'fashion' | 'moves' | 'snack' | 'photo';
export interface ShowPick {
  readonly id: string;
  readonly name: string;
  readonly style: Style;
}
export interface Show {
  readonly id: ShowId;
  readonly name: string;
  readonly icon: string;
  readonly line: string;
  readonly steps: readonly { readonly ask: string; readonly picks: readonly ShowPick[] }[];
}
const pick = (id: string, name: string, style: Style): ShowPick => ({ id, name, style });
export const SHOWS: readonly Show[] = [
  { id: 'fashion', name: 'תצוגת אופנה', icon: '👒', line: 'שלושה פריטים, מסלול אחד', steps: [
    { ask: 'מה על הראש?', picks: [pick('👑', 'כתר', 'shiny'), pick('🎩', 'מגבעת', 'funny'), pick('🧢', 'כובע', 'cozy'), pick('🌵', 'קקטוס', 'wild'), pick('🌸', 'פרח', 'dreamy')] },
    { ask: 'ועל העיניים?', picks: [pick('🕶️', 'משקפי כוכבים', 'shiny'), pick('🥸', 'שפם מודבק', 'funny'), pick('👓', 'משקפי קריאה', 'cozy'), pick('🥽', 'משקפת', 'wild'), pick('⭐', 'נצנצים', 'dreamy')] },
    { ask: 'ומה ביד?', picks: [pick('💎', 'יהלום', 'shiny'), pick('🍌', 'בננה', 'funny'), pick('☕', 'כוס שוקו', 'cozy'), pick('🎸', 'גיטרה', 'wild'), pick('🎈', 'בלון', 'dreamy')] },
  ] },
  { id: 'moves', name: 'במת הריקוד', icon: '🪩', line: 'שלושה צעדים, ריקוד שלם', steps: [
    { ask: 'איך פותחים?', picks: [pick('show', 'סיבוב זרקור', 'shiny'), pick('double', 'קפיצה כפולה', 'funny'), pick('sway', 'נדנוד', 'cozy'), pick('shake', 'רעידה', 'wild'), pick('glow', 'זריחה', 'dreamy')] },
    { ask: 'מה באמצע?', picks: [pick('disco', 'דיסקו', 'shiny'), pick('chomp', 'ביס באוויר', 'funny'), pick('nod', 'הנהון', 'cozy'), pick('zigzag', 'זיגזג', 'wild'), pick('melt', 'המסה', 'dreamy')] },
    { ask: 'ואיך מסיימים?', picks: [pick('pose', 'פוזה', 'shiny'), pick('flip', 'סלטה', 'funny'), pick('nap', 'שנ״צ', 'cozy'), pick('burst', 'פיצוץ', 'wild'), pick('grow', 'התעלות', 'dreamy')] },
  ] },
  { id: 'snack', name: 'בישול חטיף', icon: '🍳', line: 'שלושה מרכיבים, סיר אחד', steps: [
    { ask: 'מה הבסיס?', picks: [pick('🧁', 'קאפקייק', 'shiny'), pick('🥨', 'בייגלה', 'funny'), pick('🥞', 'פנקייק', 'cozy'), pick('🌮', 'טאקו', 'wild'), pick('🍦', 'גלידה', 'dreamy')] },
    { ask: 'מה שמים מעל?', picks: [pick('🍯', 'דבש זהב', 'shiny'), pick('🥒', 'מלפפון חמוץ', 'funny'), pick('🧈', 'חמאה', 'cozy'), pick('🌶️', 'צ׳ילי', 'wild'), pick('🫐', 'אוכמניות', 'dreamy')] },
    { ask: 'ומה מפזרים?', picks: [pick('✨', 'אבקת זהב', 'shiny'), pick('🍿', 'פופקורן', 'funny'), pick('🍫', 'שוקולד', 'cozy'), pick('🧄', 'שום', 'wild'), pick('☁️', 'ענן סוכר', 'dreamy')] },
  ] },
  { id: 'photo', name: 'צילום', icon: '📷', line: 'רקע, פוזה ומסגרת', steps: [
    { ask: 'איפה מצלמים?', picks: [pick('gold', 'אולם זהב', 'shiny'), pick('candy', 'חנות ממתקים', 'funny'), pick('camp', 'ליד המדורה', 'cozy'), pick('jungle', 'ג׳ונגל', 'wild'), pick('sky', 'בין עננים', 'dreamy')] },
    { ask: 'באיזו פוזה?', picks: [pick('happy', 'חיוך של כוכב', 'shiny'), pick('wow', 'הפתעה', 'funny'), pick('blink', 'עיניים עצומות', 'cozy'), pick('left', 'מבט הצידה', 'wild'), pick('right', 'מבט לאופק', 'dreamy')] },
    { ask: 'ואיזו מסגרת?', picks: [pick('🌟', 'כוכבים', 'shiny'), pick('🤪', 'פרצופים', 'funny'), pick('🧡', 'לבבות', 'cozy'), pick('🔥', 'אש', 'wild'), pick('🌙', 'ירח', 'dreamy')] },
  ] },
];
/** The style that comes up most among the picks; between equals, the last one said. */
export function styleOf(picks: readonly ShowPick[]): Style {
  const n = (s: Style) => picks.filter((p) => p.style === s).length, best = Math.max(...STYLE_IDS.map(n));
  return [...picks].reverse().find((p) => n(p.style) === best)?.style ?? 'cozy';
}
/** What the two others on the stage did. Each gets a title nobody else there got. */
export function othersAt(show: Show, mine: Style, seed: string, n = 2): readonly { readonly picks: readonly ShowPick[]; readonly style: Style }[] {
  const rng = createRng(`show:${seed}`), left = rng.shuffle(STYLE_IDS.filter((s) => s !== mine));
  return left.slice(0, n).map((style) => ({ style, picks: show.steps.map((s) => s.picks.find((p) => p.style === style)!) }));
}
