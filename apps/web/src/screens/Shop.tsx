import { counterWear, dayDeal, FIRST_BUY, LEGENDARY_IN, PACKS, packPool, packsSoFar, priceOf, RARITIES, RARITY_NAME, SAFE_PACKS, THEME_PACK, themeAt, wardrobe, wearById, wearId, weekShelf, weekNo, WEAR_TICKETS, WISH_CHANCE, type Found, type Pack, type WearItem } from '@krazy/economy';
import { TabBar } from '../components/TabBar';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { saveAvatar, useAvatar } from '../app/avatar';
import { sfx } from '../app/sound';
import { useWallet } from '../app/wallet';
import { Coins } from '../components/Coin';
import { Opening, PackArt } from '../components/Packs';
import { ScenesSheet } from '../components/Scenes';
import { Sheet } from '../components/Sheet';
import { WalletCoins } from '../components/WalletCoins';
import { AvatarArt } from '../world/AvatarArt';
import '../styles/shop.css';

const WISH = 'krazy.wish';
const readWish = () => {
  try {
    return localStorage.getItem(WISH);
  } catch {
    return null;
  }
};

/** The character's shop on one screen: packs for luck, a shelf with prices, and what is still missing, for tickets. */
export function Shop() {
  const navigate = useNavigate();
  const wallet = useWallet(), avatar = useAvatar();
  const owned = useMemo(() => wardrobe(wallet.purchases), [wallet.purchases]);
  const now = Date.now(), theme = themeAt(now), deal = dayDeal(now), shelf = weekShelf(now);
  const [wish, setWish] = useState(readWish);
  const [pack, setPack] = useState<Pack | null>(null);
  const [opening, setOpening] = useState<{ pack: Pack; found: readonly Found[] } | null>(null);
  const [item, setItem] = useState<{ w: WearItem; price: number | null } | null>(null);
  const [views, setViews] = useState(false);
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const wished = wish && !owned.has(wish) ? wearById(wish) : undefined;
  const { opened } = packsSoFar(wallet.purchases);
  const left = packPool(owned).length;
  // Whoever never bought anything here gets one piece within reach.
  const first = wearById(FIRST_BUY.id), newcomer = !owned.has(FIRST_BUY.id) && !wallet.purchases.some((p) => (p.coins ?? 0) > 0 && /^(wear|pack|cook|scene):/.test(p.itemId));
  const choose = (id: string | null) => {
    setWish(id);
    try {
      if (id) localStorage.setItem(WISH, id);
      else localStorage.removeItem(WISH);
    } catch {
      // It lasts this visit.
    }
  };
  const open = async (p: Pack) => {
    if (busy) return;
    setBusy(true);
    const found = await wallet.openPack(p.id, wished?.id ?? null);
    setBusy(false);
    if (!found) return;
    setPack(null);
    setOpening({ pack: p, found });
  };
  const buy = async (w: WearItem, price: number) => {
    const r = await wallet.buyOnce(wearId(w.id), price);
    if (!r.ok) return;
    sfx.win();
    saveAvatar({ ...avatar, [w.slot]: w.id });
    setItem(null);
  };
  const take = async (w: WearItem) => {
    if (!(await wallet.takeForTickets(wearId(w.id), WEAR_TICKETS[w.rarity]))) return;
    sfx.reveal(w.rarity);
    saveAvatar({ ...avatar, [w.slot]: w.id });
    setItem(null);
  };
  const daysLeft = 7 - ((Math.round((Date.UTC(new Date(now).getFullYear(), new Date(now).getMonth(), new Date(now).getDate()) - Date.UTC(2026, 11, 27)) / 86_400_000) - weekNo(now) * 7) % 7);
  const packs: readonly { p: Pack; name: string }[] = [...PACKS.map((p) => ({ p, name: p.name })), { p: THEME_PACK, name: `${theme.icon} שבוע ${theme.name}` }];

  return (
    <div className="page page--tabs shopx">
      <header className="mach__top">
        <h1>חנות</h1>
        <WalletCoins />
      </header>

      <section className="shopx__packs" aria-label="חבילות">
        {packs.map(({ p, name }) => (
          <button key={p.id} className={`is-${p.id}`} disabled={!left} onClick={() => setPack(p)}>
            <PackArt id={p.id} />
            <b>{name}</b>
            <small>
              {p.count} פריטים
            </small>
            <em className={wallet.coins >= p.price ? 'is-ok' : ''}>
              <Coins n={p.price} size={13} />
            </em>
          </button>
        ))}
      </section>

      <h2>
        בחלון הראווה <small>מתחלף בעוד {daysLeft === 1 ? 'יום' : `${daysLeft} ימים`}</small>
      </h2>
      <section className="shopx__shelf" aria-label="בחלון הראווה">
        {newcomer && first && <Tile w={first} price={FIRST_BUY.price} was={priceOf(first)} first has={false} onOpen={() => setItem({ w: first, price: FIRST_BUY.price })} />}
        <Tile w={deal.w} price={deal.price} was={deal.was} has={owned.has(deal.w.id)} onOpen={() => setItem({ w: deal.w, price: deal.price })} />
        {(newcomer ? shelf.slice(0, 2) : shelf).map((w) => (
          <Tile key={w.id} w={w} price={priceOf(w)} has={owned.has(w.id)} onOpen={() => setItem({ w, price: priceOf(w) })} />
        ))}
      </section>

      <section className="shopx__low">
        <button onClick={() => setMissing(true)}>
          <span aria-hidden="true">⭐</span>
          <b>{wished ? wished.name : 'משאלה'}</b>
          <small>{wished ? 'יוצא יותר בחבילות' : 'לבחור פריט'}</small>
        </button>
        <button onClick={() => navigate('/arcade/prizes')}>
          <span aria-hidden="true">🎟️</span>
          <b>הדלפק</b>
          <small>{wallet.tickets} כרטיסים</small>
        </button>
        <button onClick={() => setViews(true)}>
          <span aria-hidden="true">🌌</span>
          <b>נופים</b>
          <small>רקע למשחקים</small>
        </button>
        <button onClick={() => navigate('/me')}>
          <span aria-hidden="true">👗</span>
          <b>הארון</b>
          <small>להתלבש</small>
        </button>
      </section>

      <button className="shopx__sets" onClick={() => navigate('/arcade/sets')}>
        <span aria-hidden="true">🧩</span>
        <b>סטים: תלבושת, שלט, חפץ, שיר ופסל</b>
        <i aria-hidden="true">‹</i>
      </button>
      <TabBar />

      <ScenesSheet open={views} onClose={() => setViews(false)} />
      <Sheet open={pack !== null} onClose={() => setPack(null)} label="חבילה">
        {pack && (
          <div className="packs__open">
            <PackArt id={pack.id} big />
            <h2>{pack.id === 'theme' ? `חבילת ${theme.name}` : pack.name}</h2>
            <dl className="packs__odds" aria-label="הסיכויים לכל פריט">
              {RARITIES.map((r) => (
                <div key={r} className={`is-${r}`}>
                  <dt>{RARITY_NAME[r]}</dt>
                  <dd>{pack.odds[r]}%</dd>
                </div>
              ))}
            </dl>
            <p>
              {pack.count} פריטים{pack.sure !== 'common' && `, אחד מהם בטוח ${RARITY_NAME[pack.sure]} ומעלה`}. {opened < SAFE_PACKS ? 'בחמש החבילות הראשונות אין כפילויות.' : 'כפילות הופכת לכרטיסים.'} אחרי {LEGENDARY_IN} חבילות בלי אגדי, הבאה מביאה אחד.
              {wished && ` כשיוצאת הנדירות של ${wished.name}, ב־${WISH_CHANCE * 100}% זה יהיה הוא.`}
            </p>
            <button className="k-btn k-btn--primary fr-go" disabled={busy || wallet.coins < pack.price} onClick={() => void open(pack)}>
              {wallet.coins < pack.price ? <>חסרים <Coins n={pack.price - wallet.coins} /></> : <>לפתוח ב־<Coins n={pack.price} /></>}
            </button>
            <small className="shopx__have">
              יש לך <Coins n={wallet.coins} />
            </small>
          </div>
        )}
      </Sheet>

      <Sheet open={missing && !item} onClose={() => setMissing(false)} label="מה חסר לי">
        <div className="fr-pick">
          <h2 className="levels__title">מה עוד חסר לך</h2>
          <p className="levels__sub">נוגעים בפריט: אפשר לבקש אותו כמשאלה, או לקחת אותו בכרטיסים. יש לך {wallet.tickets} 🎟️</p>
          <div className="shopx__all">
            {[...counterWear(owned)].reverse().map((w) => (
              <button key={w.id} className={`is-${w.rarity} ${wished?.id === w.id ? 'is-on' : ''}`} onClick={() => setItem({ w, price: null })}>
                <Pic w={w} />
                <small>{wished?.id === w.id ? '⭐' : `${WEAR_TICKETS[w.rarity]} 🎟️`}</small>
              </button>
            ))}
            {!left && <p className="fr-empty">כל הפריטים שלך! 👑</p>}
          </div>
        </div>
      </Sheet>

      <Sheet open={item !== null} onClose={() => setItem(null)} label="פריט">
        {item && (
          <div className="packs__open">
            <span className={`shopx__big is-${item.w.rarity}`}>
              <svg viewBox="-42 -86 84 92" aria-hidden="true">
                <AvatarArt a={{ ...avatar, [item.w.slot]: item.w.id }} />
              </svg>
            </span>
            <h2>{item.w.name}</h2>
            <p>{RARITY_NAME[item.w.rarity]}</p>
            {owned.has(item.w.id) ? (
              <p>כבר בארון שלך.</p>
            ) : (
              <>
                {item.price !== null && (
                  <button className="k-btn k-btn--primary fr-go" disabled={wallet.coins < item.price} onClick={() => void buy(item.w, item.price!)}>
                    {wallet.coins < item.price ? <>חסרים <Coins n={item.price - wallet.coins} /></> : <>לקנות ב־<Coins n={item.price} /></>}
                  </button>
                )}
                <button className={`k-btn ${item.price === null ? 'k-btn--primary' : 'k-btn--secondary'} fr-go`} disabled={wallet.tickets < WEAR_TICKETS[item.w.rarity]} onClick={() => void take(item.w)}>
                  {wallet.tickets < WEAR_TICKETS[item.w.rarity] ? `חסרים ${WEAR_TICKETS[item.w.rarity] - wallet.tickets} 🎟️` : `לקחת ב־${WEAR_TICKETS[item.w.rarity]} 🎟️`}
                </button>
                <button className="reveal__more" onClick={() => (choose(wished?.id === item.w.id ? null : item.w.id), setItem(null), setMissing(false))}>
                  {wished?.id === item.w.id ? 'לבטל את המשאלה' : '⭐ לבחור כמשאלה שלי'}
                </button>
              </>
            )}
            <small className="shopx__have">
              יש לך <Coins n={wallet.coins} /> · {wallet.tickets} 🎟️
            </small>
          </div>
        )}
      </Sheet>
      {opening && <Opening pack={opening.pack} found={opening.found} avatar={avatar} onClose={() => setOpening(null)} />}
    </div>
  );
}

const VIEW: Partial<Record<WearItem['slot'], string>> = { hat: '-24 -86 48 56', glasses: '-15 -62 30 30', shoes: '-15 -16 30 19', bottom: '-20 -48 40 52', top: '-22 -82 44 66', pet: '17 -24 25 28' };
function Pic({ w }: { w: WearItem }) {
  const avatar = useAvatar();
  return (
    <svg viewBox={VIEW[w.slot] ?? '-42 -80 84 86'} role="img" aria-label={w.name}>
      <AvatarArt a={{ ...avatar, hat: null, glasses: null, aura: null, pet: null, extra: null, [w.slot]: w.id }} mayor={false} />
    </svg>
  );
}
function Tile({ w, price, was, has, first, onOpen }: { first?: boolean; w: WearItem; price: number; was?: number; has: boolean; onOpen(): void }) {
  return (
    <button className={`is-${w.rarity} ${was ? 'is-deal' : ''} ${has ? 'is-mine' : ''}`} onClick={onOpen}>
      {was && <i>{first ? 'קנייה ראשונה' : 'רק היום −40%'}</i>}
      <Pic w={w} />
      <b>{w.name}</b>
      <small>{has ? 'שלך ✓' : <Coins n={price} size={12} />}</small>
    </button>
  );
}
