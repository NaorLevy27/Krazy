import { COINS_PER_STAR, DAILY_BONUS } from '@krazy/economy';
import type { GameMeta } from '@krazy/game-sdk';
import type { TourStep } from '../components/Tour';

/** The "?" on every screen: a short walk over what is on it. */

const NAV: TourStep = {
  target: '.k-nav',
  title: 'הניווט',
  text: 'בית, משחקים (לבד או קרב), האולם והחברים. הסרגל תמיד כאן למטה. ל״אני״ מגיעים בנגיעה בדמות שלך בבית.',
  optional: true,
};

export const HOME_TOUR: readonly TourStep[] = [
  { title: 'ברוכים הבאים ל־Krazy', text: 'סיור קצר במסך הבית. "הבא" או נגיעה בכל מקום ממשיכים, ו"דילוג" סוגר.' },
  { target: '.hm__perch', title: 'זה אני', text: 'הדמות שלך יושבת על הכרטיס ואומרת שלום. נגיעה בה פותחת את הפרופיל.', optional: true },
  {
    target: '.hm__hero',
    title: 'המשחק הראשי',
    text: 'כאן מחכה המשחק הבא: משחק שהתחלת ולא גמרת, או המשחק היומי הבא בתור.',
  },
  {
    target: '.hm__daily',
    title: 'האתגר היומי',
    text: `שלושה משחקים ליום, אותם לכולם. פותרים את שלושתם ומקבלים בונוס של ${DAILY_BONUS * COINS_PER_STAR} מטבעות. "לכל המשחקים של היום" מוביל לפאזל יומי בכל משחק.`,
  },
  {
    target: '.hm__wallet',
    title: 'המטבעות שלך',
    text: 'כל פאזל שנפתר מוסיף מטבעות, וגם הישגים. נגיעה כאן מובילה לאולם הארקייד, ושם משחקים איתם.',
  },
  {
    target: '.heat-chip',
    title: 'חריפות 🌶️',
    text: 'הרמה האישית שלך. כל משחק שמסיימים מוסיף, רמות קשות מוסיפות יותר, ולא מוציאים אותה על כלום.',
    optional: true,
  },
  {
    target: '.hm__versus',
    title: 'קרב נגד חברים',
    text: 'מזמינים חבר או חברה, והטלפון שלהם מצלצל. כשנכנסים, משחקים יחד על אותם לוחות.',
  },
  NAV,
  {
    target: '.hm__corner',
    title: 'הגדרות ועזרה',
    text: 'גלגל השיניים פותח הגדרות: החשבון, מראה וגודל טקסט. סימן השאלה מפעיל את ההסבר שוב, במסכים הראשיים ובכל משחק.',
  },
];

export const ARCADE_TOUR: readonly TourStep[] = [
  { title: 'אולם הארקייד', text: 'המטבעות מהמשחקים שווים כאן משחק במכונות. שום דבר כאן לא עולה כסף אמיתי.' },
  { target: '.hall__star', title: 'מכונת המנוף', text: 'מכוונים מעל קופסה ומורידים. כל החמצה מחזקת את המנוף עד שהוא בטוח תופס. מי בפנים? רואים רק כשפותחים.' },
  { target: '.hall__row', title: 'מכונות נוספות', text: 'כל מכונה היא סדרה של קרייזיקים: מפלצות קטנות משלנו. סדרה שלמה מביאה אחד בלעדי. עם רמות החריפות נפתחים עוד אולמות.', optional: true },
  { target: '.hall__fun', title: 'משחקי כרטיסים', text: 'גלגל, קליעה ודוחפת מטבעות נותנים 🎟️ לפי כמה טוב שיחקת.', optional: true },
  { target: '.hall__doors', title: 'מדף ודלפק', text: 'במדף עומדים הקרייזיקים שלך. בדלפק מחליפים 🎟️ בפרס שבוחרים, בלי מזל.', optional: true },
];

export const PROFILE_TOUR: readonly TourStep[] = [
  { target: '.prof__card', title: 'זה הפרופיל שלך', text: 'הדמות, והרמה שלך בחריפות 🌶️: היא עולה עם כל משחק שמסיימים, ואף פעם לא יורדת. נגיעה בדמות פותחת את הארון.' },
  { target: '.heat-radar', title: 'הצד החזק שלך', text: 'החריפות לפי סוגי המשחקים. ככל שהצורה עגולה יותר, כך יש איזון בין כולם.', optional: true },
  { target: '.prof__grid', title: 'הישגים וקרייזיקים', text: 'מה שהשגת ומה שתפסת. ההגדרות בגלגל השיניים למעלה.' },
];

export const DAILY_TOUR: readonly TourStep[] = [
  { target: '.daily__count', title: 'כמה נפתרו היום', text: `שלושת המשחקים של האתגר. כולם פתורים, ${DAILY_BONUS * COINS_PER_STAR} מטבעות בונוס.` },
  { target: '.daily__list', title: 'שלושת המשחקים של היום', text: 'אותם משחקים לכולם, וכל יום מתחלפים. יום אחרי יום נספר כרצף.' },
  { target: '.daily__extra', title: 'רשות', text: 'נגיעה פותחת את כולם. לכל שאר המשחקים יש גם פאזל יומי. נותנים מטבעות כרגיל, אבל לא חלק מהאתגר.', optional: true },
  NAV,
];

export const LIBRARY_TOUR: readonly TourStep[] = [
  { target: '.chips', title: 'סינון', text: 'מילים, היגיון, מספרים, גאוגרפיה ועוד. נגיעה מסננת את הרשימה.' },
  { target: '.lib__tile', title: 'משחק', text: 'נגיעה במשחק פותחת בחירה: מסלול השלבים, הפאזל היומי, או משחק חופשי ברמה שרוצים.' },
  NAV,
];

export const ACHIEVEMENTS_TOUR: readonly TourStep[] = [
  { target: '.daily__count', title: 'כמה כבר נפתחו', text: 'הישגים נפתחים לבד תוך כדי משחק.' },
  { target: '.ach__item', title: 'הישג', text: 'כל הישג נותן מטבעות, ברגע שהוא נפתח. המספר כתוב על הכרטיס.' },
];

export const STAGES_TOUR: readonly TourStep[] = [
  { target: '.stages__level', title: 'רמות', text: 'השלבים מסודרים מהקל לקשה. כל רמה שווה יותר מטבעות.', optional: true },
  { target: '.stage', title: 'שלב', text: 'נגיעה בשלב פותחת אותו. הכוכבים מתחת מראים איך הלך. אפשר לחזור ולשחק לוח חדש של אותו שלב כדי לשפר.' },
];

const BOARD = ['.page--play .pz__stage', '.page--play .sdk-zoom', '.page--play .wdl-board', '.page--play .cn__board', '.page--play .dt__board', '.page--play .pz__board', '.page--play .pz', '.page--play .sdk', '.page--play .wdl'];
const KEYS = ['.page--play .cw__keys', '.page--play .wdl-keys', '.page--play .sdk-pad'];
const TOOLS = ['.page--play .gt', '.page--play .sdk-tools'];

/** Game-specific stops, shown after the rules. */
const EXTRAS: Partial<Record<string, readonly TourStep[]>> = {
  crossword: [
    { target: '.cw__clue', title: 'ההגדרה', text: 'ההגדרה שבחרת, כמה אותיות יש בתשובה ולאן היא הולכת. החצים בצדדים עוברים להגדרה הבאה.', optional: true },
    { target: ['[data-tool="בדיקה לפי מילה"]', '[data-tool="בדיקה לפי אות"]'], title: 'בדיקה', text: 'בודקים כל מילה כשהיא מלאה, או כל אות ברגע שכותבים אותה. נגיעה מחליפה.', optional: true },
  ],
  'english-crossword': [{ target: '.cw__clue', title: 'ההגדרה', text: 'המילה באנגלית, וכמה אותיות יש בתרגום.', optional: true }],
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

/** What to do, in a breath. Shown over the board the first time a game is opened. */
const QUICK: Readonly<Record<string, string>> = {
  crossword: 'נוגעים במשבצת, וכותבים את התשובה להגדרה שלמעלה. החץ מראה לאן התשובה הולכת.',
  'english-crossword': 'כל הגדרה היא מילה באנגלית. נוגעים במשבצת, וכותבים את התרגום בעברית.',
  wordle: 'כותבים מילה של חמש אותיות ולוחצים אישור. ירוק: במקום. זהב: במילה, אבל במקום אחר.',
  'word-search': 'המילים שלמטה מסתתרות בלוח. מעבירים אצבע על כל מילה שמוצאים.',
  'word-ladder': 'בכל צעד מחליפים אות אחת ומקבלים מילה חדשה, עד המילה שלמטה.',
  'word-square': 'כל שורה וכל טור הם מילה. נוגעים במשבצת וכותבים לפי ההגדרה.',
  nachshir: 'האימוג׳ים הם שם של שיר. כותבים ניחוש, ובוחרים מהרשימה.',
  'nachshir-en': 'האימוג׳ים הם שם של שיר באנגלית. כותבים ניחוש, ובוחרים מהרשימה.',
  connections: 'בוחרים ארבע מילים שיש ביניהן קשר, ולוחצים שליחה.',
  sudoku: 'בכל שורה, עמודה וריבוע כל ספרה מופיעה פעם אחת. נוגעים במשבצת ובוחרים ספרה.',
  nonogram: 'המספרים אומרים כמה משבצות צבועות ברצף בכל שורה ועמודה. נוגעים, וצובעים.',
  flow: 'גוררים קו בין שתי נקודות באותו צבע, ישר ובפניות ולא באלכסון. הקווים לא נחתכים, והלוח מתמלא.',
  loops: 'נוגעים באריח כדי לסובב אותו, עד שכל הקווים מחוברים ולא נשאר קצה פתוח.',
  zip: 'מתחילים במספר 1, וגוררים קו אחד דרך כל המשבצות לפי סדר המספרים.',
  'water-sort': 'נוגעים במבחנה, ואז באחרת, כדי למזוג. המטרה: צבע אחד בכל מבחנה.',
  'magic-square': 'ממלאים מספרים כך שכל שורה, טור ואלכסון יגיעו לסכום שכתוב למעלה.',
  sequence: 'מסתכלים באיזה סדר הלוחיות נדלקות, ואז נוגעים בהן באותו סדר.',
  pairs: 'הופכים שני קלפים בכל תור, ומחפשים זוגות זהים.',
  glance: 'כמה משבצות נדלקות לרגע. כשהן נעלמות, נוגעים בהן.',
  trivia: 'נוגעים בתשובה הנכונה, מתוך ארבע.',
  'escape-room': 'כל מנעול הוא חידה. פותרים, כותבים את הקוד ולוחצים לפתוח.',
  hangman: 'מנחשים אות אחרי אות. כל אות שלא במילה מפוצצת בלון.',
  travle: 'כותבים מדינות שמחברות ביבשה בין שתי המדינות המסומנות.',
  globle: 'מנחשים מדינה סודית. ככל שהניחוש קרוב יותר, הוא נצבע אדום יותר.',
  worldle: 'איזו מדינה זו? כותבים ניחוש, ומקבלים מרחק וכיוון.',
  bordle: 'כותבים את כל המדינות שגובלות במדינה המסומנת.',
  magnitudle: 'מנחשים את המספר בערך. ככל שמתקרבים, מקבלים יותר נקודות.',
  dartle: 'לכל תשובה בקטגוריה יש מספר. כותבים תשובות, והמספרים צריכים להגיע בדיוק אל היעד.',
};
export const quickTour = (meta: GameMeta): readonly TourStep[] => [{ target: BOARD, title: meta.name, text: QUICK[meta.id] ?? meta.howTo[0] ?? meta.tagline }];

/** The first visit to a screen: one card. The question mark walks over the rest. */
export const FIRST = {
  home: [{ target: '.hm__hero', title: 'ברוכים הבאים ל־Krazy', text: 'כאן תמיד מחכה המשחק הבא. סימן השאלה למעלה מסביר את כל השאר.' }],
  arcade: [{ target: '.hall__star', title: 'אולם הארקייד', text: 'המשיכה הראשונה חינם, והיא בטוח תופסת. נוגעים במכונה, ומתחילים.' }],
  profile: [{ target: '.prof__card', title: 'זה הפרופיל שלך', text: 'הדמות והרמה שלך. היא עולה עם כל משחק שמסיימים 🌶️' }],
} satisfies Record<string, readonly TourStep[]>;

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
      text: 'הרמז נותן קודם כיוון. אם זה לא מספיק, אפשר לבקש ״להראות לי״. כל שני כיוונים, או כל גילוי, נחשבים רמז אחד.',
      optional: true,
    },
    {
      target: '.playbar__clock',
      title: 'השעון',
      text: meta.parMs ? 'פתרון מהיר שווה יותר כוכבים. טעות מוסיפה 10 שניות. כשההסבר פתוח השעון עוצר.' : 'טעות מוסיפה 10 שניות. כשההסבר פתוח השעון עוצר.',
    },
    { target: '.page--play .tour-help', title: 'ההסבר תמיד כאן', text: 'סימן השאלה מפעיל את הסיור הזה שוב. אפשר גם להגדיל את הלוח בצביטה של שתי אצבעות.' },
    ]),
  ];
}
