import { DAILY_BONUS, COINS_PER_STAR, EVERY, EVERY_TICKETS, PULL_PRICE, SPARKS_FOR_NIGHT } from '@krazy/economy';
import { useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { coinsText } from './Coin';
import { Sheet } from './Sheet';

/** Everything that is counted here: what it is, where it comes from, what it is for. One text for each, wherever it is met. */
const THINGS = {
  coins: { icon: '🪙', title: 'מטבעות', from: `מכל משחק שפותרים, ועוד ${coinsText(DAILY_BONUS * COINS_PER_STAR)} על שלושת היומיים.`, use: `משחק במכונות של האולם (משיכה במנוף עולה ${coinsText(PULL_PRICE)}) וחבילות לדמות. אף פעם לא נמכרים בכסף.` },
  heat: { icon: '🌶️', title: 'חריפות', from: 'מכל משחק שמסיימים. רמה קשה נותנת יותר.', use: 'זו הרמה שלך. היא לא יורדת ולא מבזבזים אותה, והיא מביאה למנוף קרייזיקים חדשים.' },
  tickets: { icon: '🎟️', title: 'כרטיסים', from: `מהגלגל, מהקליעה, מהפצ׳ינקו ומקרבות, ו־${EVERY_TICKETS} על כל ${EVERY} קרייזיקים חדשים.`, use: 'בדלפק בוחרים איתם פרס מדויק, בלי מזל.' },
  sparks: { icon: '✨', title: 'ניצוצות', from: 'ניצוץ בכל יום שמושכים במנוף, ושניים אם גם תפסת.', use: `${SPARKS_FOR_NIGHT} ניצוצות פותחים את ליל האגדי.` },
  powder: { icon: '🧂', title: 'אבקת צ׳ילי', from: 'מקרייזיק כפול שממיסים.', use: 'מבשלים ממנה קרייזיק שחסר לך, ובוחרים איזה.' },
  streak: { icon: '📅', title: 'ימים ברצף', from: 'יום שבו פותרים לפחות משחק אחד נספר.', use: 'רצפים ארוכים פותחים הישגים, וכל הישג נותן מטבעות.' },
} as const;
export type Thing = keyof typeof THINGS;

/** The count itself is the button: a tap says what it is. */
export function What({ id, className = '', children }: { id: Thing; className?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const t = THINGS[id];
  return (
    <>
      <button className={`what ${className}`} onClick={() => setOpen(true)} aria-haspopup="dialog" title={`מה זה ${t.title}?`}>
        {children}
        <i aria-label={`מה זה ${t.title}?`}>?</i>
      </button>
      {createPortal(
        <Sheet open={open} onClose={() => setOpen(false)} label={t.title}>
          <div className="what__card">
            <span aria-hidden="true">{t.icon}</span>
            <h2>{t.title}</h2>
            <p>
              <b>מאיפה? </b>
              {t.from}
            </p>
            <p>
              <b>בשביל מה? </b>
              {t.use}
            </p>
            <button className="k-btn k-btn--primary" onClick={() => setOpen(false)}>
              הבנתי
            </button>
          </div>
        </Sheet>,
        document.body,
      )}
    </>
  );
}
