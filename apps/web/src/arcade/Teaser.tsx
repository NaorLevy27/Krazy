import { pullPrice, seriesById, SET } from '@krazy/economy';
import { krazyBoxUrl } from '@krazy/ui';
import { useNavigate } from 'react-router-dom';
import { useWallet } from '../app/wallet';
import { Coins } from '../components/Coin';
import { nextMissing } from './next';

/** The arcade from the home screen, in one line: the one nearest to being caught. */
export function ArcadeTeaser() {
  const { shelf, machines, freePulls, coins, ready } = useWallet();
  const navigate = useNavigate();
  if (!ready) return null;
  const next = nextMissing(shelf, machines);
  if (!next) return null;
  const s = seriesById(next.series)!, price = pullPrice(next.series), can = freePulls > 0 || coins >= price;
  return (
    <button className={`hm__proj ${can ? 'is-ready' : ''}`} onClick={() => navigate(can ? `/arcade/${next.series}` : '/arcade')}>
      <span className="hm__proj-art" aria-hidden="true">
        <img className="kzk" src={krazyBoxUrl(s.color)} width={50} height={50} alt="" />
      </span>
      <span className="hm__proj-body">
        <small>
          {s.label} · {next.have}/{SET.length}
        </small>
        <b>{shelf.pulls ? 'מי בקופסה הבאה?' : 'מחכה לך קופסה ראשונה!'}</b>
      </span>
      <span className="hm__proj-go">{freePulls > 0 ? 'משיכה חינם' : can ? 'למכונה' : <>עוד <Coins n={price - coins} size={13} /></>}</span>
    </button>
  );
}
