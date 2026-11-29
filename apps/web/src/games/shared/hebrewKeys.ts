import { normalize } from '@krazy/lexicon';

/**
 * The Israeli keyboard, left to right exactly as on a phone or a computer, final letters in
 * their usual places. Rows must be laid out left to right (dir="ltr").
 */
export const HEBREW_ROWS: readonly (readonly string[])[] = [
  ['ק', 'ר', 'א', 'ט', 'ו', 'ן', 'ם', 'פ'],
  ['ש', 'ד', 'ג', 'כ', 'ע', 'י', 'ח', 'ל', 'ך', 'ף'],
  ['ז', 'ס', 'ב', 'ה', 'נ', 'מ', 'צ', 'ת', 'ץ'],
];

/** Rows with the control keys: delete at the end of the top row, confirm at the start of the bottom one. */
export function keyRows(withEnter = false): string[][] {
  const [top, middle, bottom] = HEBREW_ROWS;
  return [[...top!, 'back'], [...middle!], withEnter ? ['enter', ...bottom!] : [...bottom!]];
}

/** What a key types: final letters count as their regular form. */
export const keyValue = (key: string) => (key === 'back' || key === 'enter' ? key : normalize(key));
