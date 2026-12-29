import { EVERY, PULL_PRICE } from '@krazy/economy';
import { krazyBoxUrl } from '@krazy/ui';
import { useNavigate } from 'react-router-dom';
import { useWallet } from '../app/wallet';
import { Coins } from '../components/Coin';

/** The arcade from the home screen, in one line: what is left for the next prize. */
export function ArcadeTeaser() {
  const { shelf, freePulls, coins, ready } = useWallet();
  const navigate = useNavigate();
  if (!ready) return null;
  const met = shelf.count.size, can = freePulls > 0 || coins >= PULL_PRICE;
  return (
    <button className={`hm__proj ${can ? 'is-ready' : ''}`} onClick={() => navigate(can ? '/arcade/claw' : '/arcade')}>
      <span className="hm__proj-art" aria-hidden="true">
        <img className="kzk" src={krazyBoxUrl('#ff5ca8')} width={50} height={50} alt="" />
      </span>
      <span className="hm__proj-body">
        <small>
          {met ? `${met} קרייזיקים · עוד ${EVERY - (met % EVERY)} לפרס` : 'מכונת המנוף'}
        </small>
        <b>{shelf.pulls ? 'מי בקופסה הבאה?' : 'מחכה לך קופסה ראשונה!'}</b>
      </span>
      <span className="hm__proj-go">{freePulls > 0 ? 'משיכה חינם' : can ? 'למכונה' : <>עוד <Coins n={PULL_PRICE - coins} size={13} /></>}</span>
    </button>
  );
}
