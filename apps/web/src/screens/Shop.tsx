import { counterWear, dayDeal, FIRST_BUY, goodTickets, PACKS, packPool, priceOf, roomItem, SOLD_GOODS, wardrobe, wearById, wearId, weekShelf, weekNo, WEAR_TICKETS, type RoomGood, type WearItem } from '@krazy/economy';
import { TabBar } from '../components/TabBar';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { saveAvatar, useAvatar } from '../app/avatar';
import { putUp } from '../app/room';
import { sfx } from '../app/sound';
import { useWallet } from '../app/wallet';
import { GoodPic } from '../arcade/GoodPic';
import { Coins } from '../components/Coin';
import { Opening, PackArt } from '../components/Packs';
import { ScenesSheet } from '../components/Scenes';
import { Sheet } from '../components/Sheet';
import { WalletCoins } from '../components/WalletCoins';
import { AvatarArt } from '../world/AvatarArt';
import '../styles/shop.css';

const PACK = PACKS[0]!;
/** What is looked at: something to wear, or something for the arcade. */
type Item = { readonly w: WearItem; readonly price: number; readonly g?: undefined } | { readonly g: RoomGood; readonly price: number; readonly w?: undefined };
/** What kind of thing it is, for a name that does not say it. */
const OF: Readonly<Record<RoomGood['kind'], string>> = { item: '', floor: 'רצפת ', wall: 'קיר ', light: 'תאורת ', sign: 'שלט ' };

/** The shop on one screen: simple things only, for the character and for the arcade, each at its price in coins or in tickets. What is rare is won. */
export function Shop() {
  const navigate = useNavigate();
  const wallet = useWallet(), avatar = useAvatar();
  const owned = useMemo(() => wardrobe(wallet.purchases), [wallet.purchases]), had = useMemo(() => new Set(wallet.purchases.map((p) => p.itemId)), [wallet.purchases]);
  const now = Date.now(), deal = dayDeal(now), shelf = weekShelf(now);
  const clothes = [...counterWear(owned)].sort((a, b) => priceOf(a) - priceOf(b)), goods = SOLD_GOODS().filter((g) => !had.has(roomItem(g.kind, g.id)));
  const [pack, setPack] = useState(false);
  const [opening, setOpening] = useState<readonly WearItem[] | null>(null);
  const [item, setItem] = useState<Item | null>(null);
  const [views, setViews] = useState(false);
  const [all, setAll] = useState<'wear' | 'room' | null>(null);
  const [busy, setBusy] = useState(false);
  const left = packPool(owned).length;
  // Whoever never bought anything here gets one piece within reach.
  const first = wearById(FIRST_BUY.id), newcomer = !owned.has(FIRST_BUY.id) && !wallet.purchases.some((p) => (p.coins ?? 0) > 0 && /^(wear|pack|cook|scene):/.test(p.itemId));
  const costOf = (w: WearItem) => (w.id === deal.w.id ? deal.price : newcomer && w.id === FIRST_BUY.id ? FIRST_BUY.price : priceOf(w));
  const open = async () => {
    if (busy) return;
    setBusy(true);
    const found = await wallet.openPack(PACK.id);
    setBusy(false);
    if (!found) return;
    setPack(false);
    setOpening(found);
  };
  const id = item && (item.w ? wearId(item.w.id) : roomItem(item.g.kind, item.g.id)), tix = item ? (item.w ? WEAR_TICKETS : goodTickets(item.g)) : 0, mine = item !== null && (item.w ? owned.has(item.w.id) : had.has(id!));
  /** What is got is worn, or stands in the arcade, at once. */
  const got = (it: Item) => {
    sfx.win();
    if (it.w) saveAvatar({ ...avatar, [it.w.slot]: it.w.id }), setItem(null);
    else putUp(it.g);
  };
  const buy = async (it: Item) => void ((await wallet.buyOnce(id!, it.price)).ok && got(it));
  const take = async (it: Item) => void ((await wallet.takeForTickets(id!, tix)) && got(it));
  const daysLeft = 7 - ((Math.round((Date.UTC(new Date(now).getFullYear(), new Date(now).getMonth(), new Date(now).getDate()) - Date.UTC(2026, 11, 27)) / 86_400_000) - weekNo(now) * 7) % 7);

  return (
    <div className="page page--tabs shopx">
      <header className="mach__top">
        <h1>חנות</h1>
        <WalletCoins />
      </header>

      <section className="shopx__packs" aria-label="מה יש בחנות">
        <button disabled={!clothes.length} onClick={() => setAll('wear')}>
          <Pic w={clothes.find((w) => w.slot === 'pet') ?? clothes.find((w) => w.slot === 'top') ?? first!} />
          <b>לדמות</b>
          <small>{clothes.length ? `${clothes.length} פריטים` : 'הכול שלך ✓'}</small>
        </button>
        <button disabled={!goods.length} onClick={() => setAll('room')}>
          <span>
            <GoodPic g={goods[0] ?? SOLD_GOODS()[0]!} size={52} />
          </span>
          <b>לארקייד</b>
          <small>{goods.length ? `${goods.length} פריטים` : 'הכול שלך ✓'}</small>
        </button>
        <button disabled={!left} onClick={() => setPack(true)}>
          <PackArt id={PACK.id} />
          <b>{PACK.name}</b>
          <small>{PACK.count} פריטים בהפתעה</small>
          <em className={wallet.coins >= PACK.price ? 'is-ok' : ''}>
            <Coins n={PACK.price} size={13} />
          </em>
        </button>
        <button className="is-claw" onClick={() => navigate('/arcade/claw')}>
          <span aria-hidden="true">🕹️</span>
          <b>נדירים ואוספים</b>
          <small>במכונת המנוף</small>
        </button>
      </section>

      <h2>
        בחלון הראווה <small>מתחלף בעוד {daysLeft === 1 ? 'יום' : `${daysLeft} ימים`}</small>
      </h2>
      <section className="shopx__shelf" aria-label="בחלון הראווה">
        {newcomer && first && <Tile w={first} price={FIRST_BUY.price} was={priceOf(first)} first has={false} onOpen={() => setItem({ w: first, price: FIRST_BUY.price })} />}
        <Tile w={deal.w} price={deal.price} was={deal.was} has={owned.has(deal.w.id)} onOpen={() => setItem({ w: deal.w, price: deal.price })} />
        {(newcomer ? shelf.slice(0, 2) : shelf).map((w) => (
          <Tile key={w.id} w={w} price={costOf(w)} has={owned.has(w.id)} onOpen={() => setItem({ w, price: costOf(w) })} />
        ))}
      </section>

      <section className="shopx__low">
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
      <TabBar />

      <ScenesSheet open={views} onClose={() => setViews(false)} />
      <Sheet open={pack} onClose={() => setPack(false)} label="חבילה">
        <div className="packs__open">
          <PackArt id={PACK.id} big />
          <h2>{PACK.name}</h2>
          <p>{PACK.count} פריטים לדמות מאלה שבחנות, בהפתעה. אף פעם לא משהו שכבר יש לך. נדירים לא יוצאים כאן.</p>
          <button className="k-btn k-btn--primary fr-go" disabled={busy || wallet.coins < PACK.price} onClick={() => void open()}>
            {wallet.coins < PACK.price ? <>חסרים <Coins n={PACK.price - wallet.coins} /></> : <>לפתוח ב־<Coins n={PACK.price} /></>}
          </button>
          <small className="shopx__have">
            יש לך <Coins n={wallet.coins} />
          </small>
        </div>
      </Sheet>

      <Sheet open={all !== null && !item} onClose={() => setAll(null)} label={all === 'room' ? 'לארקייד' : 'לדמות'}>
        <div className="fr-pick">
          <h2 className="levels__title">{all === 'room' ? 'לארקייד' : 'לדמות'}</h2>
          <div className={`shopx__all ${all === 'room' ? 'is-room' : ''}`}>
            {all === 'room'
              ? goods.map((g) => (
                  <button key={g.kind + g.id} className="is-common" onClick={() => setItem({ g, price: g.price })}>
                    <span>
                      <GoodPic g={g} size={52} />
                    </span>
                    <b>{OF[g.kind] + g.name}</b>
                    <small>
                      <Coins n={g.price} size={12} />
                    </small>
                  </button>
                ))
              : clothes.map((w) => (
                  <button key={w.id} className="is-common" aria-label={w.name} onClick={() => setItem({ w, price: costOf(w) })}>
                    <Pic w={w} />
                    <small>
                      <Coins n={costOf(w)} size={12} />
                    </small>
                  </button>
                ))}
          </div>
        </div>
      </Sheet>

      <Sheet open={item !== null} onClose={() => setItem(null)} label="פריט">
        {item && (
          <div className="packs__open">
            <span className="shopx__big is-common">
              {item.w ? (
                <svg viewBox="-42 -86 84 92" aria-hidden="true">
                  <AvatarArt a={{ ...avatar, [item.w.slot]: item.w.id }} />
                </svg>
              ) : (
                <GoodPic g={item.g} size={130} />
              )}
            </span>
            <h2>{item.w ? item.w.name : OF[item.g.kind] + item.g.name}</h2>
            {mine ? (
              item.w ? (
                <p>כבר בארון שלך.</p>
              ) : (
                <>
                  <p>כבר עומד בארקייד שלך ✓</p>
                  <button className="k-btn k-btn--primary fr-go" onClick={() => navigate('/arcade/mine')}>
                    לראות בארקייד
                  </button>
                </>
              )
            ) : (
              <>
                <button className="k-btn k-btn--primary fr-go" disabled={wallet.coins < item.price} onClick={() => void buy(item)}>
                  {wallet.coins < item.price ? <>חסרים <Coins n={item.price - wallet.coins} /></> : <>לקנות ב־<Coins n={item.price} /></>}
                </button>
                <button className="k-btn k-btn--secondary fr-go" disabled={wallet.tickets < tix} onClick={() => void take(item)}>
                  {wallet.tickets < tix ? `חסרים ${tix - wallet.tickets} 🎟️` : `לקחת ב־${tix} 🎟️`}
                </button>
              </>
            )}
            <small className="shopx__have">
              יש לך <Coins n={wallet.coins} /> · {wallet.tickets} 🎟️
            </small>
          </div>
        )}
      </Sheet>
      {opening && <Opening pack={PACK} found={opening} avatar={avatar} onClose={() => setOpening(null)} />}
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
