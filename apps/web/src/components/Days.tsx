import { dayPlus, FREEZE_PRICE, FREEZES, MEND_FROM, mendPrice } from '@krazy/economy';
import { localDay } from '@krazy/game-sdk';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { sfx } from '../app/sound';
import { useWallet } from '../app/wallet';
import { Coins } from './Coin';
import { Sheet } from './Sheet';
import '../styles/trail.css';

const LETTERS = ['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ש'];

/** Days in a row: the count, and under it the last week, a freeze for a day off, and a mend for one that was missed. */
export function Days() {
  const { row, coins, buyFreeze, mend } = useWallet();
  const [open, setOpen] = useState(false);
  const today = localDay();
  const week = Array.from({ length: 7 }, (_, i) => dayPlus(today, i - 6));
  const price = row.mend ? mendPrice(row.mend.missed.length) : 0;
  const says = row.mend && !row.today ? 'הרצף נקטע, אפשר לתקן' : row.days ? (row.days === 1 ? 'יום ברצף' : `${row.days} ימים ברצף`) : 'להתחיל רצף';
  return (
    <>
      <button className={`what days ${row.mend ? 'is-broken' : ''}`} onClick={() => setOpen(true)} aria-haspopup="dialog">
        {says}
        {row.today && ' ✓'} <i aria-hidden="true">‹</i>
      </button>
      {createPortal(
        <Sheet open={open} onClose={() => setOpen(false)} label="ימים ברצף">
          <div className="what__card">
            <h2>{row.days === 1 ? 'יום אחד ברצף' : row.days ? `${row.days} ימים ברצף` : 'ימים ברצף'}</h2>
            <ol className="days__week">
              {week.map((d) => (
                <li key={d} className={row.played.has(d) ? 'is-on' : row.covered.has(d) ? 'is-ice' : d === today ? 'is-now' : ''}>
                  <small>{LETTERS[new Date(`${d}T12:00`).getDay()]}</small>
                  <span aria-label={row.played.has(d) ? 'שיחקת' : row.covered.has(d) ? 'הוקפא' : 'לא שיחקת'}>{row.played.has(d) ? '✓' : row.covered.has(d) ? '❄️' : '·'}</span>
                </li>
              ))}
            </ol>
            <p>יום נספר כשפותרים בו לפחות משחק אחד. רצפים ארוכים פותחים הישגים.</p>
            {row.mend && (
              <button className="k-btn k-btn--primary" disabled={coins < price} onClick={() => void mend().then((ok) => ok && sfx.win())}>
                {coins < price ? <>לתיקון חסרים <Coins n={price - coins} /></> : <>להחזיר {row.mend.days} ימים ב־<Coins n={price} /></>}
              </button>
            )}
            <div className="days__freeze">
              <span aria-hidden="true">❄️</span>
              <span>
                <b>
                  הקפאה · {row.freezes}/{FREEZES}
                </b>
                <small>יום שלא שיחקת בו לא ישבור את הרצף. נכנסת לפעולה לבד.</small>
              </span>
              <button className="k-btn k-btn--secondary" disabled={row.freezes >= FREEZES || coins < FREEZE_PRICE} onClick={() => void buyFreeze().then((ok) => ok && sfx.coin())}>
                {row.freezes >= FREEZES ? 'מלא' : <Coins n={FREEZE_PRICE} />}
              </button>
            </div>
            <small className="days__note">
              יש לך <Coins n={coins} />. רצף של {MEND_FROM} ימים ומעלה אפשר גם לתקן, עד יומיים אחרי.
            </small>
          </div>
        </Sheet>,
        document.body,
      )}
    </>
  );
}
