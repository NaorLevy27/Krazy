import { BOX_COINS, BOX_KIND, BOX_ODDS, CAPSULES, isTight, NEED, needFor, PULL_PRICE, PULL_TICKETS, pullPrice, pullTickets, RARITIES, RARITY_NAME, refillAt, STOCK_BOXES, STOCK_CAPSULES, STOCK_HOURS, stockOf, stockRound, TIGHT_AFTER, type CapsuleRarity, type Target } from '@krazy/economy';
import { IconBack } from '@krazy/ui';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { buzz } from '../app/haptics';
import { useSettings } from '../app/settings';
import { originOr } from '../app/places';
import { motor, sfx } from '../app/sound';
import { useWallet, type Catch } from '../app/wallet';
import { Coins, IconCoin } from '../components/Coin';
import { Sheet } from '../components/Sheet';
import { WalletCoins } from '../components/WalletCoins';
import { HALF_X, HALF_Z, HOLE_X, HOLE_Z, Pit, SIDE, BALL, type Grab, type Load } from './pit';
import { CAPSULE_COLOR } from './colors';
import { ClawFrame } from './ClawFrame';
import { PitView } from './pitView';
import { Reveal } from './Reveal';
import { Stick } from './Stick';

/** The one machine, and one heap: what is in the boxes is anybody's guess. */
export function ClawMachine() {
  return useWallet().ready ? <Machine /> : <ClawFrame />;
}

const COLOR = '#ff5ca8';
/** Seconds to aim in, from when the coins are in. */
const AIM = 10;
/** How long the coins take to fall in. */
const COINS_IN = 1_050;
const clock = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};
const GRIP = [
  [0.8, 'אחיזה מושלמת!'],
  [0.62, 'אחיזה טובה'],
  [0.4, 'אחיזה רופפת…'],
  [0, 'בקושי נוגע…'],
] as const;

/** After it slipped: the one thing that would have helped most. Sides are the player's own, on the glass. */
export function advice({ dx, dz, level, still }: Pick<Grab, 'dx' | 'dz' | 'level' | 'still'>): string {
  if (Math.hypot(dx, dz) < 0.17) return still < 0.75 ? 'כמעט! לחכות שהמנוף יפסיק להתנדנד' : level < 0.6 ? 'כמעט! הקופסה עמדה עקום. לבחור אחת ישרה' : 'כמעט! ממש על הקצה. עוד פעם בדיוק שם';
  return `כמעט! לכוון קצת יותר ${Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 'ימינה' : 'שמאלה') : dz < 0 ? 'לעומק, אל הקיר' : 'קדימה, אליך'}`;
}
/** What the ring says, while aiming. */
type Mark = 'good' | 'side' | 'none';
const MARK: Readonly<Record<Mark, string>> = { good: 'בול! עכשיו להוריד', side: 'קרוב, עוד קצת לאמצע', none: 'אין פה כלום. הטבעת מראה איפה יורדים' };

/** The heap from above, small: how deep the claw is, with no guessing. */
function topView(g: CanvasRenderingContext2D, p: Pit, good: Mark): void {
  const { width: w, height: h } = g.canvas, at = (x: number, z: number) => [((x + HALF_X) / (HALF_X * 2)) * w, ((z + HALF_Z) / (HALF_Z * 2)) * h] as const, k = w / (HALF_X * 2);
  g.fillStyle = '#1b0f52';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#05020f';
  const [hx, hz] = at(HOLE_X, HOLE_Z);
  g.fillRect(0, hz, hx, h);
  for (const t of [...p.things].sort((a, b) => a.body.position.y - b.body.position.y)) {
    if (t.held) continue;
    const [x, y] = at(t.body.position.x, t.body.position.z), up = Math.min(1, t.body.position.y / 2);
    g.globalAlpha = 0.55 + up * 0.45;
    g.fillStyle = t.kind === 'capsule' ? CAPSULE_COLOR[t.rarity ?? 'common']! : t.kind === 'gold' ? '#ffc21a' : '#d99a5c';
    const r = (t.kind === 'capsule' ? BALL : SIDE / 2) * k * 0.92;
    if (t.kind === 'capsule') g.beginPath(), g.arc(x, y, r, 0, 7), g.fill();
    else g.fillRect(x - r, y - r, r * 2, r * 2), (g.strokeStyle = '#3a1c0a'), g.strokeRect(x - r, y - r, r * 2, r * 2);
  }
  g.globalAlpha = 1;
  const c = p.hub(), [x, y] = at(c.x, c.z);
  g.strokeStyle = good === 'good' ? '#5dff9e' : good === 'side' ? '#ffe14a' : '#ffffff';
  g.lineWidth = 3;
  g.beginPath(), g.arc(x, y, 9, 0, 7), g.stroke();
  g.fillStyle = g.strokeStyle;
  g.fillRect(x - 1.5, y - 1.5, 3, 3);
}

function Machine() {
  const navigate = useNavigate();
  const wallet = useWallet();
  const { motion } = useSettings();
  // For the whole visit: the night ends the moment the box is caught, and its lights stay on until it opens.
  const [night] = useState(() => wallet.claw.night !== null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const pit = useRef<Pit | null>(null);
  const [busy, setBusy] = useState(false);
  const [say, setSay] = useState<string | null>(null);
  const [won, setWon] = useState<Catch | null>(null);
  /** What is in the slot. Until something is, the claw moves freely and no clock runs; it is charged only when the claw closes on something. */
  const [paid, setPaid] = useState<'coins' | 'tickets' | null>(null), [slot, setSlot] = useState<{ way: 'in' | 'back'; what: 'coins' | 'tickets' | 'free' } | null>(null), [hold, setHold] = useState(0);
  const [odds, setOdds] = useState(false);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);
  // A refill waits for the claw to finish what it is doing.
  const [round, setRound] = useState(() => stockRound(Date.now()));
  useEffect(() => {
    if (!busy && !won && !paid && !slot && stockRound(now) !== round) setRound(stockRound(now));
  }, [now, busy, won, paid, slot, round]);
  const stock = useMemo(() => stockOf(wallet.purchases, round * STOCK_HOURS * 3_600_000 + 1), [wallet.purchases, round]);
  const left = night ? 1 : stock.boxes + stock.capsules.length;
  const caught = useRef<Catch | null>(null), last = useRef('');
  const live = useRef(wallet);
  live.current = wallet;
  const misses = night ? (wallet.claw.night?.misses ?? 0) : wallet.claw.misses;
  const price = night || wallet.freePulls ? 0 : pullPrice(misses);
  const can = wallet.coins >= price;
  /** What to do better next time, from a slip until the claw moves again; and what the ring says meanwhile. */
  const [tip, setTip] = useState<string | null>(null), [mark, setMark] = useState<Mark>('none');
  const above = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);
  /** Seconds left to aim; null until the claw is moved. Then it goes down by itself. */
  const [aim, setAim] = useState<number | null>(null);
  const time = useRef<number | null>(null);
  const waits = useRef(false);
  waits.current = odds || won !== null;
  const inSlot = useRef(paid), slotTimer = useRef(0);
  inSlot.current = paid;
  const tix = price ? pullTickets(misses) : 0, byTickets = tix > 0 && wallet.tickets >= tix;
  const shown = (way: 'in' | 'back', what: 'coins' | 'tickets' | 'free', then?: () => void) => {
    setSlot({ way, what });
    window.clearTimeout(slotTimer.current);
    slotTimer.current = window.setTimeout(() => (setSlot(null), then?.()), motion === 'reduce' || window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 350 : COINS_IN);
  };
  const back = useRef(shown);
  back.current = shown;
  useEffect(() => () => window.clearTimeout(slotTimer.current), []);

  // What is in the machine as it is walked up to, and again whenever it is refilled.
  useEffect(() => {
    const el = canvas.current!, box = el.parentElement!;
    const s0 = stockOf(live.current.purchases, Date.now());
    const load: Load[] = night ? [{ kind: 'gold' }] : [...Array.from({ length: s0.boxes }, () => ({ kind: 'box' }) as const), ...s0.capsules.map((c) => ({ kind: 'capsule', rarity: c.rarity, slot: c.slot }) as const)].sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'capsule' ? 1 : -1));
    // Capsules lie among the boxes, one always near the top.
    if (!night) for (let i = 0; i < s0.capsules.length - 1; i++) load.splice(2 + i * 3, 0, load.pop()!);
    const still = motion === 'reduce' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let view: PitView;
    try {
      view = new PitView(el, night ? '#ffc21a' : COLOR, night, still);
    } catch {
      return setFailed(true);
    }
    const p = new Pit(
      load,
      (e, t) => {
        if (e === 'thud') sfx.thud();
        if (e === 'bump') sfx.bump(), buzz(18), view.knock(0.22), view.burst(p.hub(), '#ffffff', 8, 2);
        if (e === 'closed') sfx.clamp(), buzz(10);
        if (e === 'strain') sfx.near(), buzz([8, 40, 8, 40, 8]), setSay('מחליק… מחזיק…');
        if (e === 'slip' && t) sfx.slip(), buzz([40, 30, 60]), view.knock(0.3), view.burst(t.body.position, '#ff8fb1', 12), setSay('איי! ברח מהצבתות'), setTip(last.current);
        if (e === 'out' && caught.current) {
          const c = caught.current;
          caught.current = null;
          sfx.fall();
          buzz([20, 30, 20]);
          setSay('יש!!!');
          view.burst({ x: -1.8, y: 0.4, z: 1.1 }, '#ffe14a', 30, 6);
          window.setTimeout(() => setWon(c), 420);
        }
        if (e === 'ready') setBusy(false);
      },
      ({ thing, grip, ...how }) => {
        last.current = advice(how);
        // The claw is closing. What comes of it is settled and written down now.
        const w = live.current, tries = night ? (w.claw.night?.misses ?? 0) : w.claw.misses;
        const target: Target = !thing || thing.kind !== 'capsule' ? (night ? 'gold' : 'box') : (thing.rarity as CapsuleRarity);
        const sure = isTight(tries) && (target === 'box' || target === 'gold' || target === 'common'), by = inSlot.current ?? 'coins';
        setSay(thing ? (sure ? 'המנוף מהודק: זה שלך!' : GRIP.find(([k]) => grip >= k)![1]) : 'רק אוויר. התשלום חוזר אליך');
        if (!thing && !night) back.current('back', w.freePulls ? 'free' : by), sfx.coinBack();
        setHold(0);
        setPaid(null);
        void w.pull(target, thing ? grip : 0, thing?.slot, by).then((c) => {
          if (c?.result === 'hold') caught.current = c;
          p.decide(c?.result ?? 'air', w.claw.pulls ? needFor(target, tries) : 0.01);
        });
      },
    );
    pit.current = p;
    if (new URLSearchParams(window.location.search).has('qa')) (window as unknown as { __claw: Pit }).__claw = p;
    const fit = () => view.size(box.clientWidth, box.clientHeight);
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(box);
    let raf = 0, before = performance.now(), shown: number | null = null, said: Mark = 'none', n = 0;
    const small = above.current?.getContext('2d') ?? null;
    const frame = (t: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (t - before) / 1000);
      before = t;
      p.step(dt);
      const moving = Math.hypot(p.stick.x, p.stick.z) > 0.1;
      if (p.phase === 'aim') {
        const b = p.below(), m: Mark = !b.thing ? 'none' : b.off < 0.45 ? 'good' : 'side';
        if (m !== said) setMark((said = m));
        if (moving && inSlot.current) setTip(null);
      }
      if (small && n++ % 3 === 0) topView(small, p, said);
      if (p.phase !== 'aim' || !p.things.length) time.current = null;
      else if (!waits.current && time.current !== null) time.current -= dt;
      const s = time.current === null ? null : Math.max(0, Math.ceil(time.current));
      if (s !== shown) {
        if (s !== null && s <= 3) sfx.tick(), buzz(6);
        setAim((shown = s));
      }
      if (time.current !== null && time.current <= 0) (time.current = null), act.current();
      motor(p.phase === 'lift' ? 96 + p.slide * 60 : p.phase === 'drop' ? 62 : p.phase === 'carry' || (p.phase === 'aim' && moving) ? 78 : null);
      view.draw(p, dt, t / 1000);
    };
    raf = requestAnimationFrame(frame);
    if (night) sfx.lights();
    return () => {
      cancelAnimationFrame(raf);
      watch.disconnect();
      motor(null);
      view.dispose();
      pit.current = null;
      setBusy(false);
      setPaid(null);
      setHold(0);
    };
  }, [night, motion, round]);

  const pay = (by: 'coins' | 'tickets') => {
    const p = pit.current;
    if (!p || busy || paid || slot || won || odds || p.phase !== 'aim' || !p.things.length || (by === 'tickets' ? !byTickets : !can)) return;
    const what = price ? by : 'free';
    buzz([10, 90, 10, 90, 14]);
    if (motion === 'reduce') sfx.coinIn();
    else [0, 220, 440].forEach((ms) => window.setTimeout(sfx.coinIn, ms + 160));
    setSay(null);
    setTip(null);
    if (what === 'coins') setHold(price);
    shown('in', what, () => {
      time.current = AIM;
      setPaid(by);
    });
  };
  const drop = () => {
    const p = pit.current;
    if (!p || busy || !paid || won || !p.drop()) return;
    setBusy(true);
    setSay(null);
    setTip(null);
    buzz(14);
  };
  /** The one big button: first it pays, and then it lowers the claw. */
  const go = () => (paid ? drop() : pay('coins'));
  const act = useRef(go);
  act.current = go;
  // Arrow keys and space, on a computer.
  useEffect(() => {
    const held = new Set<string>();
    const steer = () => {
      if (pit.current) pit.current.stick = { x: Number(held.has('ArrowRight')) - Number(held.has('ArrowLeft')), z: Number(held.has('ArrowDown')) - Number(held.has('ArrowUp')) };
    };
    const down = (e: KeyboardEvent) => {
      if (e.key.startsWith('Arrow')) e.preventDefault(), held.add(e.key), steer();
      if (e.key === ' ') e.preventDefault(), act.current();
    };
    const up = (e: KeyboardEvent) => held.delete(e.key) && steer();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => (window.removeEventListener('keydown', down), window.removeEventListener('keyup', up));
  }, []);
  const steer = (x: number, z: number) => {
    if (pit.current?.phase === 'aim') pit.current.stick = { x, z };
  };
  /** A finger on the glass works like the stick, from wherever it was put down. */
  const from = useRef<{ x: number; y: number } | null>(null);
  const after = () => {
    setWon(null);
    if (night) navigate('/arcade', { replace: true });
  };
  return (
    <div className={`page mach ${night ? 'is-night' : ''}`} style={{ '--claw': night ? '#ffc21a' : COLOR } as React.CSSProperties}>
      <header className="mach__top">
        <button className="icon-btn" onClick={() => navigate(originOr('/arcade'))} aria-label="חזרה">
          <IconBack />
        </button>
        <h1>{night ? '🌙 ליל הזהב' : 'מכונת המנוף'}</h1>
        <WalletCoins hold={hold} />
      </header>
      <div className="mach__glass is-deep">
        <canvas
          ref={canvas}
          role="img"
          aria-label="המכונה. גוררים על הזכוכית או בג׳ויסטיק כדי להזיז את המנוף לצדדים ולעומק"
          onPointerDown={(e) => (e.currentTarget.setPointerCapture(e.pointerId), (from.current = { x: e.clientX, y: e.clientY }))}
          onPointerMove={(e) => {
            if (!from.current) return;
            const dx = (e.clientX - from.current.x) / 46, dy = (e.clientY - from.current.y) / 46, d = Math.max(1, Math.hypot(dx, dy));
            steer(dx / d, dy / d);
          }}
          onPointerUp={() => ((from.current = null), steer(0, 0))}
          onPointerCancel={() => ((from.current = null), steer(0, 0))}
        />
        {paid && !busy && (
          <span className={`mach__time ${aim !== null && aim <= 3 ? 'is-last' : ''}`} role="timer" aria-label={`נשארו ${aim ?? AIM} שניות`}>
            <b dir="ltr">{aim ?? AIM}</b>
          </span>
        )}
        {slot && (
          <div className={`slot is-${slot.way} is-of-${slot.what}`} aria-hidden="true">
            {[0, 1, 2, 3, 4].map((i) => (
              <span key={i} style={{ '--i': i } as React.CSSProperties}>
                {slot.what === 'tickets' ? '🎟️' : slot.what === 'free' ? '🎁' : <IconCoin size={34} />}
              </span>
            ))}
            <b>
              <i />
            </b>
          </div>
        )}
        <canvas ref={above} className="mach__above" width={150} height={105} role="img" aria-label="הערמה ממבט מלמעלה" />
        {failed && <p className="mach__none">המכשיר לא הצליח להציג את המכונה. כדאי לסגור ולפתוח את האפליקציה.</p>}
        {!left && !busy && !won && (
          <div className="mach__none" role="status">
            <b>רוקנת את המכונה!</b>
            <span>מתמלאת מחדש בעוד</span>
            <strong dir="ltr">{clock(refillAt(now) - now)}</strong>
          </div>
        )}
      </div>
      <p className={`mach__say ${tip && !busy ? 'is-tip' : paid && !busy ? `is-${mark}` : ''}`} role="status">
        {busy ? (
          (say ?? 'יורד…')
        ) : tip ? (
          tip
        ) : paid ? (
          MARK[mark]
        ) : (
          <>
            {night ? 'משהו אגדי בקופסה המוזהבת' : <>נשארו {left} · מילוי בעוד <bdi dir="ltr">{clock(refillAt(now) - now)}</bdi></>}{' '}
            ·{' '}
            <button className="mach__odds" onClick={() => setOdds(true)}>
              סיכויים
            </button>
          </>
        )}
      </p>
      <div className="mach__pad is-stick" dir="ltr">
        <Stick onMove={steer} />
        <button className={`mach__go ${isTight(misses) ? 'is-tight' : ''}`} onClick={go} disabled={busy || slot !== null || (!paid && !can) || !left}>
          <b>{paid || busy ? 'להוריד' : slot?.way === 'in' ? 'נכנס…' : price ? 'לשלם ולשחק' : 'להתחיל'}</b>
          <small dir="rtl">
            {isTight(misses) && left && !paid ? 'המנוף מהודק! ' : ''}
            {paid || busy ? 'שולם ✓' : night ? 'ליל הזהב' : price ? can ? <>{misses > 0 && 'חצי מחיר: '}<Coins n={price} /></> : <>חסרים <Coins n={price - wallet.coins} /></> : wallet.freePulls > 1 ? `${wallet.freePulls} משיכות חינם` : 'משיכה חינם'}
          </small>
        </button>
      </div>
      {price > 0 && (byTickets || !can) && (
        <button className="mach__play" style={{ visibility: paid || busy || slot || !left ? 'hidden' : undefined }} onClick={() => (byTickets ? pay('tickets') : navigate('/games/free'))}>
          {byTickets ? `או לשלם ${tix} 🎟️` : 'לשחק ולהרוויח מטבעות ←'}
        </button>
      )}
      <Sheet open={odds} onClose={() => setOdds(false)} label="הסיכויים">
        <div className="odds">
          <h2 className="store-sheet__title">הסיכויים, בלי סודות</h2>
          {!night && (
            <>
              <h3>קופסה: כמה נדיר מה שבפנים</h3>
              <div className="odds__row">
                {RARITIES.map((r) => (
                  <span key={r} className={`is-${r}`}>
                    <b>{BOX_ODDS[r]}%</b>
                    <small>{r === 'common' ? 'מטבעות' : RARITY_NAME[r]}</small>
                  </span>
                ))}
              </div>
              <p>
                כשיוצא נדיר: ב־{BOX_KIND.wear}% משהו לדמות, וב־{BOX_KIND.piece}% משהו לארקייד. במטבעות מקבלים <Coins n={BOX_COINS.common} size={12} />.
              </p>
              <p>מה שכבר אצלך לא יוצא שוב. אם באותה נדירות הכול כבר שלך, מקבלים מטבעות: {RARITIES.slice(1).map((r, i) => <span key={r}>{i > 0 && ', '}<Coins n={BOX_COINS[r]} size={12} /></span>)}.</p>
              <p>דברים רגילים לא יוצאים כאן. הם בחנות.</p>
              <h3>קפסולה: הצבע מגלה כמה נדיר</h3>
              <div className="odds__row">
                {(Object.keys(CAPSULES) as CapsuleRarity[]).map((r) => (
                  <span key={r} className={`is-${r}`}>
                    <b>{CAPSULES[r]}%</b>
                    <small>{r === 'common' ? 'מטבעות' : RARITY_NAME[r]}</small>
                  </span>
                ))}
              </div>
            </>
          )}
          {!night && <p>כל הקופסאות באותו צבע, והצבע לא אומר כלום על מה שבפנים. רק קפסולות צבועות לפי הנדירות.</p>}
          <h3>האחיזה: רק מיומנות</h3>
          <p>
            אין הגרלה. האחיזה נקבעת לפי כמה קרוב למרכז ירדת, כמה ישר מונח מה שתפסת, וכמה המנוף היה יציב. לקופסה מספיקה אחיזה של {Math.round(NEED.box * 100)}%, לקפסולה נדירה {Math.round(NEED.rare * 100)}%, לאפית {Math.round(NEED.epic * 100)}% ולאגדית {Math.round(NEED.legendary * 100)}%, כי הן כבדות.
          </p>
          <p>לפני שמשלמים אפשר להזיז את המנוף ולבחור במה לכוון, בלי שעון. אחרי התשלום יש {AIM} שניות, וכשהזמן נגמר המנוף יורד מעצמו.</p>
          <p>ירדת על אוויר? התשלום חוזר. יצאת לפני שהמנוף נסגר? לא שילמת. משהו החליק מהצבתות? המשיכה הבאה בחצי מחיר, <Coins n={PULL_PRICE / 2} /> במקום <Coins n={PULL_PRICE} />. אפשר לשלם גם בכרטיסים: {PULL_TICKETS} 🎟️.</p>
          <p>אחרי {TIGHT_AFTER} החלקות ברצף המנוף מתהדק, וכל קופסה שנוגעים בה נתפסת. קפסולה צבעונית צריך לתפוס טוב גם אז.</p>
          {!night && (
            <p>
              בכל {STOCK_HOURS} שעות עגולות המכונה מתמלאת, לפי השעון שמתחתיה: {STOCK_BOXES} קופסאות ו{STOCK_CAPSULES === 1 ? 'קפסולה אחת' : `־${STOCK_CAPSULES} קפסולות`}.
            </p>
          )}
        </div>
      </Sheet>
      {won && <Reveal c={won} onClose={after} />}
    </div>
  );
}
