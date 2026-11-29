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
  maya: { id: 'maya', name: 'מאיה', role: 'ראש העיר', emoji: '👩‍💼', color: '#F6DFE0', near: 'clock-tower', hello: ['העיר נראית נהדר. יש לי כמה רעיונות לפרויקטים', 'כל פאזל [שאת פותרת|שאתה פותר] זה עוד לבנה בעיר הזאת'] },
  alon: { id: 'alon', name: 'אלון', role: 'האדריכל', emoji: '👷', color: '#E7EFE3', near: 'library', hello: ['כל בניין יכול לעלות עד חמישה שלבים. [בואי|בוא] נשדרג משהו', 'גדר לבנה, דגל, ואז זהב. ככה בונים עיר יפה'] },
  max: { id: 'max', name: 'מקס', role: 'בעל מכון המשחקים', emoji: '🕹️', color: '#E2ECF2', near: 'arcade', hello: ['משחק קצר? יש לי בדיוק את הדבר', 'שמעתי שיש לך שיא חדש. [בואי|בוא] נראה'] },
  leo: { id: 'leo', name: 'ליאו', role: 'האספן', emoji: '🧐', color: '#F3EAD9', near: 'museum', hello: ['אני אוסף הכול. חסר לך רק פריט אחד באוסף', 'פריטים נדירים מופיעים לפעמים בסיבוב היומי'] },
  lily: { id: 'lily', name: 'לילי', role: 'הגננת', emoji: '🌷', color: '#EAF3E4', near: 'greenhouse', hello: ['הגן צריך עוד קצת ירוק', 'שתלתי פרחים חדשים ליד הספסל'] },
};

export const NPC_ORDER: readonly NpcId[] = ['maya', 'alon', 'max', 'leo', 'lily'];
