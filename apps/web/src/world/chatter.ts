import { birthdayLine } from '../app/birthday';
import { CITY_LINES } from '../app/personal';
import { gx } from '../app/settings';

/*
 * What the residents say. Lines react to the city and to her day: what's built, the time,
 * the day's puzzles, the streak, the stars in the bank. Addressed to her (את).
 */

export interface ChatterContext {
  readonly hour: number;
  readonly population: number;
  readonly owned: ReadonlySet<string>;
  readonly districts: number;
  readonly stars: number;
  readonly nextLandPrice: number | null;
  readonly streak: number;
  readonly dailyLeft: number;
  /** Today is her birthday: the town says little else. */
  readonly birthday?: boolean;
  readonly name?: string;
}

const NAMES = ['נועה', 'יובל', 'מאיה', 'איתי', 'שירה', 'עומר', 'תמר', 'רון', 'ליה', 'אורי', 'הדס', 'גיל', 'יעל', 'עידו', 'רוני', 'אלון'];

const ALWAYS = [
  'ראש העיר! איזה כבוד לפגוש אותך ברחוב',
  'שלום ראש העיר, העיר נראית נהדר השבוע',
  '[גברתי|אדוני] ראש העיר, יש לי רעיון לספסל חדש',
  'הצבעתי לך בבחירות, ואני לא מתחרט',
  'ראש העיר [בעצמה|בעצמו] פה! מישהו מצלם?',
  'איזה יום יפה לטייל',
  'מישהו ראה את החתול שלי?',
  'שמעתי שעוד מעט נפתחת פה שכונה חדשה',
  'הייתי פותר עוד תשחץ, אבל הקפה נגמר',
  'אני גר פה רק שבוע וכבר התאהבתי בעיר',
  'מי [בנתה|בנה] את העיר הזאת? כל הכבוד [לה|לו]',
  'אפשר עוד ספסל פה? הרגליים עייפות',
  'אני מתאמנת לטורניר זוגות',
  'ראיתי מישהו פותר סודוקו בשתי דקות!',
  '[תגידי|תגיד], ״גוזר שיער או שומר סיפור״, שלוש אותיות. מה זה?',
  'יש לך שנייה? אני תקוע בסולם מילים',
  'הוורדל של היום היה קשה, לא?',
  'אני הולך לגלות את חדר הבריחה החדש',
  'בעיר הזאת אף פעם לא משעמם',
  'חייבים עוד פנס ברחוב הזה',
  'שמעת? בגלובל של היום כמעט ניחשתי בראשון',
];

/** A resident's name, fixed per walker so the same person keeps the same name. */
export const nameOf = (index: number) => NAMES[index % NAMES.length]!;

export function lineFor(ctx: ChatterContext, rand: () => number): string {
  return gx(pickLine(ctx, rand));
}

function pickLine(ctx: ChatterContext, rand: () => number): string {
  if (ctx.birthday && rand() < 0.85) return birthdayLine(ctx.name ?? '', rand);
  if (CITY_LINES.length && rand() < 0.22) return CITY_LINES[Math.floor(rand() * CITY_LINES.length)]!;
  const lines: string[] = [...ALWAYS];
  const has = (id: string) => ctx.owned.has(id);
  const h = ctx.hour;
  if (h >= 5 && h < 11) lines.push('בוקר טוב! כבר פתרת את התשחץ של היום?', 'בוקר! [מתחילה|מתחיל] את היום עם פאזל?');
  else if (h >= 18 && h < 23) lines.push('ערב נעים. עוד שלב אחד לפני שינה?', 'השקיעה מהרחוב הזה מושלמת');
  else if (h >= 23 || h < 5) lines.push('עוד [ערה|ער]? גם אני. עוד שלב אחד ודי', 'כולם ישנים, רק אנחנו פה');
  if (ctx.dailyLeft > 0) lines.push(`נשארו לך עוד ${ctx.dailyLeft} אתגרים להיום`, 'האתגר היומי מחכה לך');
  else lines.push('סיימת את כל אתגרי היום? [אלופה|אלוף]!', 'שמעתי שסיימת את כל האתגר של היום 👏');
  if (ctx.streak >= 3) lines.push(`${ctx.streak} ימים ברצף! לא עוצרים עכשיו`);
  if (ctx.nextLandPrice !== null && ctx.stars >= ctx.nextLandPrice) lines.push('יש לך מספיק כוכבים לשכונה חדשה 👀', 'פותחים שכונה? אני כבר אורז');
  if (ctx.population > 0) lines.push(`ידעת שגרים פה כבר ${ctx.population} תושבים?`);
  if (ctx.population >= 30) lines.push('העיר גדלה, צריך עוד בתים');
  if (ctx.districts >= 3) lines.push('הלכתי לאיבוד בין כל השכונות');
  if (has('cafe')) lines.push('הקפה פה הכי טוב בעולם הקטן', 'נפגשים בבית הקפה?');
  if (has('bakery')) lines.push('איזה ריח של קרואסונים מהמאפייה');
  if (has('library')) lines.push('לקחתי ספר מהספרייה ועוד לא החזרתי 🤫');
  if (has('fountain')) lines.push('זרקתי מטבע למזרקה וביקשתי משאלה');
  if (has('ice-cream')) lines.push('גלידת תות או וניל? למה לא שתיהן');
  if (has('flower-shop')) lines.push('קניתי זר פרחים למישהי מיוחדת');
  if (has('lighthouse')) lines.push('בלילה המגדלור מאיר את כל החוף');
  if (has('beach-house')) lines.push('עוברים לגור ליד הים!');
  if (has('clock-tower')) lines.push('מגדל השעון אומר שהגיע זמן לפאזל');
  if (has('tree-house')) lines.push('מישהו מכיר את הסיסמה לבית העץ?');
  if (has('hill-house')) lines.push('ראית את הבית על הגבעה? מדהים');
  return lines[Math.floor(rand() * lines.length)]!;
}

type Chat = readonly string[];
/** Two residents stop for a word: lines in turn, the first speaker's first. */
const CHATS: readonly Chat[] = [
  ['שמעת? משפחה חדשה עוברת לגור פה', 'סוף סוף! נכין להם עוגה'],
  ['איך הולך עם התשחץ?', 'תקועים על שבע למטה כבר שעה'],
  ['באיזו קומה אתם גרים?', 'בינתיים בצריף. מחכים לדופלקס'],
  ['המנסרה עובדת כל הלילה', 'חשבתי שזה השכן נוחר'],
  ['ראית מה בונים שם?', 'אומרים שזה הולך להיות מגדל', 'מגדל! אצלנו!'],
  ['כמה טעויות היו לך היום בקשרים?', 'בוא נדבר על מזג האוויר'],
  ['הכלב שלי פתר סודוקו', 'קל או קשה?'],
  ['מי זה שר כל בוקר?', 'זה הפועל. הוא אוהב פטיש'],
  ['נפגשים בכיכר?', 'חמש דקות ואני שם'],
  ['יש לך סוכר?', 'יש לי אבן ועץ. זה מה שיש'],
  ['מה דעתך על החומה החדשה?', 'יפה, אבל איפה הדלת?'],
  ['בעיר הזאת גדלים מהר', 'אתמול היו פה רק עצים'],
];
/** The mayor speaks first. */
const MAYOR: readonly Chat[] = [
  ['מה שלומכם היום?', 'מצוין, ראש העיר!'],
  ['איך השכונה?', 'שקטה ויפה. חסר רק ספסל'],
  ['בונים בשבילכם', 'רואים! כל הכבוד'],
  ['פתרתם משהו היום?', 'שלושה פאזלים, ראש העיר', 'ככה אוהבים לשמוע'],
  ['צריכים משהו?', 'עוד דירות, אם אפשר'],
  ['איזו עיר, אה?', 'הכי יפה שיש'],
];
/** Someone stops the mayor. */
const TO_MAYOR: readonly Chat[] = [
  ['ראש העיר! תמונה ביחד?', 'בכיף'],
  ['ראש העיר, מתי בונים פה מגדל?', 'כשיהיו מספיק כוכבים'],
  ['אח שלי רוצה לעבור לגור פה', 'שיבוא! בונים לו בית'],
  ['ראש העיר, הבגדים שלך!', 'מחבילת הפתעה'],
  ['תודה על הבית החדש', 'שיהיה בשעה טובה'],
];

export function chatFor(ctx: ChatterContext, kind: 'any' | 'mayor' | 'toMayor', rand: () => number): Chat {
  if (ctx.birthday && kind === 'toMayor') return [birthdayLine(ctx.name ?? '', rand), 'תודה רבה! 💛'];
  const all = kind === 'mayor' ? MAYOR : kind === 'toMayor' ? TO_MAYOR : CHATS;
  return all[Math.floor(rand() * all.length)]!;
}
