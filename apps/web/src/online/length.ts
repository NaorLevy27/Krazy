import type { Difficulty } from '@krazy/game-sdk';

/*
 * How long a game takes in a match. Short ones may come up in any draw; middling ones too, but
 * only in their short cut; long ones are played with a friend only when someone picks them.
 */
export type Length = 'short' | 'medium' | 'long';
const SHORT = ['trivia', 'wordle', 'nachshir', 'nachshir-en', 'connections', 'zip', 'glance', 'sequence', 'hangman', 'places', 'magnitudle', 'dartle'];
const MEDIUM = ['globle', 'worldle', 'bordle', 'pairs', 'table:pairs'];
/** A game nobody sorted counts as long, so a new one never lands in a draw by itself. */
export const lengthOf = (id: string): Length => (SHORT.includes(id) || id === 'table:hangman' || id === 'table:places' ? 'short' : MEDIUM.includes(id) ? 'medium' : 'long');
export const LENGTHS: readonly { readonly id: Length; readonly title: string; readonly line: string }[] = [
  { id: 'short', title: 'קצרים', line: 'מתאימים לקרב מהיר' },
  { id: 'medium', title: 'בינוניים', line: 'בהגרלה הם בגרסה קצרה' },
  { id: 'long', title: '⏳ ארוכים', line: 'רק בבחירה, אף פעם לא בהגרלה' },
];

/** Boards in a round of a match of two: a quick game gets more of them, so every round has something to it. */
const BOARDS: Readonly<Record<string, number>> = { bordle: 3, worldle: 3, zip: 2, hangman: 2, glance: 2, dartle: 2 };
export const boardsIn = (id: string, d: Difficulty) => Math.max(1, (BOARDS[id] ?? 1) - (d >= 4 && (BOARDS[id] ?? 1) > 2 ? 1 : 0));
/** How long a round of it lasts at most. Only a long game, which someone chose, gets more than a minute and a half. */
export const roundCap = (id: string, d: Difficulty): number => (lengthOf(id) === 'long' ? Math.max(180, Math.min(720, MINUTES_OF(id) * LEVEL[d] * 90)) : 90) * 1_000;

/** Minutes for an ordinary player at the middle level. */
const MINUTES: Readonly<Record<string, number>> = {
  sudoku: 10, crossword: 9, 'english-crossword': 8, 'escape-room': 8, nonogram: 6, 'word-search': 5, 'word-square': 5, 'magic-square': 5, 'water-sort': 4, flow: 4, loops: 4, travle: 4, 'word-ladder': 4,
  globle: 3, worldle: 2, bordle: 3, pairs: 3, 'table:pairs': 4,
  connections: 2, wordle: 2, trivia: 2, 'table:places': 7, 'table:hangman': 3,
};
const MINUTES_OF = (id: string) => MINUTES[id] ?? 5;
const LEVEL: Readonly<Record<Difficulty, number>> = { 1: 0.6, 2: 0.8, 3: 1, 4: 1.25, 5: 1.5 };
/** Tables whose rounds run by a clock of their own hardly change with the level. */
export function minutesOf(id: string, d: Difficulty, cut = false): number {
  const n = (MINUTES[id] ?? (lengthOf(id) === 'long' ? 5 : 1)) * (id.startsWith('table:') ? 1 : LEVEL[d]);
  return Math.max(1, Math.round(cut ? Math.min(n, 2) : n));
}
export const minutesText = (n: number) => (n === 1 ? 'כדקה' : `כ־${n} דק׳`);
/** A whole series: every round played, and the breaks between them. */
export const seriesMinutes = (games: readonly string[], d: Difficulty) => Math.max(1, Math.round(games.reduce((n, g) => n + (lengthOf(g) === 'long' ? minutesOf(g, d) : 1.1), 0) + (games.length - 1) * 0.15));
/** By draw nothing is long. */
export const drawMinutes = (rounds: number, d: Difficulty) => seriesMinutes(Array.from({ length: rounds }, () => 'wordle'), d);
/** A room of up to four, where a slow player may still be given a while. */
export const roomMinutes = (rounds: number, d: Difficulty, games: readonly string[] = []) => (games.length ? Math.round(games.reduce((n, g) => n + minutesOf(g, d), 0) + (games.length - 1) * 0.3) : Math.round(rounds * (d >= 4 ? 2.3 : 1.8)));
