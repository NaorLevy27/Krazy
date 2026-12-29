import { ACHIEVEMENTS, achievementStars, COINS_PER_STAR, DAILY_BONUS, DAY_CAP, HALLS, HEAT_BASE, HEAT_TITLES, ODDS, PALETTES, POWDER, RARITY_LABEL, SERIES, SPARKS_FOR_NIGHT, SURE, TOP_LEVEL, WONDERFUL_IN } from '@krazy/economy';
import { coinsText } from '../components/Coin';
import { gx } from '../app/settings';
import { IconBack } from '@krazy/ui';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { STAGE_COUNT, STAGES_PER_LEVEL } from '@krazy/game-sdk';
import { registry } from '../app/games';
import { DIFFICULTY_LABEL } from '../app/labels';
import { TabBar } from '../components/TabBar';

interface Part {
  readonly id: string;
  readonly icon: string;
  readonly title: string;
  readonly lines: readonly string[];
}

const maxAch = Math.max(...ACHIEVEMENTS.map((a) => achievementStars(a.id)));
const minAch = Math.min(...ACHIEVEMENTS.map((a) => achievementStars(a.id)).filter(Boolean));

/** Everything about Krazy, in short parts she can open one at a time. */
const PARTS: readonly Part[] = [
  {
    id: 'games',
    icon: '🎮',
    title: 'המשחקים',
    lines: [
      `יש ${registry.list().length} משחקים בשבע קטגוריות: מילים, היגיון, מספרים, גאוגרפיה, זיכרון ועוד.`,
      'בכל משחק סימן השאלה למעלה מסביר את החוקים. בפעם הראשונה ההסבר נפתח לבד.',
      'כפתור "רמז" נותן כיוון, לא את התשובה: איפה להסתכל, מה לבדוק, במה להתחיל. אם זה לא מספיק, אפשר לבקש ממנו "לגלות קצת".',
      'כל שני כיוונים, או כל גילוי, נחשבים רמז אחד ומורידים מהכוכבים. "ביטול" מחזיר צעד אחורה.',
      'אפשר להגדיל כל לוח בצביטה של שתי אצבעות.',
    ],
  },
  {
    id: 'levels',
    icon: '📶',
    title: 'רמות קושי',
    lines: [
      `חמש רמות: ${[1, 2, 3, 4, 5].map((d) => DIFFICULTY_LABEL[d as 1 | 2 | 3 | 4 | 5]).join(', ')}.`,
      'הרמה קובעת כמה הפאזל קשה, וגם כמה מטבעות הוא שווה.',
      `בכל משחק יש גם ${STAGE_COUNT} שלבים, ${STAGES_PER_LEVEL} בכל רמה. שלב אחד ברמה פותח גם את הרמה הבאה, ומי שמנוסה יכול לפתוח את כולן. במשחק חופשי הלוחות לא נגמרים.`,
    ],
  },
  {
    id: 'stars',
    icon: '🪙',
    title: 'כוכבים ומטבעות',
    lines: [
      'כל פאזל שפותרים מקבל ציון של 1 עד 3 כוכבים. כל כוכב שווה 100 מטבעות, כפול מספר הרמה. בקליל זה פי 1, ב־Krazy פי 5.',
      'במשחקי זמן: 3 כוכבים בזמן היעד, 2 עד פי 1.75 ממנו, 1 מעבר לזה. במשחקי ניחוש: לפי מספר הניסיונות.',
      'רמזים מגבילים: עד 2 רמזים לכל היותר 2 כוכבים, יותר מזה כוכב אחד. מי שמסיים תמיד מקבל לפחות כוכב, ובעשרת השלבים הראשונים הרמז הראשון חינם.',
      'אחרי כל משחק רואים בדיוק כמה קיבלת ולמה. עם המטבעות משחקים באולם הארקייד.',
    ],
  },
  {
    id: 'heat',
    icon: '🌶️',
    title: 'חריפות',
    lines: [
      'חריפות היא הרמה האישית שלך. היא רק עולה: לא מוציאים אותה, ולא מפסידים אותה.',
      `כל משחק שמסיימים נותן: ${([1, 2, 3, 4, 5] as const).map((d) => `${DIFFICULTY_LABEL[d]} ${HEAT_BASE[d]}`).join(', ')}. פחות כוכבים, קצת פחות חריפות, אבל תמיד מקבלים משהו.`,
      'שלב שנפתר בפעם הראשונה ומשחק יומי שווים פי 1.5. ימים ברצף מוסיפים עד 10 ליום.',
      'ניצחון בקרב שווה 40, ועד 80 מול יריב עם תואר גבוה משלך. קרב חוזר מול אותו יריב באותו יום שווה פחות.',
      `שלב שכבר נפתר, ומה שמעבר ל־${DAY_CAP} ביום ממשחקי יחיד, שווים עשירית.`,
      `יש ${TOP_LEVEL} רמות. בהתחלה עולים כמעט בכל משחק, ואחר כך לאט יותר. כל רמה נותנת 200 מטבעות, וכל תואר חדש 1,000. שום משחק לא ננעל בגללן.`,
      `התארים: ${HEAT_TITLES.map((t) => `${t.title} (${t.level})`).join(', ')}.`,
    ],
  },
  {
    id: 'daily',
    icon: '☀️',
    title: 'האתגר היומי',
    lines: [
      'כל יום יש שלושה משחקים קבועים, אותם לכולם: התשחץ ועוד שניים שמתחלפים.',
      `אפשר לשחק אותם ברמה רגועה או מאתגרת. פותרים את שלושתם ומקבלים בונוס של ${DAILY_BONUS * COINS_PER_STAR} מטבעות.`,
      'לכל משחק יש גם פאזל יומי משלו, כתוספת. הם נותנים מטבעות כרגיל אבל לא נחשבים לאתגר.',
      'ימים ברצף נספרים ופותחים הישגים.',
    ],
  },
  {
    id: 'duel',
    icon: '⚔️',
    title: 'חברים ותחרויות',
    lines: [
      'ב״חברים״ מוסיפים חבר או חברה בקישור או לפי שם משתמש. ב״משחקים״ בוחרים קרב, ומתחרים בכל אחד מהמשחקים על אותם לוחות בדיוק.',
      'הכול בלייב: שולחים הזמנה, הטלפון של הצד השני מצלצל, ומתחילים כששניכם בחדר. להזמנה יש שלוש דקות.',
      'משחקון אחד, הטוב משלוש או הטוב מחמש: כל סבב לוקח מי שפתר בפחות זמן, והראשון עם רוב הסבבים מנצח.',
      'המשחקונים בהגרלה, או שרואים אופציות וכל אחד מבטל אחת, או שבוחרים לבד.',
      'הראשון שפותר נכון עוצר את הסבב. בסודוקו, קשרים, נונוגרם, תשחץ וחדר בריחה טעות עוצרת את הלוח שלך ל־3 שניות.',
      'המטבעות לפי הנקודות והרמה, ולמנצח כפול. בלי לבבות ובלי רמזים.',
      'בסוף כל משחק רגיל יש גם ״שליחת אתגר״: קישור לאותו לוח בדיוק, גם למי שאין חשבון.',
    ],
  },
  {
    id: 'arcade',
    icon: '🕹️',
    title: 'אולם הארקייד',
    lines: [
      'המטבעות מהמשחקים שווים משחק במכונות. הם באים רק ממשחקים, ואף פעם לא נמכרים בכסף.',
      'במכונת המנוף מכוונים מעל קופסה ומורידים. ככל שהמנוף קרוב יותר למרכז, הסיכוי עולה.',
      `כל החמצה מחזקת את המנוף, ובניסיון ה־${SURE.box} הוא בטוח תופס.`,
      `מי בקופסה רואים רק כשפותחים אותה: ${(['common', 'rare', 'epic', 'wonderful'] as const).map((r) => `${RARITY_LABEL[r]} ${ODDS[r]}%`).join(', ')}. מופלא מובטח תוך ${WONDERFUL_IN} קופסאות באותה סדרה.`,
      'משיכה אחת ביום חינם, והמשיכה הראשונה בכלל בטוח תופסת. ביום ההולדת יש שלוש.',
      `שלושה אולמות: ${HALLS.map((h) => `${h.name} (רמה ${h.level}, ${coinsText(h.price)} למשיכה)`).join(', ')}. ובכל עונה מכונה מיוחדת שמתחלפת.`,
      'מכונות הכרטיסים (גלגל, קליעה, דוחפת מטבעות) נותנות 🎟️ לפי ביצוע. בדלפק מחליפים אותם בפרס שבוחרים, בלי מזל. גם קרבות נותנים כרטיסים.',
    ],
  },
  {
    id: 'krazyks',
    icon: '👾',
    title: 'קרייזיקים',
    lines: [
      `מפלצות קטנות שגרות באולם. יש ${SERIES.reduce((n, m) => n + m.krazyks.length, 0)}, בסדרות של שמונה, ולכל אחד שם ואופי.`,
      'בכל מכונה שישה. מי שאוסף את כולם מקבל שביעי, שאי אפשר להשיג אחרת.',
      `כפילות נשארת על המדף: נותנים אותה במתנה לחבר, או ממיסים לאבקת צ׳ילי (${(['common', 'rare', 'epic', 'wonderful'] as const).map((r) => `${RARITY_LABEL[r]} ${POWDER[r]}`).join(', ')}). באבקה מבשלים אחד שחסר.`,
      `האגדי עומד מאחורי הזכוכית. כל יום שמושכים בו נותן ניצוץ, ועם תפיסה שניים. ${SPARKS_FOR_NIGHT} ניצוצות פותחים את ליל האגדי.`,
      'מלווה: בוחרים קרייזיק אחד מהמדף, והוא בא למשחקים ומגיב לפי האופי שלו. בלי רמזים ובלי יתרון.',
      'במטבעות אפשר להבריק קרייזיק, ואז הוא נוצץ על המדף.',
    ],
  },
  {
    id: 'look',
    icon: '👗',
    title: 'הדמות והחבילות',
    lines: [
      'נגיעה בדמות פותחת את הארון: שיער, פנים, בגדים, חיות והילות. נגיעה במשהו שאין לך מודדת אותו.',
      'חבילות: פריטים בהפתעה במטבעות, גם נדירים שלא נמכרים לבד. הסיכויים כתובים לפני הקנייה, ואף פעם לא מקבלים משהו שכבר יש.',
      `ערכות צבע לכל האפליקציה בהגדרות: ${PALETTES.filter((p) => p.price).map((p) => `${p.name} (${coinsText(p.price)})`).join(', ')}.`,
      'שום דבר שקונים לא נותן יתרון במשחקים או בקרבות.',
    ],
  },
  {
    id: 'me',
    icon: '🙂',
    title: '״אני״ והניווט',
    lines: [
      'בסרגל למטה: בית, משחקים, האולם, חברים ו״אני״. לאתגר היומי מגיעים ממסך הבית.',
      '״אני״ הוא עלייך: הדמות והתואר, כמה פתרת, מה שיחקת לאחרונה, הישגים והקרייזיקים שלך. ההגדרות בגלגל השיניים.',
      'עם חשבון (הגדרות ← חשבון) ההתקדמות נשמרת גם בענן, ומחכה בכל טלפון שמתחברים בו. בלי חשבון היא שמורה רק על המכשיר.',
      'סימן השאלה בכל מסך ובכל משחק מפעיל סיור קצר על המסך.',
    ],
  },
  {
    id: 'achievements',
    icon: '🏆',
    title: 'הישגים',
    lines: [
      `יש ${ACHIEVEMENTS.filter((a) => achievementStars(a.id)).length} הישגים: פאזלים ראשונים, רצפים, רמת Krazy ועוד.`,
      `כל הישג נותן מטבעות, פעם אחת: בין ${coinsText(minAch * COINS_PER_STAR)} ל־${coinsText(maxAch * COINS_PER_STAR)}, לפי כמה הוא קשה.`,
    ],
  },
];

export function Guide() {
  const navigate = useNavigate();
  const [open, setOpen] = useState<string | null>('games');
  return (
    <div className="page page--tabs guide">
      <header className="guide__top">
        <button className="icon-btn" onClick={() => navigate(-1)} aria-label="חזרה">
          <IconBack />
        </button>
        <div>
          <h1 className="guide__title">איך זה עובד</h1>
          <p className="guide__sub">כל מה שצריך לדעת על Krazy</p>
        </div>
      </header>
      <div className="guide__list">
        {PARTS.map((p) => (
          <section key={p.id} className={`guide__part ${open === p.id ? 'is-open' : ''}`}>
            <button className="guide__head" onClick={() => setOpen(open === p.id ? null : p.id)} aria-expanded={open === p.id}>
              <span aria-hidden="true">{p.icon}</span>
              <b>{p.title}</b>
              <span className="guide__chev" aria-hidden="true">
                ‹
              </span>
            </button>
            {open === p.id && (
              <ul className="guide__lines">
                {p.lines.map((l, i) => (
                  <li key={i}>{gx(l)}</li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
      <TabBar />
    </div>
  );
}
