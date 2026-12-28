import { useRail } from '../components/useRail';
import { HAIR_COLORS, HAIR_STYLES, SKIN_TONES, WEAR, wardrobe, wearId, type Avatar, type WearSlot } from '@krazy/economy';
import { IconBack, IconStar } from '@krazy/ui';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { saveAvatar, useAvatar } from '../app/avatar';
import { useWallet } from '../app/wallet';
import { WalletStars } from '../components/WalletStars';
import { AvatarArt } from '../world/AvatarArt';

/** In the order of HAIR_COLORS and SKIN_TONES, for screen readers. */
const HAIR_NAMES = ['שחור', 'חום', 'חום בהיר', 'בלונד', 'ג׳ינג׳י'];
const SKIN_NAMES = ['בהיר מאוד', 'בהיר', 'בינוני', 'כהה', 'כהה מאוד'];

type Tab = 'look' | WearSlot;
const TABS: readonly { id: Tab; label: string }[] = [
  { id: 'look', label: 'שיער ועור' },
  { id: 'top', label: 'בגדים' },
  { id: 'hat', label: 'כובעים' },
  { id: 'glasses', label: 'משקפיים' },
  { id: 'extra', label: 'אביזרים' },
];

/** The wardrobe: a few free choices, and pieces bought once with stars. */
export function Me() {
  const navigate = useNavigate();
  const wallet = useWallet();
  const avatar = useAvatar();
  const owned = useMemo(() => wardrobe(wallet.purchases), [wallet.purchases]);
  const [tab, setTab] = useState<Tab>('look');
  const [note, setNote] = useState<string | null>(null);
  const [cheer, setCheer] = useState(false);
  const set = (patch: Partial<Avatar>) => saveAvatar({ ...avatar, ...patch });

  const wear = async (id: string, slot: WearSlot, price: number) => {
    setNote(null);
    if (!owned.has(id)) {
      const r = await wallet.buyOnce(wearId(id), price);
      if (!r.ok) return setNote(r.reason === 'stars' ? `חסרים ${r.missing} ★` : 'אי אפשר לקנות כרגע');
      setCheer(true);
      window.setTimeout(() => setCheer(false), 1400);
    }
    const current = slot === 'top' ? avatar.top : avatar[slot];
    // Tapping what she already wears takes it off (a top always stays on).
    if (slot !== 'top' && current === id) return set({ [slot]: null });
    set({ [slot]: id });
  };

  const rail = useRail<HTMLElement>(tab);
  return (
    <div className="page me">
      <header className="shop__head">
        <button className="icon-btn" onClick={() => navigate(-1)} aria-label="חזרה">
          <IconBack />
        </button>
        <h1 className="shop__title">הדמות שלי</h1>
        <WalletStars />
      </header>

      <div className="me__stage">
        <svg viewBox="-40 -82 80 88" aria-hidden="true">
          <ellipse cx={0} cy={1} rx={30} ry={7} fill="var(--blush-100)" />
          <AvatarArt a={avatar} cheer={cheer} />
        </svg>
      </div>

      <nav {...rail} className="shop-tabs" role="tablist" aria-label="מה לשנות">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'is-on' : ''} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </nav>

      <div className="me__panel">
        {tab === 'look' ? (
          <>
            <h3 className="shop-kind__name">תסרוקת</h3>
            <div className="me__chips">
              {HAIR_STYLES.map((h) => (
                <button key={h.id} aria-pressed={avatar.hair === h.id} className={avatar.hair === h.id ? 'is-on' : ''} onClick={() => set({ hair: h.id })}>
                  {h.name}
                </button>
              ))}
            </div>
            <h3 className="shop-kind__name">צבע שיער</h3>
            <div className="me__swatches">
              {HAIR_COLORS.map((c, i) => (
                <button key={c} className={avatar.hairColor === c ? 'is-on' : ''} style={{ background: c }} onClick={() => set({ hairColor: c })} aria-label={`שיער ${HAIR_NAMES[i]}`} aria-pressed={avatar.hairColor === c} />
              ))}
            </div>
            <h3 className="shop-kind__name">גוון עור</h3>
            <div className="me__swatches">
              {SKIN_TONES.map((c, i) => (
                <button key={c} className={avatar.skin === c ? 'is-on' : ''} style={{ background: c }} onClick={() => set({ skin: c })} aria-label={`גוון עור ${SKIN_NAMES[i]}`} aria-pressed={avatar.skin === c} />
              ))}
            </div>
          </>
        ) : (
          <div className="me__grid">
            {WEAR.filter((w) => w.slot === tab && (!w.arcade || owned.has(w.id))).map((w) => {
              const on = (w.slot === 'top' ? avatar.top : avatar[w.slot]) === w.id;
              const has = owned.has(w.id);
              return (
                <button key={w.id} aria-pressed={on} className={`me__item ${on ? 'is-on' : ''}`} onClick={() => void wear(w.id, w.slot, w.price)}>
                  <svg viewBox="-34 -78 68 84" width={64} height={78} aria-hidden="true">
                    <AvatarArt a={{ ...avatar, [w.slot]: w.id }} />
                  </svg>
                  <span>{w.name}</span>
                  <small className={has ? '' : 'is-price'}>
                    {on ? 'עליי' : has ? 'שלי' : (
                      <>
                        <IconStar size={11} /> {w.price}
                      </>
                    )}
                  </small>
                </button>
              );
            })}
          </div>
        )}
        {note && <p className="settings__note">{note}</p>}
      </div>
    </div>
  );
}
