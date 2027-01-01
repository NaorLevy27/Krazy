import { COINS_PER_STAR, FAREWELL_ID, RARITY_NAME, wearById } from '@krazy/economy';
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { saveAvatar, useAvatar } from '../app/avatar';
import { presents } from '../app/giftBox';
import { mayOpen } from '../app/places';
import { sfx } from '../app/sound';
import { store } from '../app/store';
import { useWallet } from '../app/wallet';
import { Coins } from '../components/Coin';
import { useOnline } from '../online/account';
import { AvatarArt } from '../world/AvatarArt';

const SEEN = 'farewell:told';
/** The characters left the game. What they were worth comes back once, and this says so, once. */
export function Farewell() {
  const { ready, bonusIds, purchases, bonuses, farewell } = useWallet(), { session, syncedAt } = useOnline(), { pathname } = useLocation();
  const avatar = useAvatar(), navigate = useNavigate(), [open, setOpen] = useState(false);
  const given = bonusIds.has(FAREWELL_ID), here = ready && (!session || syncedAt > 0);
  useEffect(() => {
    // Only once the save from the cloud is here, or what is in it would be missed.
    if (here && !given) void farewell();
  }, [here, given, farewell]);
  const what = useMemo(() => (given ? presents(purchases, bonuses, COINS_PER_STAR).find((p) => p.id === FAREWELL_ID) : undefined), [given, purchases, bonuses]);
  const home = pathname === '/', has = what !== undefined;
  useEffect(() => {
    if (!has || !home || open) return;
    let alive = true;
    void store.seen(SEEN).then((seen) => {
      if (seen || !alive || !mayOpen()) return;
      setOpen(true);
      sfx.reveal('epic');
    });
    return () => {
      alive = false;
    };
  }, [has, home, open]);
  if (!open || !what) return null;
  const close = (to?: string) => {
    void store.markSeen(SEEN);
    setOpen(false);
    if (to) navigate(to);
  };
  const w = what.wear[0] ? wearById(what.wear[0]) : undefined, had = what.coins > 0 || w !== undefined;
  return createPortal(
    <div className="opening" role="dialog" aria-modal="true" aria-label="הארקייד משתנה">
      <div className="opening__card">
        {w && (
          <svg className="opening__wear" viewBox="-42 -86 84 92" width={130} height={142} aria-hidden="true">
            <AvatarArt a={{ ...avatar, [w.slot]: w.id }} cheer />
          </svg>
        )}
        <h2>{had ? 'הקרייזיקים יצאו לדרך' : 'אבקת הצ׳ילי הפכה לכרטיסים'}</h2>
        <p>{had ? 'הם כבר לא חלק מהמשחק. מעכשיו במרכז: הדמות שלך, הפסלים, המכונות והסטים. כל מה שהיה לך בהם חזר אליך.' : 'מעכשיו כל משחק נותן כרטיסים, ובדלפק הפרסים בוחרים איתם בדיוק מה שרוצים.'}</p>
        <dl>
          {what.coins > 0 && (
            <div>
              <dt>מטבעות</dt>
              <dd>
                <Coins n={what.coins} sign="+" size={18} />
              </dd>
            </div>
          )}
          {what.tickets > 0 && (
            <div>
              <dt>כרטיסים{had ? ', גם על האבקה' : ''}</dt>
              <dd>
                <bdi dir="ltr">+{what.tickets.toLocaleString('he-IL')}</bdi> 🎟️
              </dd>
            </div>
          )}
          {w && (
            <div>
              <dt>מתנת פרידה</dt>
              <dd>
                {w.name} · {RARITY_NAME[w.rarity]}
              </dd>
            </div>
          )}
        </dl>
        <button className="k-btn k-btn--primary k-btn--block" onClick={() => (w && saveAvatar({ ...avatar, [w.slot]: w.id }), close())} autoFocus>
          {w ? 'ללבוש ולהמשיך' : 'יופי!'}
        </button>
        <button className="opening__later" onClick={() => close('/arcade/prizes')}>
          לדלפק הפרסים
        </button>
      </div>
    </div>,
    document.body,
  );
}
