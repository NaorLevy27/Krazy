import { store } from './store';
import { gx, isBirthday } from './settings';

/** Stars the town gives on her birthday, once a year. */
export const BIRTHDAY_STARS = 50;

/** Pays the birthday gift if today is the day and it wasn't paid this year. Returns the stars paid. */
export async function grantBirthday(d = new Date()): Promise<number> {
  if (!isBirthday(undefined, d)) return 0;
  const id = `bday:${d.getFullYear()}`;
  if ((await store.bonuses()).some((b) => b.id === id)) return 0;
  await store.addBonus({ id, stars: BIRTHDAY_STARS, at: Date.now(), reason: 'birthday' });
  return BIRTHDAY_STARS;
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
