import { What } from '../components/What';
import { COMPANION, doesAsMuchAs, SECOND_AT, secondTrick, type KTrick, bondAt, GROW_PRICE, allDoubles, BREW, doublesOf, EVERY, EVERY_COINS, hasKrazyk, isSeason, krazykAt, krazykKey, LEGEND, POWDER, prizeFor, RARITY_LABEL, RARITY_ORDER, rarityOf, readKrazyk, SERIES, shelfOf, TOURER_SERIES, GUESTS, isGuest, STORY, STORY_SERIES, TOURER_FROM, SHINE, SPARKS_FOR_NIGHT, TRICK_LINE, trickOf, WAVES, type DollRarity, type Shelf } from '@krazy/economy';
import { IconBack } from '@krazy/ui';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { setPlain, useForms, usePlain } from '../app/forms';
import { saveAvatar, useAvatar } from '../app/avatar';
import { buzz } from '../app/haptics';
import { sfx } from '../app/sound';
import { ALL_KRAZYKS, useWallet, type Catch } from '../app/wallet';
import { Coins } from '../components/Coin';
import { Sheet } from '../components/Sheet';
import { useRail } from '../components/useRail';
import { useOnline } from '../online/account';
import { friendShelf, giveKrazyk } from '../online/gifts';
import { TabBar } from '../components/TabBar';
import { Blank } from './Blank';
import { shareKrazyk } from './shareCard';
import { KrazykPic } from './KrazykPic';
import { Performer } from './Performer';
import { Reveal } from './Reveal';
import { Ribbons, RibbonShelf } from './Ribbons';

const WHEN: Readonly<Record<string, string>> = { winter: 'בחורף', carnival: 'בפורים', spring: 'באביב', summer: 'בקיץ' };

interface One {
  readonly series: string;
  readonly i: number;
  readonly r: DollRarity;
}
const EVERYONE: readonly One[] = [...SERIES.flatMap((s) => s.krazyks.map((_, i) => ({ series: s.id, i, r: rarityOf(i) }))), ...GUESTS.map((g) => ({ ...g, r: rarityOf(g.i) }))];

/** One collection, by how rare; or a friend's, with what they are missing. */
export function ShelfScreen() {
  const [params] = useSearchParams();
  const friend = params.get('friend');
  const forms = useForms();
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
  const [tab, setTab] = useState<DollRarity | 'all'>('all');
  const [open, setOpen] = useState<string | null>(null);
  const [box, setBox] = useState<Catch | null>(null);
  /** The whole shelf joins in for the tricks that say so. */
  const [party, setParty] = useState<string | null>(null);
  useEffect(() => {
    if (!party) return;
    const t = window.setTimeout(() => setParty(null), 2600);
    return () => window.clearTimeout(t);
  }, [party]);
  const rail = useRail<HTMLElement>(tab);
  const doubles = friend ? 0 : allDoubles(wallet.shelf).reduce((n, d) => n + d.n, 0);
  /** What waits for this friend here: a double of mine they don't have. */
  const canGive = (k: One) => friend !== null && shelf !== null && !hasKrazyk(shelf, k.series, k.i) && doublesOf(wallet.shelf, k.series, k.i) > 0;
  const rank = (k: One) => (canGive(k) ? 0 : shelf && hasKrazyk(shelf, k.series, k.i) ? 1 : 2);
  const list = EVERYONE.filter((k) => tab === 'all' || k.r === tab).sort((a, b) => rank(a) - rank(b) || RARITY_ORDER.indexOf(b.r) - RARITY_ORDER.indexOf(a.r));
  const has = (k: One) => shelf !== null && hasKrazyk(shelf, k.series, k.i);
  const met = EVERYONE.filter(has).length;
  return (
    <div className="page shf has-tabs">
      <header className="mach__top">
        <button className="icon-btn" onClick={() => (friend ? navigate(-1) : navigate('/shelf'))} aria-label={friend ? 'חזרה' : 'לגן'}>
          <IconBack />
        </button>
        <h1>{friend ? `הקרייזיקים של ${who?.name ?? '…'}` : 'המדף'}</h1>
        <span className="shf__sum">
          {met}/{ALL_KRAZYKS}
        </span>
      </header>
      {!friend && <RibbonShelf />}
      {!friend && (
        <What id="powder" className="shf__powder">
          <span>
            ✨ {wallet.shelf.powder} אבקת צ׳ילי{doubles > 0 && ` (${doubles} כפולים להמסה)`} · עוד {EVERY - (met % EVERY)} לפרס
          </span>
        </What>
      )}
      <nav {...rail} className="shop-tabs" role="tablist" aria-label="לפי נדירות">
        {(['all', ...RARITY_ORDER] as const).map((r) => {
          const of = EVERYONE.filter((k) => r === 'all' || k.r === r);
          return (
            <button key={r} role="tab" aria-selected={r === tab} className={`${r === tab ? 'is-on' : ''} is-${r}`} onClick={() => setTab(r)}>
              {r === 'all' ? 'כולם' : RARITY_LABEL[r]}{' '}
              <small dir="ltr">
                {of.filter(has).length}/{of.length}
              </small>
            </button>
          );
        })}
      </nav>
      {failed ? (
        <p className="shf__empty">הרשימה לא נטענה. כדאי לנסות שוב עוד רגע.</p>
      ) : !shelf ? (
        <p className="shf__empty">רגע…</p>
      ) : (
        <div className={`shf__grid ${party ? `is-party is-${party}` : ''}`}>
          {list.map((k) => {
            const key = krazykKey(k.series, k.i), here = has(k), give = canGive(k), extra = friend ? 0 : doublesOf(shelf, k.series, k.i), name = krazykAt(k.series, k.i).name;
            return (
              <button key={key} className={`shf__one is-${k.r} ${here ? 'is-mine' : ''} ${give ? 'is-give' : ''}`} onClick={() => setOpen(key)} aria-label={here || give ? name : `חסר: ${RARITY_LABEL[k.r]}`}>
                {here || give ? <KrazykPic machine={k.series} i={k.i} how={here && shelf.shining.has(key) ? 'shine' : ''} form={friend ? 0 : forms(key)} size={76} mute /> : <Blank rarity={k.r} />}
                {(here || give) && <b>{name}</b>}
                <small>{RARITY_LABEL[k.r]}</small>
                {extra > 0 && <em dir="ltr">+{extra}</em>}
                {give && <em>🎁</em>}
              </button>
            );
          })}
        </div>
      )}
      <Sheet open={open !== null} onClose={() => setOpen(null)} label="קרייזיק">
        {open !== null && shelf && <Card key={open} series={readKrazyk(open)!.series} i={readKrazyk(open)!.i} shelf={shelf} friend={friend ? { id: friend, name: who?.name ?? '' } : null} onGiven={() => setOpen(null)} onBox={(c) => (setOpen(null), setBox(c))} onTrick={(x) => (x === 'dj' || x === 'lights') && setParty(x)} />}
      </Sheet>
      {box && <Reveal c={box} onClose={() => setBox(null)} />}
      <TabBar />
    </div>
  );
}

export function Card({ series, i, shelf, friend, onGiven, onBox, onTrick }: { series: string; i: number; shelf: Shelf; friend: { id: string; name: string } | null; onGiven(): void; onBox(c: Catch): void; onTrick(trick: string): void }) {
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
  const price = prizeFor(i);
  const bond = bondAt(wallet.points.get(key) ?? 0), step = bond.next ? (bond.next.at - bond.treats) * GROW_PRICE : 0;
  return (
    <div className={`kcard is-${r}`}>
      <button className="kcard__pic" onClick={() => (perform(), buzz(8))} aria-label={has ? k.name : 'עוד לא נתפס'}>
        {has ? <Performer machine={series} i={i} how={shelf.shining.has(key) ? 'shine' : ''} form={friend ? 0 : forms(key)} size={140} turn={hop} act={act} /> : <Blank rarity={r} size={110} />}
      </button>
      {duo && hop > 0 && (
        <p className="kcard__line" key={hop}>
          <span className="kcard__duet">
            <KrazykPic machine={duo.series} i={duo.i} how={shelf.shining.has(krazykKey(duo.series, duo.i)) ? 'shine' : ''} size={54} face="happy" mute />
          </span>{' '}
          דואט עם {krazykAt(duo.series, duo.i).name}!
        </p>
      )}
      <h2>{has ? k.name : 'עוד לא נתפס'}</h2>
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
      {!has && i === LEGEND && <p className="kcard__line">יוצא רק בליל האגדי, אחרי {SPARKS_FOR_NIGHT} ניצוצות.</p>}
      {!has && series === TOURER_SERIES && <p className="kcard__line">מחכה בסוף הקרייזי פס. בכל חודש מגיע מישהו אחר.</p>}
      {!has && series === STORY_SERIES && <p className="kcard__line">מצטרף בסוף פרק {i - TOURER_FROM + 1} של המסע, ״{STORY[i - TOURER_FROM]!.name}״.</p>}
      {!has && !friend && !isGuest(series) && !wallet.families.includes(series) && <p className="kcard__line">{isSeason(series) ? `אורח עונתי. חוזר למכונה ${WHEN[series]}` : `מצטרף למכונה ברמת חריפות ${WAVES.find((w) => w.families.includes(series))?.level} 🌶️`}</p>}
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
          <div className="kcard__bond">
            <span>
              <b>{bond.now ? `${bond.now.icon} ${bond.now.name}` : 'עוד לא מכירים'}</b>
              <small>{bond.next ? `${bond.next.name} ${bond.next.icon}: ${bond.next.gives}` : 'אין קרוב מזה'}</small>
            </span>
            {bond.next && (
              <button className="k-btn k-btn--secondary" disabled={wallet.coins < step} onClick={() => void wallet.grow(key).then((ok) => ok && (sfx.reveal('epic'), setHop((h) => h + 1)))}>
                לשדרג <Coins n={step} size={13} />
              </button>
            )}
          </div>
          {bond.rank >= SECOND_AT && (
            <button className="kcard__trick" aria-pressed={plain.has(key)} onClick={() => setPlain(key, !plain.has(key))}>
              {plain.has(key) ? '✨ להראות את הצורה החדשה' : '↩ להראות את הצורה המקורית'}
            </button>
          )}
          <Ribbons of={key} />
          <button className="k-btn k-btn--secondary k-btn--block" onClick={() => navigate(`/shelf?at=${key}`)}>
            🍓 להאכיל ולשחק בגן
          </button>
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
      ) : i < LEGEND ? (
        <div className="kcard__acts">
          {wallet.families.includes(series) && (
            <button className="k-btn k-btn--primary k-btn--block" onClick={() => navigate('/arcade/claw')}>
              למכונה, לתפוס
            </button>
          )}
          <button className="k-btn k-btn--ghost k-btn--block" disabled={wallet.shelf.powder < BREW[r]} onClick={() => void wallet.brew(series, i).then((ok) => ok && onBox({ result: 'hold', machine: series, doll: i, fresh: true }))}>
            {wallet.shelf.powder < BREW[r] ? `לבשל מאבקה: חסרים ${BREW[r] - wallet.shelf.powder} ✨` : `לבשל ב־${BREW[r]} ✨`}
          </button>
          <button className="k-btn k-btn--ghost k-btn--block" disabled={wallet.coins < price} onClick={() => void wallet.prize(series, i).then((ok) => ok && onBox({ result: 'hold', machine: series, doll: i, fresh: true }))}>
            {wallet.coins < price ? <>בדלפק: חסרים <Coins n={price - wallet.coins} /></> : <>לקחת ב־<Coins n={price} /></>}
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
