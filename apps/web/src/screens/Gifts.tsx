import { COINS_PER_STAR, wearById } from '@krazy/economy';
import { IconBack } from '@krazy/ui';
import { useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAvatar } from '../app/avatar';
import { isThing, presents, type Present } from '../app/giftBox';
import { useWallet } from '../app/wallet';
import { Coins } from '../components/Coin';
import { Purse } from '../components/Purse';
import { TabBar } from '../components/TabBar';
import { AvatarArt } from '../world/AvatarArt';
import '../styles/gifts.css';

const day = (at: number) => new Date(at).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric' });

/** The player's own library of gifts. */
export function Gifts() {
  const navigate = useNavigate(), { purchases, bonuses } = useWallet();
  const [more, setMore] = useState(false);
  const all = useMemo(() => presents(purchases, bonuses, COINS_PER_STAR), [purchases, bonuses]);
  const things = all.filter(isThing), small = all.filter((p) => !isThing(p));
  return (
    <div className="page page--tabs gb">
      <header className="guide__top">
        <span className="sub__back">
          <button className="icon-btn" onClick={() => navigate('/profile')} aria-label="חזרה">
            <IconBack />
          </button>
          <h1 className="page__title">המתנות שלי</h1>
        </span>
        <Purse />
      </header>
      {!all.length && (
        <div className="gb__none">
          <span aria-hidden="true">🎁</span>
          <p>כל מתנה ופרס יישמרו כאן.</p>
        </div>
      )}
      {things.length > 0 && (
        <ul className="gb__grid">
          {things.flatMap((p) => p.wear.map((w) => <Tile key={p.id + w} pic={<Wear id={w} />} name={wearById(w)!.name} from={p.why} at={p.at} onOpen={() => navigate('/me')} />))}
        </ul>
      )}
      {small.length > 0 && (
        <section className="gb__small">
          <h2>מטבעות וכרטיסים</h2>
          <ul>
            {(more ? small : small.slice(0, 6)).map((p) => (
              <li key={p.id}>
                <span>{p.why}</span>
                <b>
                  {p.coins > 0 && <Coins n={p.coins} sign="+" />}
                  {p.tickets > 0 && ` +${p.tickets} 🎟️`}
                </b>
                <time>{day(p.at)}</time>
              </li>
            ))}
          </ul>
          {small.length > 6 && !more && (
            <button className="gb__more" onClick={() => setMore(true)}>
              עוד {small.length - 6}
            </button>
          )}
        </section>
      )}
      <TabBar />
    </div>
  );
}
function Wear({ id }: { id: string }) {
  const avatar = useAvatar();
  return (
    <svg viewBox="-42 -86 84 92" width={78} height={78} aria-hidden="true">
      <AvatarArt a={{ ...avatar, aura: null, extra: null, pet: null, [wearById(id)!.slot]: id }} />
    </svg>
  );
}
function Tile({ pic, name, from, at, onOpen }: { pic: ReactNode; name: string; from: string; at: number; onOpen(): void }) {
  return (
    <li>
      <button className="gb__tile" onClick={onOpen}>
        {pic}
        <b>{name}</b>
        <small>{from}</small>
        <time>{day(at)}</time>
      </button>
    </li>
  );
}
