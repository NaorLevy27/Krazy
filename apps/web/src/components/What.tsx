import { DAILY_BONUS, DAILY_BONUS_HARD, COINS_PER_STAR, PULL_PRICE, SPARKS_FOR_NIGHT } from '@krazy/economy';
import { useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { coinsText } from './Coin';
import { Sheet } from './Sheet';

/** Everything that is counted here: what it is, where it comes from, what it is for. One text for each, wherever it is met. */
const THINGS = {
  coins: { icon: '🪙', title: 'מטבעות', from: `מכל משחק שפותרים, ועוד ${coinsText(DAILY_BONUS * COINS_PER_STAR)} על שלושת היומיים (${coinsText(DAILY_BONUS_HARD * COINS_PER_STAR)} ברמת מאתגר).`, use: `משחק במכונות של האולם (משיכה במנוף עולה ${coinsText(PULL_PRICE)}) ודברים פשוטים בחנות, לדמות ולארקייד. אף פעם לא נמכרים בכסף.` },
  heat: { icon: '🌶️', title: 'חריפות', from: 'מכל משחק שמסיימים. רמה קשה נותנת יותר.', use: 'זו הרמה שלך. היא לא יורדת ולא מבזבזים אותה, והיא פותחת פרקים במסע.' },
  tickets: { icon: '🎟️', title: 'כרטיסים', from: `קצת מכל משחק שמסיימים, ועוד מקרבות, וממכונות הכרטיסים באולם.`, use: 'בדלפק ובחנות בוחרים איתם פרס מדויק, ואפשר לשלם בהם על משיכה במנוף.' },
  sparks: { icon: '✨', title: 'ניצוצות', from: 'ניצוץ בכל יום שמושכים במנוף, ושניים אם גם תפסת.', use: `${SPARKS_FOR_NIGHT} ניצוצות פותחים את ליל הזהב.` },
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
