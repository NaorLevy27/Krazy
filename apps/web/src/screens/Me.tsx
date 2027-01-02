import { ALWAYS_WORN, BEARDS, cleanAvatar, EYE_COLORS, EYES, FACES, HAIR_COLORS, HAIR_STYLES, isSimple, MOUTHS, priceOf, RARITIES, rarePool, RARITY_NAME, SKIN_TONES, WEAR, wardrobe, wearId, type Avatar, type Choice, type WearItem, type WearSlot } from '@krazy/economy';
import { IconBack } from '@krazy/ui';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { saveAvatar, useAvatar } from '../app/avatar';
import { useWallet } from '../app/wallet';
import { useRail } from '../components/useRail';
import { Coins } from '../components/Coin';
import { WalletCoins } from '../components/WalletCoins';
import { AvatarArt } from '../world/AvatarArt';

/** Sold, and so worth showing before it is owned. What is rare is only seen once it is won. */
const forSale = (w: WearItem) => isSimple(w) && (w.pack || w.price > 0);
type Tab = 'packs' | 'hair' | 'face' | WearSlot;
const TABS: readonly { id: Tab; label: string }[] = [
  { id: 'packs', label: '🎁 החנות' },
  { id: 'hair', label: 'שיער' },
  { id: 'face', label: 'פנים' },
  { id: 'top', label: 'חולצות' },
  { id: 'bottom', label: 'מכנסיים' },
  { id: 'shoes', label: 'נעליים' },
  { id: 'hat', label: 'כובעים' },
  { id: 'glasses', label: 'משקפיים' },
  { id: 'extra', label: 'אביזרים' },
  { id: 'pet', label: 'חיות' },
  { id: 'aura', label: 'הילות' },
];

/** What a piece is shown on: its own part of the figure, close up. */
const VIEW: Partial<Record<WearSlot | 'head', string>> = { head: '-17 -66 34 34', hat: '-22 -82 44 50', glasses: '-15 -62 30 30', shoes: '-15 -16 30 19', bottom: '-16 -24 32 28', top: '-18 -40 36 36', pet: '14 -20 26 22' };

/**
 * The character: free choices of looks, and simple clothes at a price. A piece
 * that isn't owned is tried on first; the button under the figure buys it.
 */
export function Me() {
  const navigate = useNavigate();
  const wallet = useWallet();
  const avatar = useAvatar();
  const owned = useMemo(() => wardrobe(wallet.purchases), [wallet.purchases]);
  const [tab, setTab] = useState<Tab>('hair');
  const [trying, setTrying] = useState<WearItem | null>(null);
  const [cheer, setCheer] = useState(false);
  const set = (patch: Partial<Avatar>) => saveAvatar({ ...avatar, ...patch });
  const party = () => {
    setCheer(true);
    window.setTimeout(() => setCheer(false), 1400);
  };
  const go = (t: Tab) => {
    if (t === 'packs') return navigate('/shop');
    setTab(t);
    setTrying(null);
  };

  const wear = (w: WearItem) => {
    if (!owned.has(w.id)) return setTrying(trying?.id === w.id ? null : w);
    setTrying(null);
    if (avatar[w.slot] !== w.id) return set({ [w.slot]: w.id });
    if (!ALWAYS_WORN.includes(w.slot)) set({ [w.slot]: null });
  };
  const buy = async (w: WearItem) => {
    const r = await wallet.buyOnce(wearId(w.id), priceOf(w));
    if (!r.ok) return;
    set({ [w.slot]: w.id });
    setTrying(null);
    party();
  };
  const shuffle = () => {
    const one = <T,>(all: readonly T[]) => all[Math.floor(Math.random() * all.length)]!;
    const mine = (slot: WearSlot) => WEAR.filter((w) => w.slot === slot && owned.has(w.id)).map((w) => w.id);
    const maybe = (slot: WearSlot) => (Math.random() < 0.55 ? (one(mine(slot)) ?? null) : null);
    setTrying(null);
    saveAvatar({ ...avatar, hair: one(HAIR_STYLES).id, hairColor: one(HAIR_COLORS), eyes: one(EYES).id, eyeColor: one(EYE_COLORS), mouth: one(MOUTHS).id, face: one(FACES).id, top: one(mine('top')), bottom: one(mine('bottom')), shoes: one(mine('shoes')), hat: maybe('hat'), glasses: maybe('glasses'), extra: maybe('extra'), pet: maybe('pet'), aura: maybe('aura') });
    party();
  };

  const shown: Avatar = trying ? { ...avatar, [trying.slot]: trying.id } : avatar;
  const rail = useRail<HTMLElement>(tab);
  const looks = (label: string, list: readonly Choice[], key: 'hair' | 'eyes' | 'mouth' | 'face' | 'beard') => (
    <section key={key}>
      <h3 className="shop-kind__name">{label}</h3>
      <div className="me__looks">
        {list.map((c) => (
          <button key={c.id} aria-pressed={avatar[key] === c.id} aria-label={c.name} className={avatar[key] === c.id ? 'is-on' : ''} onClick={() => set({ [key]: c.id })}>
            <svg viewBox={key === 'hair' ? '-24 -74 48 48' : VIEW.head} aria-hidden="true">
              <AvatarArt a={{ ...avatar, hat: null, glasses: null, aura: null, pet: null, extra: null, [key]: c.id }} mayor={false} />
            </svg>
          </button>
        ))}
      </div>
    </section>
  );
  const colors = (label: string, list: readonly string[], key: 'hairColor' | 'skin' | 'eyeColor') => (
    <section key={key}>
      <h3 className="shop-kind__name">{label}</h3>
      <div className="me__colors">
        {list.map((c, i) => (
          <button key={c} className={avatar[key] === c ? 'is-on' : ''} style={{ background: c }} onClick={() => set({ [key]: c })} aria-label={`${label} ${i + 1}`} aria-pressed={avatar[key] === c} />
        ))}
      </div>
    </section>
  );
  const items = WEAR.filter((w) => w.slot === tab && (forSale(w) || owned.has(w.id))).sort((a, b) => Number(owned.has(b.id)) - Number(owned.has(a.id)) || RARITIES.indexOf(a.rarity) - RARITIES.indexOf(b.rarity) || priceOf(a) - priceOf(b));

  const rare = rarePool(owned).filter((w) => w.slot === tab).length;

  return (
    <div className="page me">
      <header className="shop__head">
        <button className="icon-btn" onClick={() => navigate(-1)} aria-label="חזרה">
          <IconBack />
        </button>
        <h1 className="shop__title">הדמות שלי</h1>
        <WalletCoins />
      </header>

      <div className="me__stage">
        <svg viewBox="-46 -82 92 88" aria-hidden="true">
          <ellipse cx={0} cy={1} rx={34} ry={6} fill="var(--blush-100)" />
          <AvatarArt a={cleanAvatar(shown, new Set([...owned, ...(trying ? [trying.id] : [])]))} cheer={cheer} />
        </svg>
        <button className="me__dice" onClick={shuffle} aria-label="להפתיע אותי">
          🎲
        </button>
      </div>

      {trying && (
        <div className={`me__try is-${trying.rarity}`} role="status">
          <span>
            <b>{trying.name}</b>
            <small>{RARITY_NAME[trying.rarity]}</small>
          </span>
          {wallet.coins >= priceOf(trying) ? (
            <button onClick={() => void buy(trying)}>
              לקנות <Coins n={priceOf(trying)} />
            </button>
          ) : (
            <button onClick={() => navigate('/games/free')}>
              חסרים <Coins n={priceOf(trying) - wallet.coins} /> · לשחק
            </button>
          )}
        </div>
      )}

      <nav {...rail} className="shop-tabs" role="tablist" aria-label="מה לשנות">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'is-on' : ''} onClick={() => go(t.id)}>
            {t.label}
          </button>
        ))}
      </nav>

      <div className="me__panel" role="tabpanel">
        {tab === 'hair' ? (
          <>
            {colors('צבע שיער', HAIR_COLORS, 'hairColor')}
            {looks('תסרוקת', HAIR_STYLES, 'hair')}
            {looks('זקן ושפם', BEARDS, 'beard')}
          </>
        ) : tab === 'face' ? (
          <>
            {colors('גוון עור', SKIN_TONES, 'skin')}
            {colors('צבע עיניים', EYE_COLORS, 'eyeColor')}
            {looks('עיניים', EYES, 'eyes')}
            {looks('פה', MOUTHS, 'mouth')}
            {looks('פרטים', FACES, 'face')}
          </>
        ) : (
          <div className="me__grid">
            {items.map((w) => {
              const on = avatar[w.slot] === w.id;
              const has = owned.has(w.id);
              return (
                <button key={w.id} aria-pressed={on} className={`me__item is-${w.rarity} ${on ? 'is-on' : ''} ${trying?.id === w.id ? 'is-tried' : ''} ${has ? '' : 'is-closed'}`} onClick={() => wear(w)}>
                  <svg viewBox={VIEW[w.slot] ?? '-40 -74 80 78'} aria-hidden="true">
                    <AvatarArt a={{ ...avatar, hat: w.slot === 'hat' ? null : avatar.hat, aura: null, pet: null, extra: null, [w.slot]: w.id }} mayor={false} />
                  </svg>
                  <span>{w.name}</span>
                  <small className={has ? '' : 'is-price'}>
                    {on ? 'עליי' : has ? 'שלי' : (
                      <>
                        <Coins n={priceOf(w)} size={11} />
                      </>
                    )}
                  </small>
                </button>
              );
            })}
            {rare > 0 && (
              <button className="me__more" onClick={() => navigate('/arcade/claw')}>
                <span aria-hidden="true">🕹️</span>
                <b>{rare === 1 ? 'עוד אחד נדיר' : `עוד ${rare} נדירים`}</b>
                <small>במנוף, במסע ובקרייזי פס</small>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
