import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { mayOpen } from '../app/places';
import { store } from '../app/store';
import { sfx } from '../app/sound';
import { useWallet } from '../app/wallet';
import { Coins } from '../components/Coin';
import { Confetti } from '../components/Confetti';
import { statueUrl } from '@krazy/ui';

const SEEN = 'arcade:open';
/** Once, for whoever played before: the city is closed, the arcade is open, and nothing was lost. */
export function Opening() {
  const { ready, results, purchases, coins, city } = useWallet();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!ready || open) return;
    let alive = true;
    void store.seen(SEEN).then((seen) => {
      if (seen || !alive) return;
      // Someone new has nothing to be told about.
      if (!purchases.length && results.length < 2) return void (results.length && store.markSeen(SEEN));
      if (!mayOpen()) return;
      setOpen(true);
      sfx.reveal('epic');
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);
  if (!open) return null;
  const close = (to?: string) => {
    void store.markSeen(SEEN);
    setOpen(false);
    if (to) navigate(to);
  };
  return createPortal(
    <div className="opening" role="dialog" aria-modal="true" aria-label="אולם הארקייד נפתח">
      <Confetti pieces={26} balloons={0} />
      <div className="opening__card">
        <div className="opening__cast" aria-hidden="true">
          {(['zip', 'crossword', 'sudoku'] as const).map((id, i) => (
            <img key={id} className="kzk" src={statueUrl(id, i + 2)} width={72} height={96} alt="" />
          ))}
        </div>
        <h2>אולם הארקייד נפתח!</h2>
        <p>העיר נסגרת, והכול חוזר אליך. כל כוכב הפך ל־100 מטבעות, ובהם משחקים במכונת המנוף וממלאים ארקייד משלך.</p>
        <dl>
          {city.coins > 0 && (
            <div>
              <dt>מה שבנית בעיר</dt>
              <dd>
                <Coins n={city.coins} sign="+" size={16} />
              </dd>
            </div>
          )}
          {city.stock > 0 && (
            <div>
              <dt>עץ ואבן</dt>
              <dd>
                <Coins n={city.stock} sign="+" size={16} />
              </dd>
            </div>
          )}
          <div className="is-total">
            <dt>עכשיו יש לך</dt>
            <dd>
              <Coins n={coins} size={20} />
            </dd>
          </div>
        </dl>
        {city.founder && <p className="opening__gift">🧥 ומתנה למי שבנה עיר: ז׳קט מייסד האולם. הוא מחכה בארון, ואי אפשר להשיג אותו יותר.</p>}
        <button className="k-btn k-btn--primary k-btn--block" onClick={() => close('/arcade')} autoFocus>
          לאולם!
        </button>
        <button className="opening__later" onClick={() => close()}>
          אחר כך
        </button>
      </div>
    </div>,
    document.body,
  );
}
