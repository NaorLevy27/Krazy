import { DAILY_BONUS } from '@krazy/economy';
import type { GameMeta } from '@krazy/game-sdk';
import type { TourStep } from '../components/Tour';

/** The "?" on every screen: a short walk over what is on it. */

const NAV: TourStep = {
  target: '.k-nav',
  title: 'הניווט',
  text: 'בית, כל המשחקים, העיר, חברים לתחרויות, ו״אני״: הדמות, ההישגים וההגדרות. הסרגל תמיד כאן למטה.',
  optional: true,
};

export const HOME_TOUR: readonly TourStep[] = [
  { title: 'ברוכים הבאים ל־Krazy', text: 'סיור קצר במסך הבית. "הבא" או נגיעה בכל מקום ממשיכים, ו"דילוג" סוגר.' },
  { target: '.hm__perch', title: 'ראש העיר', text: 'הדמות שלך, ראש העיר, יושבת על הכרטיס ואומרת שלום. נגיעה בה פותחת את הפרופיל.', optional: true },
  {
    target: '.hm__hero',
    title: 'המשחק הראשי',
    text: 'כאן מחכה המשחק הבא: משחק שהתחלת ולא גמרת, או המשחק היומי הבא בתור.',
  },
  {
    target: '.hm__daily',
    title: 'האתגר היומי',
    text: `שלושה משחקים ליום, אותם לכולם. פותרים את שלושתם ומקבלים בונוס של ${DAILY_BONUS} ★. "לכל המשחקים של היום" מוביל לפאזל יומי בכל משחק.`,
  },
  {
    target: '.hm__wallet',
    title: 'הכוכבים שלך',
    text: 'כל פאזל שנפתר מוסיף כוכבים, וגם הישגים. נגיעה כאן מובילה לעולם, ושם בונים בהם עיר.',
  },
  {
    target: '.hm__versus',
    title: 'תחרות בלייב',
    text: 'מזמינים חבר או חברה, והטלפון שלהם מצלצל. כשנכנסים, משחקים יחד על אותם לוחות.',
  },
  NAV,
  {
    target: '.hm__corner',
    title: 'הגדרות ועזרה',
    text: 'גלגל השיניים פותח הגדרות: החשבון, איך לפנות [אלייך|אליך], מראה וגודל טקסט. סימן השאלה מפעיל את ההסבר שוב, במסכים הראשיים ובכל משחק.',
  },
];

export const WORLD_TOUR: readonly TourStep[] = [
  { title: 'העולם שלך', text: 'בכוכבים מהמשחקים בונים כאן עיר. גוררים כדי לזוז, וצובטים כדי להגדיל.' },
  { target: '.city-hud__name', title: 'השם של העיר', text: 'נגיעה בשם ואפשר לקרוא לעיר איך שרוצים.' },
  { target: '.city-hud .wallet-stars', title: 'הכוכבים', text: 'כל קנייה יורדת מכאן מיד. משחקים עוד, מרוויחים עוד.' },
  {
    target: '.jstrip',
    title: 'הפרויקט הראשי',
    text: 'בכל רגע נבנה בעיר פרויקט אחד גדול. [את|אתה] [בוחרת|בוחר] כמה כוכבים להשקיע בו ומתי, והאתר בעיר עולה שלב אחרי שלב. כשהוא מלא, חונכים אותו. הכוכבים שהושקעו לא הולכים לאיבוד.',
  },
  {
    target: '.city-dock__bar',
    title: 'שלושה כפתורים',
    text: 'משימות: הפרויקט הראשי, בקשות התושבים, אבני דרך והמסע. לבנות: חנות, מחסן ועיצוב העיר. מקומות: הבית, הארון, המוזיאון, וגם צילום של העיר. מספר על כפתור אומר שמשהו מחכה שם.',
  },
  {
    target: '.city__lock',
    title: 'רובע נעול',
    text: 'רובעי הסיפור נפתחים דרך המסע, בפרויקט משלהם. לפני כל רובע חדש צריך מספיק דברים ברובעים הפתוחים (4 ברובעי הסיפור, 6 אחר כך). נגיעה בשלט מראה מה חסר.',
    optional: true,
  },
  { target: '.city__site', title: 'אתר בנייה', text: 'כאן עולה הפרויקט הראשי: מגרש מגודר, יסודות ושלד, קירות וגג, ומוכן לחנוכה. נגיעה באתר פותחת את ההשקעה.', optional: true },
  { target: '.city__me', title: 'ראש העיר', text: 'זאת הדמות שלך, ראש העיר. נגיעה בה: לעצב, להיכנס הביתה או לפרופיל.', optional: true },
  { target: '.city-dock__view', title: 'כל העיר', text: 'מחזיר למבט על כל העיר. להגדיל ולהקטין: צובטים באצבעות, או נגיעה כפולה. במבט רחוק מופיעים שמות הרובעים.' },
  { title: 'לגעת בבניין', text: 'נגיעה בבניין פותחת כלים: להזיז, לסובב או להחזיר למחסן. תושב עם ! מעל הראש מחכה למשהו.' },
  { target: '.tour-help', title: 'הסיור הזה תמיד כאן', text: 'וההסבר המלא על כל העולם נמצא במדריך.', optional: true },
];

export const SHOP_TOUR: readonly TourStep[] = [
  { target: '.shop__head .wallet-stars', title: 'כמה יש לך', text: 'המחיר יורד מכאן ברגע הקנייה.' },
  { target: '.shop-tabs', title: 'פרקים', text: 'כל פרק בעיר הוא חנות משלו. נוגעים בפרק, או מחליקים הצידה, כדי לדפדף. המנעול בסוף הוא מה שיפתח בהמשך.' },
  { target: '.shop-item', title: 'פריט', text: 'נגיעה בפריט קונה אותו ומציבה בעיר. שבילים ופרחים מונחים על משבצות, אחד אחרי השני.' },

];

export const WHEEL_TOUR: readonly TourStep[] = [
  { target: '.wheel__stage', title: 'הסיבוב היומי', text: 'מתנה קטנה פעם ביום, חינם. אין מה לשלם ואין סיבובים נוספים.' },
  { target: '.wheel__go', title: 'לסובב', text: 'הגלגל עוצר על כמה כוכבים, על "כמעט", או על 🎁: קישוט מיוחד לעיר.' },
  { target: '.wheel__prizes', title: 'קישוטים מיוחדים', text: 'אפשר לזכות בהם כאן, או לקנות אותם בחנות בלשונית "מיוחדים". מה שזוכים בו מחכה במחסן.' },
];

export const PROFILE_TOUR: readonly TourStep[] = [
  { target: '.prof__card', title: 'זה הפרופיל שלך', text: 'הדמות, התואר של ראש העיר, והפרק במסע. נגיעה בדמות פותחת את הארון, ונגיעה בפרק מראה את כל המסע.' },
  { target: '.prof__grid', title: 'הישגים ואוספים', text: 'מה שהשגת. הבית, הארון והמוזיאון נמצאים בעיר, בכפתור ״מקומות״, ונפתחים לאורך המסע. ההגדרות בגלגל השיניים למעלה.' },
];

export const DAILY_TOUR: readonly TourStep[] = [
  { target: '.daily__count', title: 'כמה נפתרו היום', text: `שלושת המשחקים של האתגר. כולם פתורים, ${DAILY_BONUS} ★ בונוס.` },
  { target: '.daily__list', title: 'שלושת המשחקים של היום', text: 'אותם משחקים לכולם, וכל יום מתחלפים. יום אחרי יום נספר כרצף.' },
  { target: '.daily__extra', title: 'רשות', text: 'נגיעה פותחת את כולם. לכל שאר המשחקים יש גם פאזל יומי. נותנים כוכבים כרגיל, אבל לא חלק מהאתגר.', optional: true },
  NAV,
];

export const LIBRARY_TOUR: readonly TourStep[] = [
  { target: '.chips', title: 'סינון', text: 'מילים, היגיון, מספרים, גאוגרפיה ועוד. נגיעה מסננת את הרשימה.' },
  { target: '.resume', title: 'להמשיך', text: 'משחקים שהתחלת ולא גמרת.', optional: true },
  { target: '.game-row', title: 'משחק', text: 'נגיעה במשחק פותחת בחירה: מסלול השלבים, הפאזל היומי, או משחק חופשי ברמה שרוצים.' },
  { target: '.fav', title: 'מועדפים', text: 'הלב שומר משחק למעלה ברשימה.', optional: true },
  NAV,
];

export const ACHIEVEMENTS_TOUR: readonly TourStep[] = [
  { target: '.daily__count', title: 'כמה כבר נפתחו', text: 'הישגים נפתחים לבד תוך כדי משחק.' },
  { target: '.ach__item', title: 'הישג', text: 'כל הישג נותן כוכבים, ברגע שהוא נפתח. המספר כתוב על הכרטיס.' },
];

export const STAGES_TOUR: readonly TourStep[] = [
  { target: '.stages__level', title: 'רמות', text: 'השלבים מסודרים מהקל לקשה. כל רמה שווה יותר כוכבים.', optional: true },
  { target: '.stage', title: 'שלב', text: 'נגיעה בשלב פותחת אותו. הכוכבים מתחת מראים איך הלך. אפשר לחזור ולשחק לוח חדש של אותו שלב כדי לשפר.' },
];

const BOARD = ['.page--play .pz__stage', '.page--play .sdk-zoom', '.page--play .wdl-board', '.page--play .cn__board', '.page--play .dt__board', '.page--play .pz__board', '.page--play .pz', '.page--play .sdk', '.page--play .wdl'];
const KEYS = ['.page--play .cw__keys', '.page--play .wdl-keys', '.page--play .sdk-pad'];
const TOOLS = ['.page--play .gt', '.page--play .sdk-tools'];

/** Game-specific stops, shown after the rules. */
const EXTRAS: Partial<Record<string, readonly TourStep[]>> = {
  crossword: [
    { target: '.cw__clue', title: 'ההגדרה', text: 'ההגדרה שבחרת, ומתחתיה התבנית: כמה אותיות ומה כבר ידוע.', optional: true },
    { target: ['[data-tool="מנעול"]', '[data-tool="נעולה"]'], title: 'מנעול', text: 'נועלים משבצת אחת ומנחשים בה אותיות, בלי שהסמן יזוז.', optional: true },
  ],
  'english-crossword': [{ target: '.cw__clue', title: 'ההגדרה', text: 'המילה באנגלית, ומתחתיה כמה אותיות יש בתרגום.', optional: true }],
  connections: [
    { target: '.cn__actions', title: 'שליחה', text: 'בוחרים ארבע מילים ושולחים. ערבוב מסדר מחדש, ניקוי מבטל את הבחירה.', optional: true },
    { target: '.cn__lives', title: 'טעויות', text: 'כמה ניחושים שגויים נשארו.', optional: true },
  ],
  dartle: [{ target: '.dt__input', title: 'כותבים תשובה', text: 'מקלידים שם, ואפשר גם מילה אחת כשהיא מזהה תשובה אחת בלבד.', optional: true }],
};

function ruleTarget(line: string): readonly string[] {
  if (/מקליד|מקלדת/.test(line)) return [...KEYS, ...BOARD];
  if (/רמז/.test(line)) return [...TOOLS, ...BOARD];
  return BOARD;
}

/** A game's tour: its rules, each over the part of the screen it is about, then the controls. */
/** `controls`: also explain keys, tools and clock. Once, with the first game she opens. */
export function gameTour(meta: GameMeta, controls = false): readonly TourStep[] {
  const usesKeys = meta.howTo.some((l) => /מקליד|מקלדת/.test(l));
  return [
    { target: '.playbar__title', title: meta.name, text: meta.tagline },
    ...meta.howTo.map((line, i) => ({ target: ruleTarget(line), title: i === 0 ? 'הרעיון' : `ככה משחקים · ${i + 1}`, text: line })),
    ...(EXTRAS[meta.id] ?? []),
    ...(!controls ? [] : [
    ...(usesKeys ? [] : [{ target: KEYS, title: 'המקלדת', text: 'מקלדת רגילה בסידור הישראלי. אפשר גם להקליד מהמקלדת של המחשב.', optional: true }]),
    { target: '[aria-label^="נשאר"]', title: 'לבבות', text: 'כמה טעויות עוד מותר. כשהם נגמרים, המשחק נגמר.', optional: true },
    {
      target: TOOLS,
      title: 'כלים',
      text: 'הרמז נותן קודם כיוון. אם עדיין [תקועה|תקוע] אפשר לבקש ״להראות לי״. כל שני כיוונים, או כל גילוי, נחשבים רמז אחד.',
      optional: true,
    },
    {
      target: '.playbar__clock',
      title: 'השעון',
      text: meta.parMs ? 'פתרון מהיר שווה יותר כוכבים. טעות מוסיפה 10 שניות, ורמז 30. כשההסבר פתוח השעון עוצר.' : 'טעות מוסיפה 10 שניות, ורמז 30. כשההסבר פתוח השעון עוצר.',
    },
    { target: '.page--play .tour-help', title: 'ההסבר תמיד כאן', text: 'סימן השאלה מפעיל את הסיור הזה שוב. אפשר גם להגדיל את הלוח בצביטה של שתי אצבעות.' },
    ]),
  ];
}
