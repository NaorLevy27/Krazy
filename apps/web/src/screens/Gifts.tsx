import { COINS_PER_STAR, krazykAt, readKrazyk, wearById } from '@krazy/economy';
import { IconBack } from '@krazy/ui';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { KrazykPic } from '../arcade/KrazykPic';
import { useAvatar } from '../app/avatar';
import { isThing, presents, type Present } from '../app/giftBox';
import { useWallet } from '../app/wallet';
import { Coins } from '../components/Coin';
import { Purse } from '../components/Purse';
import { TabBar } from '../components/TabBar';
import { useOnline } from '../online/account';
import { recentGifts } from '../online/gifts';
import { iso } from '../online/names';
import { AvatarArt } from '../world/AvatarArt';
import '../styles/gifts.css';

/** Who sent what, kept in the save: the server only remembers the last weeks. */
const NAMES = 'krazy.giftnames';
const readNames = (): Readonly<Record<string, string>> => {
  try {
    return JSON.parse(localStorage.getItem(NAMES) ?? '{}') as Record<string, string>;
  } catch {
    return {};
  }
};
type Kind = 'all' | 'friend' | 'prize';
const TABS: readonly (readonly [Kind, string])[] = [['all', 'הכול'], ['friend', 'מחברים'], ['prize', 'פרסים']];
const day = (at: number) => new Date(at).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric' });

/** The player's own library of gifts: from friends, and from the game. */
export function Gifts() {
  const navigate = useNavigate(), { purchases, bonuses } = useWallet(), { session } = useOnline();
  const [kind, setKind] = useState<Kind>('all'), [names, setNames] = useState(readNames), [more, setMore] = useState(false);
  useEffect(() => {
    if (!session) return;
    void recentGifts().then((all) => {
      const next = { ...readNames(), ...Object.fromEntries(all.filter((g) => !g.mine).map((g) => [g.id, g.name])) };
      setNames(next);
      try {
        localStorage.setItem(NAMES, JSON.stringify(next));
      } catch {
        // Asked again next time.
      }
    }, () => undefined);
  }, [session]);
  const all = useMemo(() => presents(purchases, bonuses, COINS_PER_STAR), [purchases, bonuses]);
  const shown = all.filter((p) => kind === 'all' || p.from === kind), things = shown.filter(isThing), small = shown.filter((p) => !isThing(p));
  const from = (p: Present) => (p.from === 'friend' ? (names[p.gift!] ? `מ${iso(names[p.gift!]!)}` : 'מחבר') : p.why);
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
      <div className="fr-tabs" role="radiogroup" aria-label="אילו מתנות">
        {TABS.map(([id, label]) => (
          <button key={id} role="radio" aria-checked={kind === id} className={kind === id ? 'is-on' : ''} onClick={() => setKind(id)}>
            {label} {all.filter((p) => id === 'all' || p.from === id).length}
          </button>
        ))}
      </div>
      {!shown.length && (
        <div className="gb__none">
          <span aria-hidden="true">🎁</span>
          <p>{kind === 'friend' ? 'כשחבר ישלח לך קרייזיק, הוא יופיע כאן עם השם שלו.' : 'כל מתנה ופרס יישמרו כאן.'}</p>
        </div>
      )}
      {things.length > 0 && (
        <ul className="gb__grid">
          {things.flatMap((p) => [
            ...p.krazyks.map((k) => <Tile key={p.id + k} pic={<Krazyk of={k} />} name={krazykAt(readKrazyk(k)!.series, readKrazyk(k)!.i).name} from={from(p)} at={p.at} friend={p.from === 'friend'} onOpen={() => navigate('/shelf/all')} />),
            ...p.wear.map((w) => <Tile key={p.id + w} pic={<Wear id={w} />} name={wearById(w)!.name} from={from(p)} at={p.at} onOpen={() => navigate('/me')} />),
          ])}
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
                  {p.dust > 0 && ` +${p.dust} ✨`}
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
const Krazyk = ({ of }: { of: string }) => <KrazykPic machine={readKrazyk(of)!.series} i={readKrazyk(of)!.i} size={78} mute />;
function Wear({ id }: { id: string }) {
  const avatar = useAvatar();
  return (
    <svg viewBox="-42 -86 84 92" width={78} height={78} aria-hidden="true">
      <AvatarArt a={{ ...avatar, aura: null, extra: null, pet: null, [wearById(id)!.slot]: id }} />
    </svg>
  );
}
function Tile({ pic, name, from, at, friend = false, onOpen }: { pic: ReactNode; name: string; from: string; at: number; friend?: boolean; onOpen(): void }) {
  return (
    <li>
      <button className={`gb__tile ${friend ? 'is-friend' : ''}`} onClick={onOpen}>
        {pic}
        <b>{name}</b>
        <small>{from}</small>
        <time>{day(at)}</time>
      </button>
    </li>
  );
}
