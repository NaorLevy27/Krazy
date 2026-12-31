/*
 * A phone opens its keyboard in the language it was left in, and a page cannot change that. So what
 * was typed on the other one's keys is read by where the keys are: "hartk" in a Hebrew game is ישראל.
 */
const EN = "wertyuiopasdfghjkl;zxcvbnm,.", HE = "'קראטוןםפשדגכעיחלךףזסבהנמצתץ";
const toHe = new Map([...EN].map((c, i) => [c, HE[i]!])), toEn = new Map([...HE].map((c, i) => [c, EN[i]!]));
/** One key, also those that are a mark in English and a letter in Hebrew: the comma is ת. */
export const heKey = (key: string): string => toHe.get(key.toLowerCase()) ?? key;
export const typedAs = (text: string, lang: 'he' | 'en'): string =>
  lang === 'he' ? (/[a-z]/i.test(text) ? [...text].map((c) => (/[\u05d0-\u05ea]/.test(c) ? c : (toHe.get(c.toLowerCase()) ?? c))).join('') : text)
  : /[\u05d0-\u05ea]/.test(text) ? [...text].map((c) => (/[a-z]/i.test(c) ? c : (toEn.get(c) ?? c))).join('') : text;
