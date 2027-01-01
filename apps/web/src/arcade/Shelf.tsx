import { What } from '../components/What';
import { COMPANION, doesAsMuchAs, SECOND_AT, secondTrick, type KTrick, bondAt, allDoubles, doublesOf, hasKrazyk, krazykAt, krazykKey, POWDER, RARITY_LABEL, RARITY_ORDER, rarityOf, readKrazyk, SERIES, shelfOf, GUESTS, SHINE, STARTERS, TRICK_LINE, trickOf, type DollRarity, type Shelf } from '@krazy/economy';
import { IconBack } from '@krazy/ui';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { setPlain, useForms, usePlain } from '../app/forms';
import { saveAvatar, useAvatar } from '../app/avatar';
import { buzz } from '../app/haptics';
import { sfx } from '../app/sound';
import { useWallet } from '../app/wallet';
import { Coins } from '../components/Coin';
import { Sheet } from '../components/Sheet';
import { useOnline } from '../online/account';
import { friendShelf, giveKrazyk } from '../online/gifts';
import { TabBar } from '../components/TabBar';
import { shareKrazyk } from './shareCard';
import { KrazykPic } from './KrazykPic';
import { Performer } from './Performer';
import { Ribbons, RibbonShelf } from './Ribbons';

interface One {
  readonly series: string;
  readonly i: number;
  readonly r: DollRarity;
}
const EVERYONE: readonly One[] = [...SERIES.flatMap((s) => s.krazyks.map((_, i) => ({ series: s.id, i, r: rarityOf(i) }))), ...GUESTS.map((g) => ({ ...g, r: rarityOf(g.i) }))];

/** Those who are here, to choose a companion from; or a friend's, with what may be given them. */
export function ShelfScreen() {
  const [params] = useSearchParams();
  const friend = params.get('friend');
  const forms = useForms();
  const { social } = useOnline();
  const who = friend ? social?.friends.find((f) => f.id === friend) : undefined;
  const wallet = useWallet(), avatar = useAvatar();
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
  const [open, setOpen] = useState<string | null>(null);
  /** The whole shelf joins in for the tricks that say so. */
  const [party, setParty] = useState<string | null>(null);
  useEffect(() => {
    if (!party) return;
    const t = window.setTimeout(() => setParty(null), 2600);
    return () => window.clearTimeout(t);
  }, [party]);
  const doubles = friend ? 0 : allDoubles(wallet.shelf).reduce((n, d) => n + d.n, 0);
  /** What waits for this friend here: a double of mine they don't have. */
  const canGive = (k: One) => friend !== null && shelf !== null && !hasKrazyk(shelf, k.series, k.i) && doublesOf(wallet.shelf, k.series, k.i) > 0;
  const rank = (k: One) => (canGive(k) ? 0 : shelf && hasKrazyk(shelf, k.series, k.i) ? 1 : 2);
  const list = EVERYONE.filter((k) => canGive(k) || (shelf && hasKrazyk(shelf, k.series, k.i))).sort((a, b) => rank(a) - rank(b) || RARITY_ORDER.indexOf(b.r) - RARITY_ORDER.indexOf(a.r));
  const has = (k: One) => shelf !== null && hasKrazyk(shelf, k.series, k.i);
  return (
    <div className="page shf has-tabs">
      <header className="mach__top">
        <button className="icon-btn" onClick={() => (friend ? navigate(-1) : navigate('/profile'))} aria-label="חזרה">
          <IconBack />
        </button>
        <h1>{friend ? `הקרייזיקים של ${who?.name ?? '…'}` : 'המלווים שלי'}</h1>
      </header>
      {!friend && <RibbonShelf />}
      {!friend && (
        <What id="powder" className="shf__powder">
          <span>
            ✨ {wallet.shelf.powder} אבקת צ׳ילי{doubles > 0 && ` (${doubles} כפולים להמסה)`}
          </span>
        </What>
      )}
      {failed ? (
        <p className="shf__empty">הרשימה לא נטענה. כדאי לנסות שוב עוד רגע.</p>
      ) : !shelf ? (
        <p className="shf__empty">רגע…</p>
      ) : !friend && !shelf.count.size ? (
        <Starters />
      ) : !list.length ? (
        <p className="shf__empty">אין כאן אף אחד עדיין.</p>
      ) : (
        <div className={`shf__grid ${party ? `is-party is-${party}` : ''}`}>
          {list.map((k) => {
            const key = krazykKey(k.series, k.i), here = has(k), give = canGive(k), extra = friend ? 0 : doublesOf(shelf, k.series, k.i), name = krazykAt(k.series, k.i).name;
            return (
              <button key={key} className={`shf__one is-${k.r} ${here ? 'is-mine' : ''} ${give ? 'is-give' : ''}`} onClick={() => setOpen(key)} aria-label={name}>
                <KrazykPic machine={k.series} i={k.i} how={here && shelf.shining.has(key) ? 'shine' : ''} form={friend ? 0 : forms(key)} size={76} mute />
                <b>{name}</b>
                {!friend && avatar.buddy === key && <i>המלווה שלך</i>}
                <small>{RARITY_LABEL[k.r]}</small>
                {extra > 0 && <em dir="ltr">+{extra}</em>}
                {give && <em>🎁</em>}
              </button>
            );
          })}
        </div>
      )}
      <Sheet open={open !== null} onClose={() => setOpen(null)} label="קרייזיק">
        {open !== null && shelf && <Card key={open} series={readKrazyk(open)!.series} i={readKrazyk(open)!.i} shelf={shelf} friend={friend ? { id: friend, name: who?.name ?? '' } : null} onGiven={() => setOpen(null)} onTrick={(x) => (x === 'dj' || x === 'lights') && setParty(x)} />}
      </Sheet>
      <TabBar />
    </div>
  );
}

/** Whoever has nobody yet takes one along. */
function Starters() {
  const { starter } = useWallet(), avatar = useAvatar();
  return (
    <>
      <p className="shf__empty">מי בא איתך? המלווה יושב בצד, מגיב למשחק, ולא עוזר לפתור.</p>
      <div className="shf__grid">
        {STARTERS.map((key) => {
          const { series, i } = readKrazyk(key)!;
          return (
            <button key={key} className="shf__one is-mine" onClick={() => void starter(key).then((ok) => ok && (sfx.reveal('rare'), saveAvatar({ ...avatar, buddy: key })))}>
              <KrazykPic machine={series} i={i} size={76} mute />
              <b>{krazykAt(series, i).name}</b>
            </button>
          );
        })}
      </div>
    </>
  );
}

export function Card({ series, i, shelf, friend, onGiven, onTrick }: { series: string; i: number; shelf: Shelf; friend: { id: string; name: string } | null; onGiven(): void; onTrick(trick: string): void }) {
  const wallet = useWallet();
  const avatar = useAvatar(), forms = useForms(), plain = usePlain();
  const navigate = useNavigate();
  const { social } = useOnline();
  const k = krazykAt(series, i), r = rarityOf(i), key = krazykKey(series, i);
  const has = hasKrazyk(shelf, series, i), extra = doublesOf(wallet.shelf, series, i);
  const [note, setNote] = useState<string | null>(null);
  const [giving, setGiving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [hop, setHop] = useState(0);
  // Each time with someone else from the shelf.
  const others = useMemo(() => [...shelf.count.keys()].filter((x) => x !== key), [shelf, key]);
  const duo = has && doesAsMuchAs(i, 'wonderful') && others.length ? readKrazyk(others[(hop * 7) % others.length]!) : null;
  const [act, setAct] = useState<KTrick | undefined>(undefined);
  const perform = (other?: KTrick) => {
    setAct(other);
    setHop(hop + 1);
    // A wonderful one gets the whole shelf dancing, whatever its own trick is.
    if (has) onTrick(doesAsMuchAs(i, 'wonderful') ? 'dj' : (other ?? trickOf(series, i)));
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
  const bond = bondAt(wallet.points.get(key) ?? 0);
  return (
    <div className={`kcard is-${r}`}>
      <button className="kcard__pic" onClick={() => (perform(), buzz(8))} aria-label={k.name}>
        <Performer machine={series} i={i} how={shelf.shining.has(key) ? 'shine' : ''} form={friend ? 0 : forms(key)} size={140} turn={hop} act={act} />
      </button>
      {duo && hop > 0 && (
        <p className="kcard__line" key={hop}>
          <span className="kcard__duet">
            <KrazykPic machine={duo.series} i={duo.i} how={shelf.shining.has(krazykKey(duo.series, duo.i)) ? 'shine' : ''} size={54} face="happy" mute />
          </span>{' '}
          דואט עם {krazykAt(duo.series, duo.i).name}!
        </p>
      )}
      <h2>{k.name}</h2>
      <p className="kcard__rarity">{RARITY_LABEL[r]}</p>
      {has && <p className="kcard__line">{k.line}</p>}
      {!friend && <p className="kcard__does">כמלווה: {COMPANION[r]}</p>}
      {has && (
        <button className="kcard__trick" onClick={() => perform()}>
          🎩 הטריק: {TRICK_LINE[trickOf(series, i)]}
        </button>
      )}
      {has && !friend && (
        <button className="kcard__trick" disabled={bond.rank < SECOND_AT} onClick={() => perform(secondTrick(series, i))}>
          {bond.rank < SECOND_AT ? '🔒 טריק שני, כשתהיו חברים 🎀' : `🎩 ועוד אחד: ${TRICK_LINE[secondTrick(series, i)]}`}
        </button>
      )}
      {friend ? (
        !has && extra > 0 ? (
          <button className="k-btn k-btn--primary k-btn--block" disabled={busy} onClick={() => void give(friend.id, friend.name)}>
            🎁 יש לי כפול, לתת במתנה
          </button>
        ) : (
          <p className="kcard__line">{has ? '' : ''}</p>
        )
      ) : has ? (
        <div className="kcard__acts">
          <div className="kcard__bond">
            <span>
              <b>{bond.now ? `${bond.now.icon} ${bond.now.name}` : 'עוד לא מכירים'}</b>
              <small>{bond.next ? `${bond.next.name} ${bond.next.icon} אחרי עוד ${bond.next.at - bond.treats} ימי משחק יחד` : 'אין קרוב מזה'}</small>
            </span>
          </div>
          {bond.rank >= SECOND_AT && (
            <button className="kcard__trick" aria-pressed={plain.has(key)} onClick={() => setPlain(key, !plain.has(key))}>
              {plain.has(key) ? '✨ להראות את הכוכבים' : 'להסתיר את הכוכבים'}
            </button>
          )}
          <Ribbons of={key} />
          <button className={`k-btn ${mine ? 'k-btn--ghost' : 'k-btn--primary'} k-btn--block`} onClick={() => (saveAvatar({ ...avatar, buddy: mine ? null : key }), setNote(mine ? null : `מעכשיו משחקים יחד עם ${k.name}`))}>
            {mine ? '✓ המלווה שלך · להוריד' : 'לקחת כמלווה למשחקים'}
          </button>
          {extra > 0 && (
            <div className="kcard__row">
              <button className="k-btn k-btn--ghost" disabled={i > 6} onClick={() => setGiving(!giving)}>
                🎁 מתנה ({extra})
              </button>
              <button className="k-btn k-btn--ghost" onClick={() => void wallet.melt(series, i).then((ok) => ok && (sfx.melt(), setNote(`+${POWDER[r]} אבקת צ׳ילי`)))}>
                ✨ להמיס (+{POWDER[r]})
              </button>
            </div>
          )}
          <button className="k-btn k-btn--ghost k-btn--block" onClick={() => void shareKrazyk(series, i, shines).then((x) => x === 'saved' && setNote('התמונה נשמרה'))}>
            📸 לשתף תמונה
          </button>
          {!shines && (
            <button className="k-btn k-btn--ghost k-btn--block" disabled={wallet.coins < SHINE[r]} onClick={() => void wallet.shine(series, i).then((x) => x.ok && sfx.reveal('epic'))}>
              {wallet.coins < SHINE[r] ? <>להבריק: חסרים <Coins n={SHINE[r] - wallet.coins} /></> : <>להבריק ב־<Coins n={SHINE[r]} /></>}
            </button>
          )}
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
