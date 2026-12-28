import type { Avatar } from '@krazy/economy';

/*
 * The town's five regulars. Each has a name, a role, a corner of the city and a voice.
 * Their lines are short and use "[feminine|masculine]" forms for the player.
 */

export type NpcId = 'maya' | 'alon' | 'max' | 'leo' | 'lily';

export interface Npc {
  readonly id: NpcId;
  readonly name: string;
  readonly role: string;
  readonly emoji: string;
  readonly color: string;
  /** Where they stand: the building they're found by, else the town's middle. */
  readonly near: string;
  readonly hello: readonly string[];
}

export const NPCS: Record<NpcId, Npc> = {
  maya: { id: 'maya', name: 'מאיה', role: 'סגנית ראש העיר', emoji: '👩‍💼', color: '#F6DFE0', near: 'clock-tower', hello: ['העיר נראית נהדר. יש לי כמה רעיונות לפרויקטים', 'כל פאזל [שאת פותרת|שאתה פותר] זה עוד לבנה בעיר הזאת'] },
  alon: { id: 'alon', name: 'אלון', role: 'האדריכל', emoji: '👷', color: '#E7EFE3', near: 'library', hello: ['כל בניין יכול לעלות עד חמישה שלבים. [בואי|בוא] נשדרג משהו', 'גדר לבנה, דגל, ואז זהב. ככה בונים עיר יפה'] },
  max: { id: 'max', name: 'מקס', role: 'בעל מכון המשחקים', emoji: '🕹️', color: '#E2ECF2', near: 'arcade', hello: ['משחק קצר? יש לי בדיוק את הדבר', 'שמעתי שיש לך שיא חדש. [בואי|בוא] נראה'] },
  leo: { id: 'leo', name: 'ליאו', role: 'האספן', emoji: '🧐', color: '#F3EAD9', near: 'museum', hello: ['אני אוסף הכול. חסר לך רק פריט אחד באוסף', 'פריטים נדירים מופיעים לפעמים בסיבוב היומי'] },
  lily: { id: 'lily', name: 'לילי', role: 'הגננת', emoji: '🌷', color: '#EAF3E4', near: 'greenhouse', hello: ['הגן צריך עוד קצת ירוק', 'שתלתי פרחים חדשים ליד הספסל'] },
};

export const NPC_ORDER: readonly NpcId[] = ['maya', 'alon', 'max', 'leo', 'lily'];

/** How each of them looks on the map, drawn with the player's own character art. */
export const NPC_LOOKS: Record<NpcId, Avatar> = {
  maya: { hair: 'bun', hairColor: '#3B2A25', skin: '#EEC6A8', top: 'tee-cream', hat: null, glasses: 'round', extra: 'scarf' },
  alon: { hair: 'short', hairColor: '#76564E', skin: '#D9A47E', top: 'overalls', hat: 'cap', glasses: null, extra: null },
  max: { hair: 'curly', hairColor: '#3B2A25', skin: '#B07A55', top: 'hoodie', hat: null, glasses: 'sun', extra: null },
  leo: { hair: 'short', hairColor: '#B5804F', skin: '#F7DCC9', top: 'stripes', hat: null, glasses: 'round', extra: 'bag' },
  lily: { hair: 'long', hairColor: '#C2564B', skin: '#F7DCC9', top: 'tee-sage', hat: 'straw', glasses: null, extra: 'flower' },
};

/** Where to look for each, in order: the first of these she has built. */
export const NPC_SPOTS: Record<NpcId, readonly string[]> = {
  maya: ['clock-tower', 'fountain', 'library', 'cafe', 'pink-house'],
  alon: ['library', 'bakery', 'cafe', 'flower-shop'],
  max: ['park-bench', 'bench', 'cafe', 'fountain', 'lamp'],
  leo: ['museum', 'library', 'statue', 'bakery'],
  lily: ['greenhouse', 'flower-bed', 'pond', 'tree', 'bush'],
};
