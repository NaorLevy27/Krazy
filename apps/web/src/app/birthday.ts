import { giftCity, type CityGift } from '../online/city';
import { gx, isBirthday } from './settings';

/** The town's gift on her birthday, in wood and stone, once a year. Null when it isn't today, or was given. */
export async function grantBirthday(d = new Date()): Promise<CityGift | null> {
  return isBirthday(undefined, d) ? giftCity('birthday') : null;
}

/** What the residents shout on the day. {name} is her name, or nothing. */
export const BIRTHDAY_LINES = [
  'מזל טוב{name}! 🎂',
  'יום הולדת שמח{name}! 🎉',
  'עד מאה ועשרים{name}!',
  'הכנו לך עוגה בבית הקפה 🍰',
  'מזל טוב! כל העיירה חוגגת היום',
  'שתהיה לך שנה מלאה בפאזלים פתורים',
  'הבאנו בלונים! 🎈',
  'היום רק [את חוגגת|אתה חוגג], אנחנו מוחאים כפיים 👏',
  'שנה של אושר, אהבה ותשחצים קלים',
  'מי [בת|בן] יום הולדת? [את|אתה]! 🥳',
  '[תעצמי עיניים ותבקשי|תעצום עיניים ותבקש] משאלה ✨',
  'מזל טוב מכל השכנים!',
];

export const birthdayLine = (name: string, rand: () => number) =>
  gx(BIRTHDAY_LINES[Math.floor(rand() * BIRTHDAY_LINES.length)]!.replace('{name}', name ? `, ${name}` : ''));
