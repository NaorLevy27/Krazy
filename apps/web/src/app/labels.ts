import type { Difficulty, GameCategory } from '@krazy/game-sdk';

export const CATEGORY_LABEL: Record<GameCategory, string> = {
  challenges: 'אתגרים',
  geography: 'גאוגרפיה',
  logic: 'לוגיקה',
  spatial: 'מרחב',
  words: 'מילים',
  numbers: 'מספרים',
  memory: 'זיכרון וקשב',
};

export const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  1: 'קליל',
  2: 'רגוע',
  3: 'מאתגר',
  4: 'קשה',
  5: 'Krazy',
};

export const hebrewDate = (date = new Date()) =>
  new Intl.DateTimeFormat('he-IL', { weekday: 'long', day: 'numeric', month: 'long' }).format(date);

/** One, or many: `countOf(1, 'תושב אחד', 'תושבים')`. */
export const countOf = (n: number, one: string, many: string) => (n === 1 ? one : `${n} ${many}`);

/** "לזהב", but "ל־Krazy": a name in Latin letters takes a hyphen. */
export const toName = (name: string) => (/^[A-Za-z]/.test(name) ? `ל־${name}` : `ל${name}`);
