import { ACHIEVEMENTS, achievementStars, DAILY_BONUS, landPrice, PALETTES, PRIZE_ITEMS, TOWN_SIZES } from '@krazy/economy';
import { IconBack } from '@krazy/ui';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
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
const minAch = Math.min(...ACHIEVEMENTS.map((a) => achievementStars(a.id)));

/** Everything about Krazy, in short parts she can open one at a time. */
const PARTS: readonly Part[] = [
  {
    id: 'games',
    icon: '🎮',
    title: 'המשחקים',
    lines: [
      `יש ${registry.list().length} משחקים בשבע קטגוריות: מילים, היגיון, מספרים, גאוגרפיה, זיכרון ועוד.`,
      'בכל משחק סימן השאלה למעלה מסביר את החוקים. בפעם הראשונה ההסבר נפתח לבד.',
      'כפתור "רמז" עוזר כשנתקעים, אבל מוריד מהכוכבים. "ביטול" מחזיר צעד אחורה.',
      'אפשר להגדיל כל לוח בצביטה של שתי אצבעות.',
    ],
  },
  {
    id: 'levels',
    icon: '📶',
    title: 'רמות קושי',
    lines: [
      `חמש רמות: ${[1, 2, 3, 4, 5].map((d) => DIFFICULTY_LABEL[d as 1 | 2 | 3 | 4 | 5]).join(', ')}.`,
      'הרמה קובעת כמה הפאזל קשה, וגם כמה כוכבים הוא שווה.',
      'בכל משחק יש גם מסלול שלבים: מתחילים קל ומתקדמים, שלב אחרי שלב.',
    ],
  },
  {
    id: 'stars',
    icon: '⭐',
    title: 'כוכבים',
    lines: [
      'כל פאזל שפותרים נותן 1 עד 3 כוכבים, כפול מספר הרמה. בקליל זה פי 1, ב־Krazy פי 5.',
      'במשחקי זמן: 3 כוכבים בזמן היעד, 2 עד פי 1.75 ממנו, 1 מעבר לזה. במשחקי ניחוש: לפי מספר הניסיונות.',
      'רמזים מגבילים: עד 2 רמזים לכל היותר 2 כוכבים, 3–4 רמזים כוכב אחד, 5 ומעלה בלי כוכבים.',
      'אחרי כל משחק רואים בדיוק כמה קיבלת ולמה. הכוכבים עפים לעולם שלך.',
    ],
  },
  {
    id: 'daily',
    icon: '☀️',
    title: 'האתגר היומי',
    lines: [
      'כל יום יש שלושה משחקים קבועים, אותם לכולם: התשחץ ועוד שניים שמתחלפים.',
      `פותרים את שלושתם ומקבלים בונוס של ${DAILY_BONUS} ★.`,
      'לכל משחק יש גם פאזל יומי משלו, כתוספת. הם נותנים כוכבים כרגיל אבל לא נחשבים לאתגר.',
      'ימים ברצף נספרים ופותחים הישגים.',
    ],
  },
  {
    id: 'duel',
    icon: '⚔️',
    title: 'דו־קרב',
    lines: [
      'בסוף כל משחק אפשר לשלוח "אתגר על אותו פאזל". מי שמקבלת את הקישור משחקת בדיוק את אותו לוח ורואה את התוצאה שלך.',
      'גם הפאזלים היומיים זהים לכולם, אז כל יום הוא דו־קרב.',
    ],
  },
  {
    id: 'world',
    icon: '🏙️',
    title: 'העולם שלך',
    lines: [
      'בכוכבים בונים עיר. בחנות קונים בניינים, וכל מה שקונים מוצב מיד בעיר. אפשר להזיז, לסובב או להחזיר למחסן.',
      'אפשר לתת לעולם שם: נוגעים בכותרת שלמעלה.',
      `העיר נפתחת בשלבים: הרחוב, הכיכר, הגן והחוף. כדי לפתוח שלב חדש בונים שלושה בניינים שונים בשלב הקודם, ואז משלמים על האזור (${landPrice(1)}, ${landPrice(2)} ו־${landPrice(3)} ★).`,
      'בחנות מופיעים רק הבניינים של השלבים שפתחת.',
      `אחרי ארבעת השלבים אפשר להרחיב עוד ועוד רובעים, החל מ־${landPrice(4)} ★.`,
      'כשכל הבניינים עומדים נפתח הבית על הגבעה, ואחריו אפשר להדליק את אורות הערב.',
    ],
  },
  {
    id: 'paths',
    icon: '🌿',
    title: 'שבילים וגינון',
    lines: [
      'בחנות, בשלב הראשון, יש שבילים (1 ★), דשא (1 ★) ופרחי בר (2 ★). בוחרים אחד, ובעיר מניחים אותו משבצת אחרי משבצת. נגיעה נוספת מרימה, ואז אפשר להניח שוב בחינם.',
      'התושבים הולכים רק בכבישים ובשבילים, ונכנסים רק לבניינים ששביל או כביש מגיע אליהם. שבילים טובים, עיר חיה.',
    ],
  },
  {
    id: 'people',
    icon: '👥',
    title: 'תושבים',
    lines: [
      'בתים מביאים משפחות, וחנויות ומבני ציבור מביאים עוד כמה אנשים. המד בראש העיר מראה כמה תושבים יש.',
      `העיר גדלה בדרגות: ${TOWN_SIZES.map((t) => t.name).join(' ← ')}.`,
      'תושבים מטיילים, נכנסים לבתים ולחנויות ויוצאים. מעל כל בניין רואים כמה אנשים בפנים.',
      'נגיעה בתושב והוא יגיד משהו.',
    ],
  },
  {
    id: 'requests',
    icon: '💌',
    title: 'בקשות התושבים',
    lines: [
      'מדי פעם תושב מבקש משהו: בניין מסוים או רובע חדש. מעליו יש סימן !, ואפשר לראות את כל הבקשות בכפתור "בקשות".',
      'עד שלוש בקשות בבת אחת. כשבונים את מה שביקשו מקבלים תודה בכוכבים, ואוספים אותה מרשימת הבקשות.',
    ],
  },
  {
    id: 'wheel',
    icon: '🎁',
    title: 'הסיבוב היומי ומה עוד קונים',
    lines: [
      'פעם ביום, חינם: סיבוב שנותן כמה כוכבים, "כמעט", או קישוט מיוחד לעיר. אי אפשר לקנות עוד סיבובים.',
      `קישוטים מיוחדים (${PRIZE_ITEMS.map((i) => i.name).join(', ')}) נמכרים בחנות בלשונית "מיוחדים", ב־${Math.min(...PRIZE_ITEMS.map((i) => i.price))} עד ${Math.max(...PRIZE_ITEMS.map((i) => i.price))} ★.`,
      `ערכות צבע לכל האפליקציה בהגדרות: ${PALETTES.filter((p) => p.price).map((p) => `${p.name} (${p.price} ★)`).join(', ')}. קונים פעם אחת ומחליפים מתי שרוצים.`,
    ],
  },
  {
    id: 'design',
    icon: '✏️',
    title: 'לעצב את העיר',
    lines: [
      'כפתור "עיצוב" בעיר פותח שתי אפשרויות: לבנות מאפס, או עיצובים שמורים.',
      'לבנות מאפס מחזיר הכול למחסן, ומגש בתחתית המסך מציב פריט אחרי פריט. אפשר לבטל ולחזור לעיר כמו שהייתה.',
      'עיצוב שמור זוכר איפה כל דבר עמד, ואפשר להחזיר אותו בנגיעה.',
    ],
  },
  {
    id: 'achievements',
    icon: '🏆',
    title: 'הישגים',
    lines: [
      `יש ${ACHIEVEMENTS.length} הישגים: פאזלים ראשונים, רצפים, רמת Krazy, בנייה בעיר ועוד.`,
      `כל הישג נותן כוכבים, פעם אחת: בין ${minAch} ל־${maxAch} ★, לפי כמה הוא קשה.`,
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
                  <li key={i}>{l}</li>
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
