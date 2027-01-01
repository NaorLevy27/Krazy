import { TOURER_FROM, capsulesOf, STOCK_BOXES, stockRound, type CapsuleRarity, BREW, EXTRA, LEGEND, POWDER, rarityOf, SET, SPARKS_FOR_NIGHT, type DollRarity } from './claw';

/*
 * The Krazyks: Krazy's own little monsters. Each has a body, a face, colours, a name and a
 * temper, and belongs to a series; series have a spirit, never a subject. A Krazyk is plain
 * data, put together by the painter. What a player has is read from the list of purchases alone,
 * which only ever grows, so two phones never disagree for long.
 */
export type KBody = 'blob' | 'tall' | 'wide' | 'drop' | 'egg' | 'cube' | 'bean' | 'star' | 'moon' | 'cloud' | 'cone' | 'peanut' | 'ring' | 'flame' | 'spiky' | 'puddle' | 'fluff' | 'bell' | 'pepper' | 'orb';
export type KEyes = 'one' | 'two' | 'three' | 'stalks' | 'sleepy' | 'cross' | 'wide' | 'dots' | 'googly' | 'wink' | 'many' | 'visor' | 'giant';
export type KMouth = 'smile' | 'fang' | 'teeth' | 'tongue' | 'o' | 'zig' | 'flat' | 'grin' | 'whistle' | 'tache' | 'none';
export type KTop = 'horns' | 'horn' | 'antenna' | 'sprout' | 'tuft' | 'flaps' | 'fin' | 'spikes' | 'curl' | 'bolt' | 'antlers' | 'candle' | 'crown' | 'cap' | 'drip' | 'bow' | 'stem' | 'phones' | 'tiara' | 'halo';
export type KLimbs = 'feet' | 'up' | 'down' | 'tentacles' | 'wings' | 'wheels' | 'boots' | 'tail' | 'pincers' | 'long' | 'pillow' | 'point';
export type KMark = 'spots' | 'stripes' | 'belly' | 'patch' | 'freckles' | 'stitch' | 'stars' | 'rings' | 'glass';
/** The temper a Krazyk has when it comes along to a game. */
export type KMood = 'hyper' | 'sleepy' | 'grumpy' | 'shy' | 'proud' | 'hungry' | 'dreamy' | 'prankster' | 'brainy';

/** What it does when it is tapped, or when you win together. */
export type KTrick = 'hop' | 'doze' | 'sneeze' | 'dj' | 'look' | 'dance' | 'bubbles' | 'fire' | 'lights' | 'king';
export const TRICK_LINE: Readonly<Record<KTrick, string>> = {
  hop: 'קופץ וממצמץ',
  doze: 'נרדם, ומתעורר בבהלה',
  sneeze: 'מתעטש ניצוצות',
  dj: 'מסובב תקליט, וכולם רוקדים',
  look: 'סורק את כל החדר בעין אחת',
  dance: 'רוקד',
  bubbles: 'מפריח בועות שמתפוצצות לקונפטי',
  fire: 'נושף אש',
  lights: 'מופע אורות לכולם',
  king: 'הילה, וגשם מטבעות על כל ניצחון',
};

export interface Krazyk {
  readonly name: string;
  readonly body: KBody;
  readonly c: string;
  readonly d: string;
  readonly eyes: KEyes;
  readonly mouth: KMouth;
  readonly top?: KTop;
  readonly limbs?: KLimbs;
  readonly mark?: KMark;
  readonly mood: KMood;
  /** Who this is, in one line. */
  readonly line: string;
  readonly trick?: KTrick;
}
type Row = readonly [string, KBody, string, string, KEyes, KMouth, KTop | '', KLimbs | '', KMark | '', KMood, string, KTrick?];
const all = (...rows: readonly Row[]): readonly Krazyk[] =>
  rows.map(([name, body, c, d, eyes, mouth, top, limbs, mark, mood, line, trick]) => ({ name, body, c, d, eyes, mouth, ...(top ? { top } : {}), ...(limbs ? { limbs } : {}), ...(mark ? { mark } : {}), mood, line, ...(trick ? { trick } : {}) }));

export interface Series {
  readonly id: string;
  /** "סדרה 1", or the season's. */
  readonly label: string;
  readonly name: string;
  readonly color: string;
  /** Two common, two rare, epic, wonderful; then the full set's own, and the legendary. */
  readonly krazyks: readonly Krazyk[];
}
export const SERIES: readonly Series[] = [
  { id: 's1', label: 'סדרה 1', name: 'הכוכבים', color: '#ff5ca8', krazyks: all(
    ['בובו', 'blob', '#8fb8ff', '#ffffff', 'sleepy', 'smile', 'tuft', 'pillow', 'belly', 'sleepy', 'תמיד עם כרית, ליתר ביטחון', 'doze'],
    ['פלפל', 'pepper', '#ff4a3a', '#ffd23f', 'wide', 'grin', 'stem', 'point', '', 'prankster', 'מצביע על כולם. בעיקר כשהוא אשם', 'sneeze'],
    ['דיג׳יי קרייז', 'cube', '#8a4dff', '#5ce1e6', 'visor', 'grin', 'phones', 'boots', 'stripes', 'hyper', 'לא מוריד את האוזניות. גם במקלחת', 'dj'],
    ['עין אחת', 'egg', '#ffb52e', '#fff3c0', 'giant', 'none', 'curl', 'long', 'freckles', 'brainy', 'רואה הכול. מבין חצי', 'look'],
    ['בועה', 'orb', '#a9ecff', '#ffffff', 'two', 'o', '', '', 'glass', 'dreamy', 'מלאה כוכבים, ולא לגעת חזק מדי', 'bubbles'],
    ['מלכת הניאון', 'bell', '#ff2f9e', '#5ce1e6', 'wink', 'smile', 'tiara', 'wings', 'stars', 'proud', 'האור לא נדלק. הוא מחכה לה', 'lights'],
    ['סחוג', 'bean', '#4fae3a', '#c2412d', 'cross', 'tache', 'stem', 'boots', 'freckles', 'grumpy', 'חריף, גאה, ולא מתנצל על כלום', 'fire'],
    ['קרייז המלך', 'star', '#ffc928', '#ff4fa3', 'two', 'grin', 'halo', 'wings', 'stars', 'proud', 'המטבעות יורדים כשהוא מרים גבה', 'king']) },
  { id: 's2', label: 'סדרה 2', name: 'חבורת הלילה', color: '#8f7bff', krazyks: all(
    ['נומנום', 'moon', '#ffe27a', '#fff6cf', 'sleepy', 'smile', '', '', 'freckles', 'sleepy', 'סופר כבשים ומתבלבל ב־3'],
    ['צללון', 'tall', '#4a4392', '#8f7bff', 'dots', 'none', 'antenna', 'long', '', 'shy', 'עומד מאחוריך. סליחה על ההפתעה'],
    ['פנסי', 'bell', '#2f7f8f', '#fff3a6', 'one', 'o', 'candle', 'feet', 'rings', 'dreamy', 'מדליק אור כדי לראות את החושך'],
    ['ערפילה', 'cloud', '#a9b8e8', '#ffffff', 'two', 'whistle', '', 'tail', '', 'dreamy', 'מגיעה לאט, עוזבת לאט, שוכחת למה באה'],
    ['לחשוש', 'drop', '#35307a', '#ff8fd0', 'wide', 'zig', 'flaps', 'wings', 'belly', 'shy', 'יודע סוד, ומת לספר אותו'],
    ['ירחמיאו', 'ring', '#c9b6ff', '#ffe27a', 'wink', 'fang', 'horns', 'tail', 'stars', 'prankster', 'אכל את האמצע של הירח ונשאר עגול'],
    ['חרקון', 'fluff', '#1f1a4d', '#7dffb0', 'many', 'zig', 'antlers', 'pincers', '', 'grumpy', 'הרעש שמתחת למיטה. בעיקר משתעל'],
    ['אדון חצות', 'tall', '#2a1f6b', '#ffd23f', 'three', 'tache', 'crown', 'wings', 'stars', 'brainy', 'השעון מחכה לו, ולא הפוך']) },
  { id: 's3', label: 'סדרה 3', name: 'אוכלי הכול', color: '#ff8a3d', krazyks: all(
    ['נגיסון', 'wide', '#ff8a3d', '#fff0d0', 'dots', 'teeth', '', 'feet', '', 'hungry', 'טעם את השלט. ממליץ'],
    ['פירורי', 'blob', '#d9a066', '#fff0d0', 'two', 'o', 'sprout', '', 'freckles', 'shy', 'משאיר שביל בכל מקום, וחוזר לאכול אותו'],
    ['סלורפ', 'puddle', '#7ed957', '#e5ffd0', 'stalks', 'tongue', '', '', 'spots', 'hungry', 'שותה מרק בקול. גם כשאין מרק'],
    ['קראנצ׳י', 'cone', '#ffb52e', '#c2412d', 'cross', 'fang', 'spikes', 'boots', 'stripes', 'grumpy', 'פריך מבחוץ, עצבני מבפנים'],
    ['בטנופלאי', 'egg', '#c04ad0', '#ffc7f4', 'googly', 'grin', 'drip', 'down', 'belly', 'dreamy', 'יש לו בטן נפרדת לקינוח. ועוד אחת'],
    ['בולעו', 'ring', '#ff5470', '#ffe0a0', 'three', 'none', 'horn', 'tentacles', 'spots', 'hungry', 'הפה הוא כל הגוף. חוסך זמן'],
    ['השף מפלצ׳', 'peanut', '#ffffff', '#ff5470', 'wink', 'tache', 'cap', 'pincers', '', 'proud', 'מבשל נהדר. לא שואלים ממה'],
    ['זלל הגדול', 'wide', '#7a2fd0', '#ffd23f', 'many', 'teeth', 'crown', 'long', 'belly', 'hungry', 'פעם אכל יום שלישי שלם']) },
  { id: 's4', label: 'סדרה 4', name: 'בני הביצה', color: '#5fd38d', krazyks: all(
    ['בוצי', 'puddle', '#8a6a45', '#d6b98a', 'two', 'smile', 'sprout', '', '', 'dreamy', 'התקלח פעם. לא התחבר'],
    ['גלוגלו', 'drop', '#3fb8d9', '#d0f6ff', 'wide', 'o', 'fin', '', 'freckles', 'hyper', 'מדבר רק בבועות, ובלי הפסקה'],
    ['טחבית', 'cloud', '#6f9f4a', '#d3f0a0', 'sleepy', 'flat', 'sprout', 'feet', 'spots', 'sleepy', 'צמחה כאן מעצמה, בלי לשאול'],
    ['קרפצ׳וק', 'wide', '#2fa58a', '#eaffc0', 'stalks', 'grin', '', 'long', 'belly', 'prankster', 'קופץ הכי רחוק, תמיד לכיוון הלא נכון'],
    ['סליים־סליים', 'bell', '#b6e83a', '#5a7f10', 'googly', 'tongue', 'drip', 'tentacles', '', 'hyper', 'נדבק לכולם. גם רגשית'],
    ['ביצנית', 'fluff', '#e85d9a', '#ffe0ef', 'three', 'whistle', 'antlers', 'tail', 'stripes', 'proud', 'הכי מסורקת בביצה. מתחרים: אין'],
    ['סבא טינה', 'bean', '#7f8f5a', '#e8f0c0', 'sleepy', 'tache', 'cap', 'boots', 'stitch', 'brainy', 'זוכר כשכל זה היה שלולית'],
    ['שליט הבוץ', 'cone', '#4a7a3a', '#ffd23f', 'one', 'teeth', 'crown', 'pincers', 'rings', 'grumpy', 'הממלכה שלו קטנה, אבל מאוד דביקה']) },
  { id: 's5', label: 'סדרה 5', name: 'ילדי הברק', color: '#ffd23f', krazyks: all(
    ['זפזף', 'cone', '#ffe14a', '#ff8a3d', 'two', 'grin', 'bolt', 'feet', '', 'hyper', 'כבר סיים. מה עוד יש?'],
    ['ניצוצי', 'star', '#ffb52e', '#fff3c0', 'dots', 'smile', '', '', 'freckles', 'shy', 'מאיר קצת, ומתבייש בזה'],
    ['באזז', 'egg', '#2f6fe0', '#ffe14a', 'wide', 'zig', 'antenna', 'wings', 'stripes', 'hyper', 'התקע והשקע של עצמו'],
    ['רעמוס', 'cloud', '#5b6a9a', '#ffe14a', 'cross', 'fang', 'bolt', '', '', 'grumpy', 'רועם קודם, חושב אחר כך'],
    ['מגנטו', 'ring', '#e03a4a', '#d8e0f0', 'googly', 'none', '', 'pincers', 'patch', 'brainy', 'כפיות נמשכות אליו. גם מזלגות'],
    ['קצר', 'spiky', '#36e0a0', '#101a3a', 'visor', 'zig', 'antenna', 'wheels', '', 'prankster', 'הפיל את החשמל פעמיים, ובכיף'],
    ['נוריתה', 'drop', '#ffd6f0', '#ff4fa3', 'wink', 'smile', 'candle', 'up', 'rings', 'dreamy', 'נדלקת כשיש רעיון. אז לא הרבה'],
    ['אבי הברקים', 'flame', '#7a5cff', '#fff06a', 'three', 'teeth', 'crown', 'wings', 'stars', 'proud', 'הסערה מבקשת ממנו רשות']) },
  { id: 's6', label: 'סדרה 6', name: 'הקולניים', color: '#ff6b6b', krazyks: all(
    ['צפצופון', 'bell', '#ff6b6b', '#ffe0e0', 'dots', 'whistle', 'curl', 'feet', '', 'hyper', 'הצליל שאי אפשר למצוא מאיפה הוא בא'],
    ['המהם', 'blob', '#7a8fd9', '#e0e8ff', 'sleepy', 'flat', '', 'down', 'belly', 'dreamy', 'שיר אחד בראש, מאז תמיד'],
    ['טמבורי', 'cube', '#ffb52e', '#d1268b', 'wide', 'teeth', 'flaps', 'up', 'stripes', 'hyper', 'מתופף על כל מה שלא זז'],
    ['אאוץ׳', 'spiky', '#e8567a', '#ffffff', 'cross', 'o', '', 'boots', 'patch', 'grumpy', 'נתקע בכולם, ואומר שהם אשמים'],
    ['אופרטי', 'tall', '#9b2fd0', '#ffd9ff', 'wink', 'grin', 'fin', 'long', 'rings', 'proud', 'שר גבוה. חלונות פחות אוהבים אותו'],
    ['הד־הד', 'peanut', '#3ad0c0', '#0f4a5a', 'many', 'o', 'antenna', 'tentacles', '', 'prankster', 'אומר הכול פעמיים. הכול פעמיים'],
    ['רמקולוס', 'cube', '#2a2a4a', '#ff4fa3', 'visor', 'none', 'bolt', 'wheels', 'rings', 'proud', 'אין לו כפתור הנמכה. חיפשו'],
    ['השאגה', 'fluff', '#ff4a2a', '#fff06a', 'three', 'teeth', 'crown', 'pincers', '', 'grumpy', 'שומעים אותה מחר']) },
  { id: 's7', label: 'סדרה 7', name: 'אספני השטויות', color: '#5ce1e6', krazyks: all(
    ['כפתורי', 'bean', '#e07a5a', '#fff0c0', 'wide', 'smile', 'cap', 'boots', 'stitch', 'brainy', 'יש לו 412 כפתורים, ואפס חולצות'],
    ['גרבון', 'tall', '#ff9ecb', '#ffffff', 'two', 'tongue', 'tuft', '', 'stripes', 'prankster', 'תמיד מגיע בלי בן הזוג'],
    ['מפתחילו', 'drop', '#c9a03a', '#fff3a6', 'one', 'zig', 'curl', 'long', '', 'dreamy', 'מפתח לכל דלת. חסרה דלת'],
    ['חבילון', 'cube', '#b8895a', '#ff5470', 'googly', 'flat', 'bow', 'feet', 'patch', 'shy', 'עטוף טוב, כדי שלא ישאלו מה בפנים'],
    ['בולבול', 'puddle', '#8a5cff', '#7dffb0', 'stalks', 'fang', 'fin', 'pincers', 'freckles', 'hungry', 'אוסף סלעים, ומרגיש שהם אוספים אותו'],
    ['מחט־בשחת', 'fluff', '#ffd98a', '#7a4a1a', 'wink', 'grin', 'sprout', 'tail', '', 'brainy', 'מצא את המחט. איבד את השחת'],
    ['ארגזיאלה', 'cone', '#3a5bd0', '#ffd23f', 'many', 'smile', 'antlers', 'up', 'stars', 'dreamy', 'שמרה את כל הסופים של הסיפורים'],
    ['אוצר השטויות', 'bell', '#00b8a0', '#ff4fa3', 'visor', 'tache', 'crown', 'tentacles', 'spots', 'proud', 'האוסף הכי חשוב בעולם, לפי האוסף']) },
  { id: 's8', label: 'סדרה 8', name: 'המלכותיים', color: '#d1268b', krazyks: all(
    ['נסיכוס', 'egg', '#f7b4e0', '#ffffff', 'two', 'flat', 'bow', 'feet', 'freckles', 'proud', 'יש לו שני שמות אמצעיים. שניהם נסיכוס'],
    ['שומרש', 'tall', '#5a6fa0', '#d0dcff', 'visor', 'none', 'horn', 'boots', '', 'brainy', 'שומר על השער. השער נעלם'],
    ['ליצנובלי', 'star', '#35c06a', '#ff4a6a', 'googly', 'tongue', 'flaps', 'up', 'patch', 'prankster', 'הבדיחות גרועות, התזמון גרוע יותר'],
    ['דוכסית זום', 'moon', '#7ad0ff', '#ffffff', 'wink', 'smile', 'bow', 'wings', 'stars', 'hyper', 'מאחרת לכל נשף, במהירות עצומה'],
    ['ברון פון פוף', 'cloud', '#ffd0a0', '#a0522d', 'one', 'tache', 'cap', 'long', '', 'grumpy', 'מונוקל אין. יש פשוט עין אחת'],
    ['דרקולינו', 'flame', '#ff5a3a', '#ffe14a', 'cross', 'fang', 'horns', 'tail', 'belly', 'hungry', 'נושף אש. בעיקר על מרשמלו'],
    ['היועצת', 'peanut', '#1f9f9f', '#d8fff0', 'three', 'whistle', 'antenna', 'down', 'rings', 'brainy', 'עין על המלך, עין על האוצר, עין על העוגה'],
    ['קרייזוס הגדול', 'spiky', '#d1268b', '#ffd23f', 'many', 'grin', 'crown', 'wings', 'stars', 'proud', 'מלך כל הקרייזיקים. הצביע לעצמו']) },
  { id: 's9', label: 'סדרה 9', name: 'הוותיקים', color: '#ff7a4a', krazyks: all(
    ['פלומפי', 'blob', '#ff7fb6', '#ffd0e6', 'two', 'smile', 'curl', 'feet', 'belly', 'hyper', 'קופץ מכל דבר, גם מהצל שלו'],
    ['גרוצ׳', 'cube', '#6cc04a', '#c9f29b', 'cross', 'flat', 'tuft', 'boots', '', 'grumpy', 'לא מסכים. לא משנה עם מה'],
    ['זוזו', 'bean', '#5ce1e6', '#d6fbff', 'googly', 'tongue', 'antenna', 'up', 'spots', 'prankster', 'מחביא גרביים, ורק את השמאליות'],
    ['מוקמוק', 'peanut', '#ff9d3d', '#ffe0b0', 'sleepy', 'o', '', 'down', 'stripes', 'sleepy', 'נרדם באמצע משפ'],
    ['טריפופו', 'egg', '#8f6bff', '#dccfff', 'three', 'fang', 'horns', 'wings', 'belly', 'proud', 'שלוש עיניים, ואף אחת לא רואה את הבלגן'],
    ['קפיצולד', 'spiky', '#ffd23f', '#ff5ca8', 'wide', 'grin', 'bolt', 'tentacles', 'stars', 'hyper', 'פעם אחת עמד במקום. זה היה נורא'],
    ['בלאגן', 'fluff', '#ff6b4a', '#ffd23f', 'many', 'teeth', 'tuft', 'long', '', 'prankster', 'לא עושה בלגן. הוא הבלגן'],
    ['קרייזיק הראשון', 'star', '#ff4fa3', '#5ce1e6', 'two', 'grin', 'crown', 'up', 'stars', 'proud', 'היה כאן לפני כולם, ומזכיר את זה']) },
  { id: 'winter', label: 'חורף', name: 'הקופאים', color: '#9fd4ff', krazyks: all(
    ['ברררי', 'blob', '#bfe6ff', '#ffffff', 'two', 'zig', 'tuft', 'feet', '', 'shy', 'קר לו. גם בקיץ'],
    ['שלוכי', 'puddle', '#7fc0f0', '#ffffff', 'wide', 'smile', 'fin', '', 'freckles', 'hyper', 'קפץ לתוך עצמו'],
    ['צעיפון', 'tall', '#e0485a', '#fff0f0', 'sleepy', 'none', 'cap', 'long', 'stripes', 'sleepy', 'הצעיף הוא כולו. אין שם אף אחד'],
    ['אייסי', 'cone', '#6fe0ff', '#ffffff', 'one', 'fang', 'horn', 'boots', '', 'grumpy', 'קפוא מבחוץ, נמס ממחמאות'],
    ['שוקולקו', 'bell', '#7a4a2a', '#ffe9d6', 'wide', 'tache', 'drip', 'up', 'spots', 'hungry', 'חם, מתוק, ועם קצף על השפם'],
    ['פתיתולה', 'star', '#d9f4ff', '#8f7bff', 'wink', 'whistle', '', 'wings', 'stars', 'dreamy', 'אין שניה כמוה. בדקה'],
    ['ינואריק', 'egg', '#5a7fe0', '#ffd23f', 'three', 'grin', 'antlers', 'down', 'belly', 'hyper', 'מתחיל הכול מחדש כל שנה'],
    ['סבא קרח', 'fluff', '#eaf6ff', '#4a90e0', 'one', 'teeth', 'crown', 'pincers', '', 'brainy', 'נרדם בעידן הקרח. קמים בקבוצות']) },
  { id: 'carnival', label: 'קרנבל', name: 'החוגגים', color: '#ff5ca8', krazyks: all(
    ['קונפי', 'spiky', '#ff5ca8', '#ffe14a', 'dots', 'smile', '', 'feet', 'freckles', 'hyper', 'מוצאים אותו בשטיח עד יוני'],
    ['מסכון', 'cube', '#7a3fd0', '#ffd23f', 'visor', 'grin', 'horns', '', '', 'shy', 'אף אחד לא יודע מי זה. גם הוא לא'],
    ['בלונט', 'drop', '#ff4a5a', '#ffd0d0', 'wide', 'o', 'curl', 'tail', '', 'dreamy', 'קשור, אחרת כבר לא היה כאן'],
    ['רששש', 'ring', '#ffb52e', '#5a2fd0', 'cross', 'none', 'antenna', 'boots', 'stripes', 'prankster', 'עושה רעש בדיוק כשהיה שקט'],
    ['פינאטו', 'bean', '#3ad0a0', '#ff5ca8', 'googly', 'teeth', 'tuft', 'up', 'stripes', 'hungry', 'מלא סוכריות. מתחרט שסיפר'],
    ['גלגלצ׳יק', 'star', '#5ce1e6', '#ff4fa3', 'wink', 'tongue', 'bow', 'wheels', 'rings', 'hyper', 'גלגלון בכניסה, גלגלון ביציאה'],
    ['מצעדון', 'peanut', '#ffd23f', '#d1268b', 'many', 'whistle', 'flaps', 'long', 'spots', 'proud', 'הולך ראשון, גם כשהוא לבד'],
    ['מלכת הבלגן', 'bell', '#ff3f9f', '#ffe14a', 'three', 'grin', 'crown', 'tentacles', 'stars', 'prankster', 'המסיבה התחילה כשהיא נכנסה']) },
  { id: 'spring', label: 'אביב', name: 'הפורחים', color: '#8df0b8', krazyks: all(
    ['נבטי', 'egg', '#a8e06a', '#f0ffd0', 'two', 'smile', 'sprout', 'feet', '', 'shy', 'גדל קצת בכל פעם שלא מסתכלים'],
    ['אפצ׳י', 'cloud', '#fff0a0', '#ff9d3d', 'sleepy', 'o', '', 'down', 'freckles', 'grumpy', 'אלרגי לאביב. נולד באביב'],
    ['זמזומי', 'bean', '#ffcf3a', '#3a2a10', 'wide', 'whistle', 'antenna', 'wings', 'stripes', 'hyper', 'עובד קשה. לא ברור במה'],
    ['חילזולית', 'moon', '#ff9e8a', '#ffe8d8', 'stalks', 'flat', '', '', 'rings', 'sleepy', 'תגיע. לא לחכות'],
    ['פרפרוק', 'peanut', '#8f7bff', '#ffd0f0', 'googly', 'fang', 'curl', 'wings', 'spots', 'dreamy', 'היה זחל רוקיסט, ונשאר'],
    ['פרחח', 'spiky', '#ff7fb6', '#ffe14a', 'wink', 'tongue', 'bow', 'long', '', 'prankster', 'ריח נהדר, כוונות פחות'],
    ['דשאון', 'wide', '#4ab04a', '#d8ffb0', 'many', 'grin', 'spikes', 'boots', '', 'brainy', 'לא לדרוך. הוא זוכר'],
    ['רוח הפריחה', 'flame', '#ffb0d8', '#6fe0a0', 'three', 'smile', 'crown', 'tail', 'stars', 'dreamy', 'איפה שעברה, גם הברזלים פורחים']) },
  { id: 'summer', label: 'קיץ', name: 'השרופים', color: '#ffb52e', krazyks: all(
    ['זיעון', 'drop', '#6fd0ff', '#ffffff', 'dots', 'flat', 'drip', 'feet', '', 'grumpy', 'מבקש שמישהו ידליק מזגן'],
    ['חולוני', 'cone', '#f0d08a', '#c98a3a', 'sleepy', 'smile', '', 'down', 'freckles', 'sleepy', 'בכל נעל, עד סוף השנה'],
    ['קרחונית', 'cube', '#ff8fc0', '#fff0a0', 'two', 'tongue', 'drip', 'boots', 'stripes', 'hungry', 'נמסה ממש עכשיו. מהר!'],
    ['סרטנטן', 'wide', '#ff5a3a', '#ffe0c0', 'stalks', 'zig', '', 'pincers', 'spots', 'prankster', 'הולך הצידה כדי שלא יבינו לאן'],
    ['סנפירוז', 'moon', '#2fa0d0', '#e0fbff', 'wide', 'teeth', 'fin', 'tail', 'belly', 'proud', 'כולם יוצאים מהמים. הוא רק רצה חיבוק'],
    ['שמשון־צ׳יל', 'star', '#ffd23f', '#ff8a3d', 'visor', 'grin', '', 'up', 'rings', 'dreamy', 'מוריד משקפיים רק בשקיעה'],
    ['גלשנוע', 'bean', '#00c0b0', '#ff5ca8', 'wink', 'whistle', 'tuft', 'wheels', 'stripes', 'hyper', 'הגל הבא תמיד הכי טוב'],
    ['מלך החוף', 'ring', '#ff7a2a', '#ffe14a', 'three', 'tache', 'crown', 'tentacles', 'stars', 'proud', 'השטח שלו משתנה עם הגאות']) },
];
/* One a month, at the end of the journey and nowhere else: never in the machine, at the counter or in a gift. */
export const TOURER_SERIES = 'tour';
export const tourers: readonly Krazyk[] = all(
  ['שלגיאון', 'peanut', '#dff4ff', '#3f8cff', 'googly', 'smile', 'antlers', 'boots', 'stitch', 'proud', 'הלך חודש שלם ברגל, וטוען שזה היה קיצור דרך', 'lights'],
  ['מפתון', 'wide', '#e8c98a', '#c2412d', 'visor', 'whistle', 'cap', 'wheels', 'patch', 'brainy', 'יש לו מפה. היא הפוכה', 'look'],
  ['ניווטה', 'orb', '#43d6b0', '#fff3a6', 'cross', 'tongue', 'bolt', 'up', 'rings', 'hyper', 'המצפן שלה מצביע תמיד על חטיפים', 'dance'],
  ['תרמילון', 'cube', '#ff8a3d', '#ffe14a', 'dots', 'teeth', 'spikes', 'down', 'patch', 'hungry', 'ארז הכול, ושכח למה', 'sneeze'],
  ['דגלון', 'flame', '#ff4fa3', '#ffffff', 'many', 'smile', 'fin', 'long', 'stripes', 'proud', 'הגיע ראשון. ספר לכולם. פעמיים', 'fire'],
  ['כוכב הדרך', 'star', '#7a5cff', '#ffe14a', 'giant', 'fang', 'halo', 'tentacles', 'stars', 'dreamy', 'כשהולכים אחריו מגיעים. לא תמיד לאן שרצו', 'king'],
);
/* One for each chapter of the journey: the one who told it. */
export const STORY_SERIES = 'story';
export const storytellers: readonly Krazyk[] = all(
  ['נורית', 'drop', '#ffe45c', '#ff8a3d', 'googly', 'smile', 'antenna', 'feet', 'glass', 'proud', 'יודעת מה קרה. תמיד. גם כשלא', 'lights'],
  ['כבלון', 'ring', '#4a4a6a', '#5ce1e6', 'dots', 'zig', 'bolt', 'tail', 'stripes', 'prankster', 'מחובר להכול, חוץ מלחשמל', 'dance'],
  ['פיוזי', 'peanut', '#d8e8f0', '#ff3b30', 'one', 'whistle', 'horn', 'down', 'glass', 'grumpy', 'נשרף פעמיים ביום ולא לוקח ללב', 'fire'],
  ['חלודי', 'cube', '#b5652a', '#8fd0c0', 'googly', 'flat', 'spikes', 'wheels', 'stitch', 'brainy', 'חורק מרוב ידע', 'look'],
  ['הדהוד', 'cloud', '#c9d8ff', '#7a5cff', 'many', 'o', 'curl', 'wings', 'rings', 'shy', 'עונה רק כששואלים פעמיים. פעמיים', 'bubbles'],
  ['מדליק האורות', 'tall', '#ffd23f', '#5a2fd0', 'sleepy', 'tache', 'candle', 'boots', 'stars', 'dreamy', 'רצה שיראו אותנו גם מרחוק', 'king'],
);
/** Those who are no part of the machine's families: their places begin at eight, and the ones before are empty. */
const TOUR_GROUP: Series = { id: TOURER_SERIES, label: 'המסע', name: 'אנשי המסע', color: '#ffc928', krazyks: [...Array.from({ length: TOURER_FROM }, () => tourers[0]!), ...tourers] };
const STORY_GROUP: Series = { ...TOUR_GROUP, id: STORY_SERIES, krazyks: [...Array.from({ length: TOURER_FROM }, () => storytellers[0]!), ...storytellers] };
/** Everyone who comes from somewhere else than the machine. */
export const GUESTS: readonly { readonly series: string; readonly i: number }[] = [TOUR_GROUP, STORY_GROUP].flatMap((s) => s.krazyks.slice(TOURER_FROM).map((_, n) => ({ series: s.id, i: TOURER_FROM + n })));
export const isGuest = (series: string) => series === TOURER_SERIES || series === STORY_SERIES;
const BY = new Map([...SERIES, TOUR_GROUP, STORY_GROUP].map((m) => [m.id, m]));
export const seriesById = (id: string) => BY.get(id);
export const krazykAt = (series: string, i: number): Krazyk => BY.get(series)!.krazyks[i]!;
/** Its own trick, or its rarity's: the rarer, the livelier. */
export function trickOf(series: string, i: number): KTrick {
  const by: Readonly<Record<DollRarity, KTrick>> = { common: 'hop', rare: 'dance', epic: i === EXTRA ? 'fire' : 'bubbles', wonderful: 'lights', legendary: 'king' };
  return krazykAt(series, i).trick ?? by[rarityOf(i)];
}
export const krazykKey = (series: string, i: number) => `${series}:${i}`;
/** Reads "s1:3". Null for anything that is no Krazyk. */
export function readKrazyk(key: string | null | undefined): { readonly series: string; readonly i: number } | null {
  const [series, i] = (key ?? '').split(':');
  return series && i !== undefined && BY.get(series)?.krazyks[Number(i)] && (!isGuest(series) || Number(i) >= TOURER_FROM) ? { series, i: Number(i) } : null;
}
export const FOUNDER_WEAR = 'founder';

/* ---------- what the list of purchases says ---------- */

export interface Bought {
  readonly itemId: string;
  readonly at: number;
}
/** claw:all:<hold|slip|air>[:free|:night] */
export const clawItem = (result: string, kind: '' | 'free' | 'night') => `claw:all:${result}${kind ? `:${kind}` : ''}`;
/** capsule:all:<place in the pile>, next to the piece of clothing that was in it. */
export const capsuleItem = (slot: number) => `capsule:all:${slot}`;
export const krazykItem = (series: string, i: number) => `krazyk:${series}:${i}`;
export const brewItem = (series: string, i: number) => `brew:${series}:${i}`;
export const prizeItemId = (series: string, i: number) => `prize:${series}:${i}`;
export const meltItem = (series: string, i: number) => `melt:${series}:${i}`;
export const shineItem = (series: string, i: number) => `shine:${series}:${i}`;
export const NIGHT_ITEM = 'night:all';
/** The golden box was opened, and with it the night is over. */
export const NIGHT_OVER = 'night:over';
/** Given to a friend, or got from one. The gift's own id makes it count once on every phone. */
export const gaveItem = (key: string, gift: string) => `gave:${key}:${gift}`;
export const gotItem = (key: string, gift: string) => `got:${key}:${gift}`;
/** Records a friend may see: who is on the shelf, and nothing about coins. */
export const SHELF_KINDS = ['krazyk', 'brew', 'prize', 'melt', 'gave', 'got', 'shine'] as const;

/** Tickets from matches. */
export const TICKETS = { won: 12, draw: 6, lost: 4 } as const;
/** What a Krazyk costs at the counter. The legendary ones aren't there. */
export const PRIZE: Readonly<Record<DollRarity, number>> = { common: 60, rare: 150, epic: 340, wonderful: 750, legendary: Infinity };

export interface Shelf {
  /** How many of each are here now, by `series:i`. */
  readonly count: ReadonlyMap<string, number>;
  readonly shining: ReadonlySet<string>;
  readonly powder: number;
  /** Tries so far, and those in a row without a catch. */
  readonly pulls: number;
  readonly misses: number;
  /** Boxes opened since the last wonderful one. */
  readonly dry: number;
  /** The free tries used today. */
  readonly freeUsed: number;
  /** Free tries ever. */
  readonly freeEver: number;
  readonly sparks: number;
  /** The legendary night is open now; and the tries used in it. */
  readonly night: { readonly misses: number } | null;
}
const dayOf = (at: number) => {
  const d = new Date(at);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
};
/** When the families stopped being sets. */
const ONE_HEAP = Date.UTC(2026, 11, 29, 18, 30);
const MINE = /^(claw|krazyk|brew|prize|melt|gave|got|shine|night|dust|cook):/;
/** `dust`: chili powder from ordinary games, on top of what melted. */
export function shelfOf(purchases: readonly Bought[], now = Date.now(), dust = 0): Shelf {
  const count = new Map<string, number>(), early = new Set<string>(), shining = new Set<string>(), days = new Map<string, number>(), once = new Set<string>();
  let powder = dust, misses = 0, dry = 0, pulls = 0, nights = 0, freeUsed = 0, freeEver = 0;
  let night: { misses: number } | null = null;
  const today = dayOf(now);
  const mine = purchases.filter((p) => MINE.test(p.itemId)).map((p, i) => ({ p, i })).sort((a, b) => a.p.at - b.p.at || a.i - b.i);
  for (const { p } of mine) {
    const [kind, series, what, how] = p.itemId.split(':') as [string, string, string, string | undefined];
    const key = `${series}:${what}`;
    if (kind === 'claw') {
      if (how === 'night') {
        if (night && what !== 'hold') night.misses++;
        continue;
      }
      pulls++;
      const day = dayOf(p.at);
      if (how === 'free') freeEver++, day === today && freeUsed++;
      days.set(day, Math.max(days.get(day) ?? 0, what === 'hold' ? 2 : 1));
      misses = what === 'hold' ? 0 : misses + 1;
    } else if (p.itemId === NIGHT_OVER) night = null;
    else if (kind === 'night') (night = { misses: 0 }), nights++;
    else if (kind === 'shine') shining.add(key);
    // The same powder: a double from a pack, and a piece made to order.
    else if (kind === 'dust') powder += Number(series) || 0;
    else if (kind === 'cook') powder -= Number(what) || 0;
    else {
      const i = Number(what);
      if (kind === 'gave' || kind === 'got') {
        // Two phones may both write the same gift down.
        if (once.has(p.itemId)) continue;
        once.add(p.itemId);
      }
      const out = kind === 'melt' || kind === 'gave';
      if (kind === 'brew') powder -= BREW[rarityOf(i)];
      if (kind === 'melt') powder += POWDER[rarityOf(i)];
      count.set(key, (count.get(key) ?? 0) + (out ? -1 : 1));
      if (!out && p.at < ONE_HEAP) early.add(key);
      if (kind === 'krazyk' && i < LEGEND) dry = rarityOf(i) === 'wonderful' ? 0 : dry + 1;
      if (i === LEGEND) night = null;
    }
  }
  for (const [k, n] of count) if (n <= 0) count.delete(k);
  // For a few hours a full family of six brought its seventh. Whoever got one so keeps it.
  for (const m of SERIES) if (!count.has(`${m.id}:${EXTRA}`) && SET.every((_, i) => early.has(`${m.id}:${i}`))) count.set(`${m.id}:${EXTRA}`, 1);
  const sparks = [...days.values()].reduce((n, x) => n + x, 0) - nights * SPARKS_FOR_NIGHT;
  return { count, shining, powder: Math.max(0, powder), pulls, misses, dry, freeUsed, freeEver, sparks: Math.max(0, sparks), night };
}
/** What is still in the machine in this filling. */
export function stockOf(purchases: readonly Bought[], now = Date.now()): { readonly boxes: number; readonly capsules: readonly { readonly slot: number; readonly rarity: CapsuleRarity }[] } {
  const round = stockRound(now), took = new Set<number>();
  let caught = 0;
  for (const p of purchases) {
    if (stockRound(p.at) !== round) continue;
    const [kind, , what, how] = p.itemId.split(':');
    if (kind === 'claw' && what === 'hold' && how !== 'night') caught++;
    if (kind === 'capsule') took.add(Number(what));
  }
  return { boxes: Math.max(0, STOCK_BOXES - (caught - took.size)), capsules: capsulesOf(round).flatMap((rarity, slot) => (took.has(slot) ? [] : [{ slot, rarity }])) };
}
export const hasKrazyk = (s: Shelf, series: string, i: number) => s.count.has(`${series}:${i}`);
/** More than the one that stays: these may be melted or given. */
export const doublesOf = (s: Shelf, series: string, i: number) => (i > EXTRA ? 0 : Math.max(0, (s.count.get(`${series}:${i}`) ?? 0) - 1));
export const allDoubles = (s: Shelf): readonly { readonly series: string; readonly i: number; readonly n: number }[] =>
  SERIES.flatMap((m) => m.krazyks.flatMap((_, i) => (doublesOf(s, m.id, i) ? [{ series: m.id, i, n: doublesOf(s, m.id, i) }] : [])));
/** Legendary ones still missing among these families: who the golden box may hold. */
export const legendsLeft = (s: Shelf, families: readonly string[]) => families.filter((m) => !hasKrazyk(s, m, LEGEND));
/** Every so many different ones, the counter gives tickets. */
export const EVERY = 10, EVERY_TICKETS = 60;
