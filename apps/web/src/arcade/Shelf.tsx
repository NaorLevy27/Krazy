import { BREW, doublesOf, EXTRA, hasKrazyk, inSet, isSeason, krazykAt, krazykKey, LEGEND, POWDER, prizeFor, RARITY_LABEL, rarityOf, seasonAt, SERIES, SET, SHINE, shelfOf, trickOf, TRICK_LINE, SPARKS_FOR_NIGHT, type Shelf } from '@krazy/economy';
import { IconBack } from '@krazy/ui';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { saveAvatar, useAvatar } from '../app/avatar';
import { buzz } from '../app/haptics';
import { sfx } from '../app/sound';
import { ALL_KRAZYKS, useWallet, type Catch } from '../app/wallet';
import { Coins } from '../components/Coin';
import { Sheet } from '../components/Sheet';
import { useRail } from '../components/useRail';
import { useOnline } from '../online/account';
import { friendShelf, giveKrazyk } from '../online/gifts';
import { Blank } from './Blank';
import { KrazykPic } from './KrazykPic';
import { Performer } from './Performer';
import { Reveal } from './Reveal';

const WHEN: Readonly<Record<string, string>> = { winter: 'בחורף', carnival: 'בפורים', spring: 'באביב', summer: 'בקיץ' };

/** Everyone on the shelf, series by series; or a friend's, with what they are missing. */
export function ShelfScreen() {
  const [params] = useSearchParams();
  const friend = params.get('friend');
  const { social } = useOnline();
  const who = friend ? social?.friends.find((f) => f.id === friend) : undefined;
  const wallet = useWallet();
  const [theirs, setTheirs] = useState<Shelf | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!friend) return;
    let alive = true;
    void friendShelf(friend).then((rows) => alive && setTheirs(shelfOf(rows)), () => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [friend]);
  const shelf = friend ? theirs : wallet.shelf;
  const navigate = useNavigate();
  const [at, setAt] = useState(() => {
    return Math.max(0, SERIES.findIndex((s) => s.id === params.get('series')));
  });
  const [open, setOpen] = useState<number | null>(null);
  const [box, setBox] = useState<Catch | null>(null);
  /** The whole shelf joins in for the tricks that say so. */
  const [party, setParty] = useState<string | null>(null);
  useEffect(() => {
    if (!party) return;
    const t = window.setTimeout(() => setParty(null), 2600);
    return () => window.clearTimeout(t);
  }, [party]);
  const s = SERIES[at]!;
  const rail = useRail<HTMLElement>(at);
  const doubles = friend ? 0 : SERIES.reduce((n, m) => n + SET.reduce((k, _, i) => k + doublesOf(wallet.shelf, m.id, i), 0), 0);
  return (
    <div className="page shf" style={{ '--c': s.color } as React.CSSProperties}>
      <header className="mach__top">
        <button className="icon-btn" onClick={() => navigate(-1)} aria-label="חזרה">
          <IconBack />
        </button>
        <h1>{friend ? `המדף של ${who?.name ?? '…'}` : 'המדף שלי'}</h1>
        <span className="shf__sum">
          {shelf?.count.size ?? 0}/{ALL_KRAZYKS}
        </span>
      </header>
      {!friend && (
        <p className="shf__powder">
          ✨ {wallet.shelf.powder} אבקת צ׳ילי: ממיסים כפילות, ומבשלים את מי שחסר{doubles > 0 && ` · ${doubles === 1 ? 'כפילות אחת' : `${doubles} כפילויות`}`}
        </p>
      )}
      <nav {...rail} className="shop-tabs" role="tablist" aria-label="סדרות">
        {SERIES.map((x, i) => (
          <button key={x.id} role="tab" aria-selected={i === at} className={i === at ? 'is-on' : ''} onClick={() => setAt(i)}>
            {x.label} {shelf && inSet(shelf, x.id) > 0 && <small>{x.krazyks.filter((_, k) => hasKrazyk(shelf, x.id, k)).length}/8</small>}
          </button>
        ))}
      </nav>
      <h2 className="shf__name">
        {s.name}
        {isSeason(s.id) && s.id !== seasonAt(Date.now()).id && <small> · המכונה חוזרת {WHEN[s.id]}</small>}
      </h2>
      {failed ? (
        <p className="shf__empty">המדף לא נטען. כדאי לנסות שוב עוד רגע.</p>
      ) : !shelf ? (
        <p className="shf__empty">רגע…</p>
      ) : (
        <div className={`shf__grid ${party ? `is-party is-${party}` : ''}`}>
          {s.krazyks.map((k, i) => {
            const has = hasKrazyk(shelf, s.id, i), r = rarityOf(i), extra = friend ? 0 : doublesOf(shelf, s.id, i);
            const give = friend && !has && doublesOf(wallet.shelf, s.id, i) > 0;
            return (
              <button key={i} className={`shf__one is-${r} ${has ? 'is-mine' : ''} ${give ? 'is-give' : ''}`} onClick={() => setOpen(i)} aria-label={has ? k.name : `חסר: ${RARITY_LABEL[r]}`}>
                {has ? <KrazykPic machine={s.id} i={i} how={shelf.shining.has(krazykKey(s.id, i)) ? 'shine' : ''} size={76} mute /> : <Blank rarity={r} />}
                <b>{has ? k.name : i === EXTRA ? 'הבלעדי' : i === LEGEND ? 'האגדי' : 'עוד בקופסה'}</b>
                <small>{RARITY_LABEL[r]}</small>
                {extra > 0 && <em dir="ltr">+{extra}</em>}
                {give && <em>🎁</em>}
              </button>
            );
          })}
        </div>
      )}
      <Sheet open={open !== null} onClose={() => setOpen(null)} label="קרייזיק">
        {open !== null && shelf && <Card key={`${s.id}${open}`} series={s.id} i={open} shelf={shelf} friend={friend ? { id: friend, name: who?.name ?? '' } : null} onGiven={() => setOpen(null)} onBox={(c) => (setOpen(null), setBox(c))} onTrick={(x) => (x === 'dj' || x === 'lights') && setParty(x)} />}
      </Sheet>
      {box && <Reveal c={box} onClose={() => setBox(null)} />}
    </div>
  );
}

function Card({ series, i, shelf, friend, onGiven, onBox, onTrick }: { series: string; i: number; shelf: Shelf; friend: { id: string; name: string } | null; onGiven(): void; onBox(c: Catch): void; onTrick(trick: string): void }) {
  const wallet = useWallet();
  const avatar = useAvatar();
  const navigate = useNavigate();
  const { social } = useOnline();
  const k = krazykAt(series, i), r = rarityOf(i), key = krazykKey(series, i);
  const has = hasKrazyk(shelf, series, i), extra = doublesOf(wallet.shelf, series, i);
  const [note, setNote] = useState<string | null>(null);
  const [giving, setGiving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [hop, setHop] = useState(0);
  const perform = () => {
    setHop(hop + 1);
    if (has) onTrick(trickOf(series, i));
  };
  const shines = wallet.shelf.shining.has(key), mine = avatar.buddy === key;
  const give = async (to: string, name: string) => {
    if (busy) return;
    setBusy(true);
    const r = await giveKrazyk(to, key);
    if (r.ok) {
      await wallet.gift('gave', key, r.id);
      sfx.reveal('rare');
      setNote(`${k.name} בדרך אל ${name} 🎁`);
      setGiving(false);
      if (friend) window.setTimeout(onGiven, 1400);
    } else setNote(r.why);
    setBusy(false);
  };
  const price = prizeFor(series, i);
  return (
    <div className={`kcard is-${r}`}>
      <button className="kcard__pic" onClick={() => (perform(), buzz(8))} aria-label={has ? k.name : 'עוד לא נתפס'}>
        {has ? <Performer machine={series} i={i} how={shelf.shining.has(key) ? 'shine' : ''} size={140} turn={hop} /> : <Blank rarity={r} size={110} />}
      </button>
      <h2>{has ? k.name : 'עוד לא נתפס'}</h2>
      <p className="kcard__rarity">{RARITY_LABEL[r]}</p>
      {has && <p className="kcard__line">{k.line}</p>}
      {has && (
        <button className="kcard__trick" onClick={perform}>
          🎩 הטריק: {TRICK_LINE[trickOf(series, i)]}
        </button>
      )}
      {!has && i === EXTRA && <p className="kcard__line">מגיע לבד למי שאוסף את כל השישה של הסדרה.</p>}
      {!has && i === LEGEND && <p className="kcard__line">יוצא רק בליל האגדי, אחרי {SPARKS_FOR_NIGHT} ניצוצות.</p>}
      {friend ? (
        !has && extra > 0 ? (
          <button className="k-btn k-btn--primary k-btn--block" disabled={busy} onClick={() => void give(friend.id, friend.name)}>
            🎁 יש לי כפול, לתת במתנה
          </button>
        ) : (
          <p className="kcard__line">{has ? '' : `חסר ל${friend.name}. כשתהיה לך כפילות, אפשר לתת אותה כאן.`}</p>
        )
      ) : has ? (
        <div className="kcard__acts">
          <button className={`k-btn ${mine ? 'k-btn--ghost' : 'k-btn--primary'} k-btn--block`} onClick={() => (saveAvatar({ ...avatar, buddy: mine ? null : key }), setNote(mine ? null : `${k.name} בא איתך למשחקים`))}>
            {mine ? '✓ המלווה שלך · להוריד' : 'לקחת כמלווה למשחקים'}
          </button>
          {extra > 0 && (
            <div className="kcard__row">
              <button className="k-btn k-btn--ghost" onClick={() => setGiving(!giving)}>
                🎁 מתנה ({extra})
              </button>
              <button className="k-btn k-btn--ghost" onClick={() => void wallet.melt(series, i).then((ok) => ok && (sfx.melt(), setNote(`+${POWDER[r]} אבקת צ׳ילי`)))}>
                ✨ להמיס (+{POWDER[r]})
              </button>
            </div>
          )}
          {!shines && (
            <button className="k-btn k-btn--ghost k-btn--block" disabled={wallet.coins < SHINE[r]} onClick={() => void wallet.shine(series, i).then((x) => x.ok && sfx.reveal('epic'))}>
              {wallet.coins < SHINE[r] ? <>להבריק: חסרים <Coins n={SHINE[r] - wallet.coins} /></> : <>להבריק ב־<Coins n={SHINE[r]} /></>}
            </button>
          )}
        </div>
      ) : i < SET.length ? (
        <div className="kcard__acts">
          {wallet.machines.includes(series) && (
            <button className="k-btn k-btn--primary k-btn--block" onClick={() => navigate(`/arcade/${series}`)}>
              למכונה, לתפוס
            </button>
          )}
          <button className="k-btn k-btn--ghost k-btn--block" disabled={wallet.shelf.powder < BREW[r]} onClick={() => void wallet.brew(series, i).then((ok) => ok && onBox({ result: 'hold', machine: series, doll: i, fresh: true, full: inSet(shelf, series) === SET.length - 1 }))}>
            {wallet.shelf.powder < BREW[r] ? `לבשל מאבקה: חסרים ${BREW[r] - wallet.shelf.powder} ✨` : `לבשל ב־${BREW[r]} ✨`}
          </button>
          <button className="k-btn k-btn--ghost k-btn--block" disabled={wallet.tickets < price} onClick={() => void wallet.prize(series, i).then((ok) => ok && onBox({ result: 'hold', machine: series, doll: i, fresh: true, full: inSet(shelf, series) === SET.length - 1 }))}>
            {wallet.tickets < price ? `בדלפק: חסרים ${price - wallet.tickets} 🎟️` : `לקחת ב־${price} 🎟️`}
          </button>
        </div>
      ) : null}
      {giving &&
        (social?.friends.length ? (
          <div className="kcard__friends">
            {social.friends.map((f) => (
              <button key={f.id} disabled={busy} onClick={() => void give(f.id, f.name)}>
                <bdi>{f.name}</bdi>
              </button>
            ))}
          </div>
        ) : (
          <p className="kcard__line">מתנות עוברות לחברים. מוסיפים חבר במסך החברים.</p>
        ))}
      {note && (
        <p className="kcard__note" role="status">
          {note}
        </p>
      )}
    </div>
  );
}
