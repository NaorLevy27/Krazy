import { What } from '../components/What';
import { counterWear, goodRarity, goodTickets, PERK_KIND, PERKS, RARITY_NAME, ROOM_GOODS, roomItem, SONG_TICKETS, songItem, WEAR_TICKETS, wardrobe, wearId, type Perk, type PerkKind, type WearItem } from '@krazy/economy';
import { IconBack } from '@krazy/ui';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { updateSettings, useSettings } from '../app/settings';
import { originOr } from '../app/places';
import { sfx } from '../app/sound';
import { saveAvatar, useAvatar } from '../app/avatar';
import { useWallet } from '../app/wallet';
import { Finish } from './Finish';
import { AvatarArt } from '../world/AvatarArt';
import { Sheet } from '../components/Sheet';
import { GoodPic } from './GoodPic';
import { SONGS, songRarity } from '../app/songs';

const FIELD: Readonly<Record<PerkKind, 'finish' | 'sounds'>> = { finish: 'finish', sound: 'sounds' };

const cheapest = (k: PerkKind) => Math.min(...PERKS.filter((p) => p.kind === k).map((p) => p.tickets));
/** The prize counter: tickets for exactly what was picked. No luck, and always how many are missing. */
export function Prizes() {
  const navigate = useNavigate();
  const wallet = useWallet();
  const settings = useSettings();
  const [tab, setTab] = useState<'wear' | 'room' | 'perks'>('wear');
  const [show, setShow] = useState<{ id: string; at: number } | null>(null);
  const use = (p: Perk) => {
    const on = settings[FIELD[p.kind]] === p.id;
    updateSettings({ [FIELD[p.kind]]: on ? '' : p.id });
    if (!on && p.kind === 'finish') setShow({ id: p.id, at: Date.now() });
    if (!on && p.kind === 'sound') window.setTimeout(() => sfx.reveal('epic'), 60);
  };
  return (
    <div className="page prz">
      <header className="mach__top">
        <button className="icon-btn" onClick={() => navigate(originOr('/arcade'))} aria-label="חזרה">
          <IconBack />
        </button>
        <h1>דלפק הפרסים</h1>
        <What id="tickets" className="shf__sum">{wallet.tickets} 🎟️</What>
      </header>
      <div className="prz__tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'wear'} onClick={() => setTab('wear')}>
          תלבושות
        </button>
        <button role="tab" aria-selected={tab === 'perks'} onClick={() => setTab('perks')}>
          פרסים חיים
        </button>
        <button role="tab" aria-selected={tab === 'room'} onClick={() => setTab('room')}>
          לארקייד
        </button>
      </div>
      {tab === 'room' ? (
        <ForRoom />
      ) : tab === 'wear' ? (
        <ForMe />
      ) : (
        <div className="prz__perks">
          {(Object.keys(PERK_KIND) as PerkKind[]).sort((a, b) => cheapest(a) - cheapest(b)).map((kind) => (
            <section key={kind}>
              <h2>{PERK_KIND[kind]}</h2>
              {PERKS.filter((p) => p.kind === kind).map((p) => {
                const own = wallet.perks.has(p.id), on = settings[FIELD[kind]] === p.id, lack = p.tickets - wallet.tickets;
                return (
                  <div key={p.id} className={`prz__perk ${on && own ? 'is-on' : ''}`}>
                    <span aria-hidden="true">{p.icon}</span>
                    <span>
                      <b>{p.name}</b>
                      <small>{p.line}</small>
                    </span>
                    {kind === 'finish' && !own && (
                      <button className="prz__try" onClick={() => setShow({ id: p.id, at: Date.now() })}>
                        לראות
                      </button>
                    )}
                    {own ? (
                      <button onClick={() => use(p)}>{on ? '✓ בשימוש' : 'להפעיל'}</button>
                    ) : (
                      <button disabled={lack > 0} onClick={() => void wallet.buyPerk(p.id).then((ok) => ok && (sfx.reveal('rare'), use(p)))}>
                        {lack > 0 ? `חסרים ${lack}` : `${p.tickets} 🎟️`}
                      </button>
                    )}
                  </div>
                );
              })}
            </section>
          ))}
        </div>
      )}
      <p className="prz__how">כרטיסים מרוויחים בכל משחק, במכונות של האולם ובקרבות מול חברים.</p>
      {show && <Finish key={show.at} kind={show.id} onEnd={() => setShow(null)} />}
    </div>
  );
}

/** Everything to wear that can be found, each at its price: tried on first, and then taken. */
function ForMe() {
  const { purchases, tickets, takeForTickets } = useWallet(), avatar = useAvatar(), [open, setOpen] = useState<WearItem | null>(null);
  const all = counterWear(wardrobe(purchases)), on = (w: WearItem) => ({ ...avatar, [w.slot]: w.id });
  if (!all.length) return <p className="shf__empty">כל מה שיש כאן כבר בארון שלך 👑</p>;
  const price = open ? WEAR_TICKETS[open.rarity] : 0;
  return (
    <>
      <div className="prz__grid">
        {all.map((w) => (
          <button key={w.id} className={`shf__one is-${w.rarity} ${tickets >= WEAR_TICKETS[w.rarity] ? 'is-mine' : ''}`} onClick={() => setOpen(w)}>
            <svg className="prz__wear" viewBox="-28 -76 56 80" aria-hidden="true">
              <AvatarArt a={on(w)} />
            </svg>
            <b>{w.name}</b>
            <small>
              {RARITY_NAME[w.rarity]} · {WEAR_TICKETS[w.rarity]} 🎟️
            </small>
          </button>
        ))}
      </div>
      <Sheet open={open !== null} onClose={() => setOpen(null)} label="פריט מהדלפק">
        {open && (
          <div className="packs__open">
            <svg viewBox="-42 -86 84 92" width={180} height={190} aria-hidden="true">
              <AvatarArt a={on(open)} wave />
            </svg>
            <h2>{open.name}</h2>
            <p>{RARITY_NAME[open.rarity]}</p>
            <button className="k-btn k-btn--primary fr-go" disabled={tickets < price} onClick={() => void takeForTickets(wearId(open.id), price).then((ok) => ok && (sfx.reveal(open.rarity), saveAvatar(on(open)), setOpen(null)))}>
              {tickets < price ? `חסרים ${price - tickets} 🎟️` : `לקחת ב־${price} 🎟️`}
            </button>
          </div>
        )}
      </Sheet>
    </>
  );
}

/** Things for the player's own arcade, and two songs that are nowhere else. A piece that is owned is gone from the counter. */
function ForRoom() {
  const navigate = useNavigate(), { purchases, tickets, takeForTickets } = useWallet(), has = new Set(purchases.map((p) => p.itemId));
  const all = [
    ...SONGS.filter((s) => s.from?.kind === 'counter').map((s) => ({ item: songItem(s.id), name: s.name, price: SONG_TICKETS, rarity: songRarity(s), pic: <span className="prz__song">{s.icon}</span> })),
    ...ROOM_GOODS.map((g) => ({ item: roomItem(g.kind, g.id), name: { item: '', floor: 'רצפת ', wall: 'קיר ', light: 'תאורת ', sign: 'שלט ' }[g.kind] + g.name, price: goodTickets(g), rarity: goodRarity(g), pic: <GoodPic g={g} size={54} /> })),
  ].filter((x) => !has.has(x.item)).sort((a, b) => a.price - b.price);
  if (!all.length) return <p className="shf__empty">הכול כבר אצלך בארקייד.</p>;
  return (
    <>
      <div className="prz__grid">
        {all.map((x) => (
          <button key={x.item} className={`shf__one is-${x.rarity} ${tickets >= x.price ? 'is-mine' : ''}`} disabled={tickets < x.price} onClick={() => void takeForTickets(x.item, x.price).then((ok) => ok && sfx.reveal('rare'))}>
            <span className="prz__pic">{x.pic}</span>
            <b>{x.name}</b>
            <small>
              {RARITY_NAME[x.rarity]} · {x.price} 🎟️
            </small>
            <i>{tickets < x.price ? `חסרים ${x.price - tickets}` : 'לקחת'}</i>
          </button>
        ))}
      </div>
      <button className="k-btn k-btn--secondary" onClick={() => navigate('/arcade/mine')}>
        לארקייד שלי, לסדר
      </button>
    </>
  );
}
