import { dayPlus, FREEZES, MEND_FROM, mendPrice } from '@krazy/economy';
import { localDay } from '@krazy/game-sdk';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { sfx } from '../app/sound';
import { useWallet } from '../app/wallet';
import { Coins } from './Coin';
import { Sheet } from './Sheet';
import '../styles/trail.css';

const LETTERS = ['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ש'];

/** Days in a row: the count, and under it the last week, the month's freezes, and a mend for one that was missed. */
export function Days({ cell = false }: { /** One number among others, on the player's page. */ cell?: boolean }) {
  const { row, coins, mend, palMend } = useWallet();
  const [open, setOpen] = useState(false);
  const today = localDay();
  const week = Array.from({ length: 7 }, (_, i) => dayPlus(today, i - 6));
  const price = row.mend ? mendPrice(row.mend.missed.length) : 0;
  const says = row.mend && !row.today ? 'הרצף נקטע, אפשר לתקן' : row.days ? (row.days === 1 ? 'יום ברצף' : `${row.days} ימים ברצף`) : 'להתחיל רצף';
  return (
    <>
      {cell ? (
        <button onClick={() => setOpen(true)} aria-haspopup="dialog">
          <b>{row.days}</b>
          <span>{row.mend && !row.today ? 'לתקן את הרצף ‹' : 'ימים ברצף ‹'}</span>
        </button>
      ) : (
        <button className={`what days ${row.mend ? 'is-broken' : ''}`} onClick={() => setOpen(true)} aria-haspopup="dialog">
          {says}
          {row.today && ' ✓'} <i aria-hidden="true">‹</i>
        </button>
      )}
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
            {palMend && row.mend && (
              <button className="k-btn k-btn--primary" onClick={() => void palMend().then(() => sfx.win())}>
                🛟 המלווה שלך מציל {row.mend.days} ימים, חינם
              </button>
            )}
            {row.mend && !palMend && (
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
                <small>יום בלי משחק לא שובר את הרצף. שתיים מתנה בתחילת כל חודש, והן נכנסות לפעולה לבד.</small>
              </span>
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
