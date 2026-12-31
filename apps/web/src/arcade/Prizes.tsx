import { hasKrazyk, krazykAt, PERK_KIND, PERKS, prizeFor, RARITY_LABEL, rarityOf, RARITY_ORDER, readKrazyk, type Perk, type PerkKind } from '@krazy/economy';
import { IconBack } from '@krazy/ui';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { updateSettings, useSettings } from '../app/settings';
import { originOr } from '../app/places';
import { sfx } from '../app/sound';
import { useWallet, type Catch } from '../app/wallet';
import { Coins, coinsText } from '../components/Coin';
import { WalletCoins } from '../components/WalletCoins';
import { Finish } from './Finish';
import { KrazykPic } from './KrazykPic';
import { Reveal } from './Reveal';

const FIELD: Readonly<Record<PerkKind, 'finish' | 'sounds' | 'trick'>> = { finish: 'finish', sound: 'sounds', trick: 'trick' };

const cheapest = (k: PerkKind) => Math.min(...PERKS.filter((p) => p.kind === k).map((p) => p.price));
/** The prize counter: coins for exactly what was picked. No luck, and always how many are missing. */
export function Prizes() {
  const navigate = useNavigate();
  const wallet = useWallet();
  const settings = useSettings();
  const [tab, setTab] = useState<'krazyks' | 'perks'>(() => (wallet.perks.size || wallet.coins >= 1_500 ? 'krazyks' : 'perks'));
  const [show, setShow] = useState<{ id: string; at: number } | null>(null);
  // Coins are saved up for long: the first tap asks, the second pays.
  const [sure, setSure] = useState('');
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
        <WalletCoins />
      </header>
      <div className="prz__tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'krazyks'} onClick={() => setTab('krazyks')}>
          קרייזיקים
        </button>
        <button role="tab" aria-selected={tab === 'perks'} onClick={() => setTab('perks')}>
          פרסים חיים
        </button>
      </div>
      {tab === 'krazyks' ? (
        list.length ? (
          <div className="prz__grid">
            {list.map(({ m, i, price }) => {
              const lack = price - wallet.coins, r = rarityOf(i);
              return (
                <button key={`${m}${i}`} className={`shf__one is-${r} ${lack <= 0 ? 'is-mine' : ''}`} disabled={lack > 0} onClick={() => (sure !== `${m}:${i}` ? setSure(`${m}:${i}`) : void wallet.prize(m, i).then((ok) => ok && setBox({ result: 'hold', machine: m, doll: i, fresh: true })))}>
                  <KrazykPic machine={m} i={i} size={60} mute />
                  <b>{krazykAt(m, i).name}</b>
                  <small>
                    {RARITY_LABEL[r]} · <Coins n={price} />
                  </small>
                  <i>{lack > 0 ? <>חסרים {coinsText(lack)}</> : sure === `${m}:${i}` ? 'לקנות? עוד נגיעה' : 'לקחת'}</i>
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
                const own = wallet.perks.has(p.id), on = settings[FIELD[kind]] === p.id, lack = p.price - wallet.coins;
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
                      <button disabled={lack > 0} onClick={() => (sure !== p.id ? setSure(p.id) : void wallet.buyPerk(p.id).then((ok) => ok && (sfx.reveal('rare'), use(p))))}>
                        {sure === p.id ? 'לקנות?' : <Coins n={p.price} />}
                      </button>
                    )}
                  </div>
                );
              })}
            </section>
          ))}
        </div>
      )}
      <p className="prz__how">כאן בוחרים בדיוק מה לוקחים, בלי מזל.</p>
      {box && <Reveal c={box} onClose={() => setBox(null)} />}
      {show && <Finish key={show.at} kind={show.id} mine={[...wallet.shelf.count.keys()]} onEnd={() => setShow(null)} />}
    </div>
  );
}
