import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { install, installTold, keptTold, tellKept, useInstall, useKept, useLine } from '../app/net';
import { Sheet } from './Sheet';
import '../styles/net.css';

/** A short word when the net goes or comes back, and once when the app no longer needs it. */
export function NetWord() {
  const line = useLine(), kept = useKept(), was = useRef(line);
  const [say, setSay] = useState<string | null>(null);
  useEffect(() => {
    if (was.current !== line) setSay(line ? 'החיבור חזר ✓' : kept ? '✈️ אין רשת. ממשיכים לשחק לבד כרגיל' : '✈️ אין רשת כרגע');
    else if (!line) setSay('✈️ אין רשת. ממשיכים לשחק לבד כרגיל');
    was.current = line;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [line]);
  useEffect(() => {
    if (!kept || keptTold()) return;
    tellKept();
    setSay('✈️ Krazy מוכן גם בלי אינטרנט');
  }, [kept]);
  useEffect(() => {
    if (!say) return;
    const t = window.setTimeout(() => setSay(null), 3_600);
    return () => window.clearTimeout(t);
  }, [say]);
  return say ? createPortal(<p className="net-word" role="status">{say}</p>, document.body) : null;
}
/** On the screens that are about other people. Nothing at all while there is a net. */
export function NeedsNet({ what = 'חברים ומשחקים ברשת' }: { what?: string }) {
  if (useLine()) return null;
  return (
    <p className="net-need" role="status">
      <span aria-hidden="true">✈️</span>
      <span>
        <b>אין רשת כרגע</b>
        <small>{what} יחזרו עם החיבור. בינתיים אפשר לשחק לבד, במסע ובארקייד.</small>
      </span>
    </p>
  );
}

function Steps() {
  const how = useInstall();
  if (how === 'in') return <p className="inst__ok">Krazy כבר על מסך הבית ✓</p>;
  if (how === 'ask')
    return (
      <button className="k-btn k-btn--primary" onClick={() => void install()}>
        להתקין עכשיו
      </button>
    );
  const steps = how === 'apple' ? ['לוחצים על כפתור השיתוף של הדפדפן', 'גוללים ובוחרים ״הוספה למסך הבית״', 'לוחצים ״הוספה״, ופותחים מהסמל החדש'] : ['פותחים את התפריט של הדפדפן', 'בוחרים ״התקנת האפליקציה״ או ״הוספה למסך הבית״', 'פותחים מהסמל החדש'];
  return (
    <ol className="inst__steps">
      {steps.map((s, i) => (
        <li key={s}>
          <i aria-hidden="true">{i === 0 && how === 'apple' ? <Share /> : i + 1}</i>
          {s}
        </li>
      ))}
    </ol>
  );
}
const Share = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M12 15V3M8 7l4-4 4 4M7 10H5v11h14V10h-2" />
  </svg>
);
/** How to put it on the home screen, from the offer at home. */
export function InstallSheet({ open, onClose }: { open: boolean; onClose(): void }) {
  const close = () => (installTold(), onClose());
  return createPortal(
    <Sheet open={open} onClose={close} label="להוסיף למסך הבית">
      {open && (
        <div className="inst">
          <img src={`${import.meta.env.BASE_URL}icons/icon-192.png?v=4`} width={72} height={72} alt="" />
          <h2>Krazy על מסך הבית</h2>
          <p>נפתח במסך מלא כמו אפליקציה, ועובד גם במצב טיסה.</p>
          <Steps />
          <button className="k-btn k-btn--secondary" onClick={close}>
            הבנתי
          </button>
        </div>
      )}
    </Sheet>,
    document.body,
  );
}
/** The same in the settings, with what this phone already has. */
export function AppCard() {
  const kept = useKept(), line = useLine();
  return (
    <>
      <section className="settings__card">
        <h2>על מסך הבית</h2>
        <Steps />
      </section>
      <section className="settings__card">
        <h2>בלי אינטרנט</h2>
        <p className={kept ? 'inst__ok' : ''}>{kept ? 'מוכן ✓ כל המשחקים שמורים בטלפון הזה.' : line ? 'עוד מורידים. כמה דקות עם חיבור, ואז זה מוכן.' : 'עוד לא ירד כולו. צריך חיבור פעם אחת.'}</p>
        <ul className="inst__list">
          <li>
            <b>עובד תמיד:</b> כל המשחקים לבד, היומי, המסע, הארקייד והקרייזיקים.
          </li>
          <li>
            <b>מחכה לרשת:</b> חברים, משחקים ברשת ושמירה בענן. מה ששיחקת עולה לבד כשהחיבור חוזר.
          </li>
        </ul>
      </section>
    </>
  );
}
