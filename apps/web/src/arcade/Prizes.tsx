import { What } from '../components/What';
import { goodTickets, ROOM_GOODS, roomItem, SONG_TICKETS, songItem, hasKrazyk, krazykAt, PERK_KIND, PERKS, prizeFor, RARITY_LABEL, rarityOf, RARITY_ORDER, readKrazyk, type Perk, type PerkKind } from '@krazy/economy';
import { IconBack } from '@krazy/ui';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { updateSettings, useSettings } from '../app/settings';
import { originOr } from '../app/places';
import { sfx } from '../app/sound';
import { useWallet, type Catch } from '../app/wallet';
import { Finish } from './Finish';
import { KrazykPic } from './KrazykPic';
import { GoodPic } from './GoodPic';
import { Reveal } from './Reveal';
import { SONGS } from '../app/songs';

const FIELD: Readonly<Record<PerkKind, 'finish' | 'sounds' | 'trick'>> = { finish: 'finish', sound: 'sounds', trick: 'trick' };

const cheapest = (k: PerkKind) => Math.min(...PERKS.filter((p) => p.kind === k).map((p) => p.tickets));
/** The prize counter: tickets for exactly what was picked. No luck, and always how many are missing. */
export function Prizes() {
  const navigate = useNavigate();
  const wallet = useWallet();
  const settings = useSettings();
  const [tab, setTab] = useState<'krazyks' | 'perks' | 'room'>(() => (wallet.perks.size || wallet.tickets >= 60 ? 'krazyks' : 'perks'));
  const [show, setShow] = useState<{ id: string; at: number } | null>(null);
  const [box, setBox] = useState<Catch | null>(null);
  const list = useMemo(
    () =>
      wallet.pool
        .map((k) => readKrazyk(k)!)
        .flatMap(({ series: m, i }) => (hasKrazyk(wallet.shelf, m, i) ? [] : [{ m, i, price: prizeFor(i) }]))
        .sort((a, b) => a.price - b.price || RARITY_ORDER.indexOf(rarityOf(a.i)) - RARITY_ORDER.indexOf(rarityOf(b.i))),
    [wallet.pool, wallet.shelf],
  );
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
        <button role="tab" aria-selected={tab === 'krazyks'} onClick={() => setTab('krazyks')}>
          קרייזיקים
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
      ) : tab === 'krazyks' ? (
        list.length ? (
          <div className="prz__grid">
            {list.map(({ m, i, price }) => {
              const lack = price - wallet.tickets, r = rarityOf(i);
              return (
                <button key={`${m}${i}`} className={`shf__one is-${r} ${lack <= 0 ? 'is-mine' : ''}`} disabled={lack > 0} onClick={() => void wallet.prize(m, i).then((ok) => ok && setBox({ result: 'hold', machine: m, doll: i, fresh: true }))}>
                  <KrazykPic machine={m} i={i} size={60} mute />
                  <b>{krazykAt(m, i).name}</b>
                  <small>
                    {RARITY_LABEL[r]} · {price} 🎟️
                  </small>
                  <i>{lack > 0 ? `חסרים ${lack}` : 'לקחת'}</i>
                </button>
              );
            })}
          </div>
        ) : (
          <p className="shf__empty">כל מי שבדלפק כבר אצלך. עם רמת החריפות מצטרפים עוד.</p>
        )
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
      <p className="prz__how">כרטיסים מרוויחים במכונות של האולם ובקרבות מול חברים.</p>
      {box && <Reveal c={box} onClose={() => setBox(null)} />}
      {show && <Finish key={show.at} kind={show.id} mine={[...wallet.shelf.count.keys()]} onEnd={() => setShow(null)} />}
    </div>
  );
}

/** Things for the player's own arcade, and two songs that are nowhere else. A piece that is owned is gone from the counter. */
function ForRoom() {
  const navigate = useNavigate(), { purchases, tickets, takeForTickets } = useWallet(), has = new Set(purchases.map((p) => p.itemId));
  const all = [
    ...SONGS.filter((s) => s.from?.kind === 'counter').map((s) => ({ item: songItem(s.id), name: s.name, price: SONG_TICKETS, pic: <span className="prz__song">{s.icon}</span> })),
    ...ROOM_GOODS.map((g) => ({ item: roomItem(g.kind, g.id), name: { item: '', floor: 'רצפת ', wall: 'קיר ', light: 'תאורת ' }[g.kind] + g.name, price: goodTickets(g), pic: <GoodPic g={g} size={54} /> })),
  ].filter((x) => !has.has(x.item)).sort((a, b) => a.price - b.price);
  if (!all.length) return <p className="shf__empty">הכול כבר אצלך בארקייד.</p>;
  return (
    <>
      <div className="prz__grid">
        {all.map((x) => (
          <button key={x.item} className={`shf__one ${tickets >= x.price ? 'is-mine' : ''}`} disabled={tickets < x.price} onClick={() => void takeForTickets(x.item, x.price).then((ok) => ok && sfx.reveal('rare'))}>
            <span className="prz__pic">{x.pic}</span>
            <b>{x.name}</b>
            <small>{x.price} 🎟️</small>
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
