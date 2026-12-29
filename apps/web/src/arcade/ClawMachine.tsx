import { CAPSULES, HALLS, heatLevel, isSeason, isTight, NEED, needFor, ODDS, pullPrice, RARITY_LABEL, refillAt, seasonAt, SERIES, seriesById, STOCK_BOXES, STOCK_CAPSULES, STOCK_HOURS, stockOf, stockRound, TIGHT_AFTER, untilWonderful, WONDERFUL_IN, type Boxed, type CapsuleRarity, type Target } from '@krazy/economy';
import { IconBack } from '@krazy/ui';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { buzz } from '../app/haptics';
import { useSettings } from '../app/settings';
import { motor, sfx } from '../app/sound';
import { useWallet, type Catch } from '../app/wallet';
import { Coins } from '../components/Coin';
import { Sheet } from '../components/Sheet';
import { useRail } from '../components/useRail';
import { WalletCoins } from '../components/WalletCoins';
import { nextMissing } from './next';
import { Pit, type Load } from './pit';
import { PitView } from './pitView';
import { Reveal } from './Reveal';
import { Stick } from './Stick';

/** The one machine. The series are what it is filled with, and the player picks which. */
export function ClawMachine() {
  const { id = '' } = useParams();
  const wallet = useWallet();
  const [picked, setPicked] = useState<string | null>(null);
  if (!wallet.ready) return null;
  const night = wallet.shelf.night?.machine;
  const at = picked ?? (wallet.machines.includes(id) ? id : (night ?? nextMissing(wallet.shelf, wallet.machines)?.series ?? wallet.machines[0]!));
  return <Machine key={at} id={at} onPick={setPicked} />;
}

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

function Machine({ id, onPick }: { id: string; onPick(id: string): void }) {
  const navigate = useNavigate();
  const wallet = useWallet();
  const { motion } = useSettings();
  const series = seriesById(id)!;
  // For the whole visit: the night ends the moment the box is caught, and its lights stay on until it opens.
  const [night] = useState(() => wallet.shelf.night?.machine === id);
  const canvas = useRef<HTMLCanvasElement>(null);
  const pit = useRef<Pit | null>(null);
  const [busy, setBusy] = useState(false);
  const [say, setSay] = useState<string | null>(null);
  const [won, setWon] = useState<Catch | null>(null);
  const [odds, setOdds] = useState(false);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);
  // A refill waits for the claw to finish what it is doing.
  const [round, setRound] = useState(() => stockRound(Date.now()));
  useEffect(() => {
    if (!busy && !won && stockRound(now) !== round) setRound(stockRound(now));
  }, [now, busy, won, round]);
  const stock = useMemo(() => stockOf(wallet.purchases, id, round * STOCK_HOURS * 3_600_000 + 1), [wallet.purchases, id, round]);
  const left = night ? 1 : stock.boxes + stock.capsules.length;
  const caught = useRef<Catch | null>(null);
  const live = useRef(wallet);
  live.current = wallet;
  const misses = night ? (wallet.shelf.night?.misses ?? 0) : (wallet.shelf.misses.get(id) ?? 0);
  const price = night || wallet.freePulls ? 0 : pullPrice(id);
  const can = wallet.coins >= price;
  const dry = wallet.shelf.dry.get(id) ?? 0;
  const [failed, setFailed] = useState(false);

  // What is in the machine as it is walked up to, and again whenever it is refilled.
  useEffect(() => {
    const el = canvas.current!, box = el.parentElement!;
    const s0 = stockOf(live.current.purchases, id, Date.now());
    const load: Load[] = night ? [{ kind: 'gold' }] : [...Array.from({ length: s0.boxes }, () => ({ kind: 'box' }) as const), ...s0.capsules.map((c) => ({ kind: 'capsule', rarity: c.rarity, slot: c.slot }) as const)].sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'capsule' ? 1 : -1));
    // Capsules lie among the boxes, one always near the top.
    if (!night) for (let i = 0; i < s0.capsules.length - 1; i++) load.splice(2 + i * 3, 0, load.pop()!);
    const still = motion === 'reduce' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let view: PitView;
    try {
      view = new PitView(el, night ? '#ffc21a' : series.color, night, still);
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
        if (e === 'slip' && t) sfx.slip(), buzz([40, 30, 60]), view.knock(0.3), view.burst(t.body.position, '#ff8fb1', 12), setSay('איי! ברח מהצבתות');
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
      ({ thing, grip }) => {
        // The claw is closing. What comes of it is settled and written down now.
        const w = live.current, tries = night ? (w.shelf.night?.misses ?? 0) : (w.shelf.misses.get(id) ?? 0);
        const target: Target = !thing || thing.kind !== 'capsule' ? (night ? 'gold' : 'box') : (thing.rarity as CapsuleRarity);
        setSay(thing ? (isTight(tries) ? 'המנוף מהודק: זה שלך!' : GRIP.find(([k]) => grip >= k)![1]) : 'רק אוויר. לכוון מעל קופסה');
        void w.pull(id, target, thing ? grip : 0, thing?.slot).then((c) => {
          if (c?.result === 'hold') caught.current = c;
          p.decide(c?.result ?? 'air', w.shelf.pulls ? needFor(target, tries) : 0.01);
        });
      },
    );
    pit.current = p;
    if (new URLSearchParams(window.location.search).has('qa')) (window as unknown as { __claw: Pit }).__claw = p;
    const fit = () => view.size(box.clientWidth, box.clientHeight);
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(box);
    let raf = 0, last = performance.now();
    const frame = (t: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      p.step(dt);
      const moving = Math.hypot(p.stick.x, p.stick.z) > 0.1;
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
    };
  }, [id, night, series.color, motion, round]);

  const drop = () => {
    const p = pit.current;
    if (!p || busy || !can || won || !p.things.length || !p.drop()) return;
    setBusy(true);
    setSay(null);
    if (price) sfx.coinIn();
    buzz(14);
  };
  const act = useRef(drop);
  act.current = drop;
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
    const c = won!;
    setWon(null);
    if (night || c.full) navigate(`/arcade/shelf?series=${id}`, { replace: night });
  };
  const level = heatLevel(wallet.heat.total).level;
  const rail = useRail<HTMLElement>(id);
  const wonder = untilWonderful(dry);
  const season = seasonAt(now).id;
  const list = SERIES.filter((s) => !isSeason(s.id) || s.id === season).sort((a, b) => Number(isSeason(b.id)) - Number(isSeason(a.id)));
  return (
    <div className={`page mach ${night ? 'is-night' : ''}`} style={{ '--claw': night ? '#ffc21a' : series.color } as React.CSSProperties}>
      <header className="mach__top">
        <button className="icon-btn" onClick={() => navigate('/arcade')} aria-label="חזרה לאולם">
          <IconBack />
        </button>
        <h1>{night ? '🌙 ליל האגדי' : 'מכונת המנוף'}</h1>
        <WalletCoins />
      </header>
      {!night && (
        <nav {...rail} className="mach__series" role="tablist" aria-label="איזו סדרה בתוך המכונה">
          {list.map((s) => {
            const open = wallet.machines.includes(s.id), at = HALLS.find((h) => h.machines.includes(s.id))?.level ?? 1;
            return (
              <button key={s.id} role="tab" aria-selected={s.id === id} className={s.id === id ? 'is-on' : ''} style={{ '--c': s.color } as React.CSSProperties} disabled={!open || busy} onClick={() => onPick(s.id)}>
                <b>{s.label}</b>
                <small>{open ? s.name : `🔒 רמה ${at} 🌶️ (עכשיו ${level})`}</small>
              </button>
            );
          })}
        </nav>
      )}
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
        {failed && <p className="mach__none">המכשיר לא הצליח להציג את המכונה. כדאי לסגור ולפתוח את האפליקציה.</p>}
        {!left && !busy && !won && (
          <div className="mach__none" role="status">
            <b>רוקנת את המכונה!</b>
            <span>מתמלאת מחדש בעוד</span>
            <strong dir="ltr">{clock(refillAt(now) - now)}</strong>
            {list.some((s) => s.id !== id && wallet.machines.includes(s.id)) && <span>סדרות אחרות מחכות למעלה</span>}
          </div>
        )}
      </div>
      <p className="mach__say" role="status">
        {busy ? (
          (say ?? 'יורד…')
        ) : (
          <>
            {night ? 'האגדי בקופסה המוזהבת' : `נשארו ${stock.boxes} קופסאות ו־${stock.capsules.length} קפסולות`}
            {!night && (
              <>
                {' '}
                · <bdi dir="ltr">{clock(refillAt(now) - now)}</bdi>
              </>
            )}
          </>
        )}
      </p>
      <div className="mach__meter">
        {night ? (
          <span>אחרי {TIGHT_AFTER} החמצות המנוף מהודק ובטוח תופס</span>
        ) : (
          <>
            <span className="mach__pips" role="meter" aria-label="קופסאות עד מופלא מובטח" aria-valuemin={0} aria-valuemax={WONDERFUL_IN} aria-valuenow={dry}>
              {Array.from({ length: WONDERFUL_IN }, (_, i) => (
                <i key={i} className={i < dry ? 'is-on' : ''} />
              ))}
            </span>
            <span>{wonder === 1 ? 'הקופסה הבאה: מופלא!' : `מופלא תוך ${wonder} קופסאות`}</span>
          </>
        )}
        <button onClick={() => setOdds(true)}>סיכויים</button>
      </div>
      <div className="mach__pad is-stick" dir="ltr">
        <Stick onMove={steer} />
        <button className={`mach__go ${isTight(misses) ? 'is-tight' : ''}`} onClick={drop} disabled={busy || !can || !left}>
          <b>להוריד</b>
          <small dir="rtl">
            {isTight(misses) && left ? 'המנוף מהודק! ' : ''}
            {night ? 'ליל האגדי' : price ? can ? <Coins n={price} /> : <>חסרים <Coins n={price - wallet.coins} /></> : wallet.freePulls > 1 ? `${wallet.freePulls} משיכות חינם` : 'משיכה חינם'}
          </small>
        </button>
      </div>
      {!can && !busy && (
        <button className="mach__play" onClick={() => navigate('/games')}>
          לשחק ולהרוויח מטבעות ←
        </button>
      )}
      <Sheet open={odds} onClose={() => setOdds(false)} label="הסיכויים">
        <div className="odds">
          <h2 className="store-sheet__title">הסיכויים, בלי סודות</h2>
          {!night && (
            <>
              <h3>קופסה: מי בפנים</h3>
              <div className="odds__row">
                {(Object.keys(ODDS) as Boxed[]).map((r) => (
                  <span key={r} className={`is-${r}`}>
                    <b>{ODDS[r]}%</b>
                    <small>{RARITY_LABEL[r]}</small>
                  </span>
                ))}
              </div>
              <p>מופלא מובטח תוך {WONDERFUL_IN} קופסאות שנפתחו באותה סדרה. החלקה לא נספרת, והמונה נשמר גם כשהמכונה מתמלאת. שלוש הראשונות בסדרה אף פעם לא כפולות.</p>
              <h3>קפסולה: משהו לדמות, לפי הצבע</h3>
              <div className="odds__row">
                {(Object.keys(CAPSULES) as CapsuleRarity[]).map((r) => (
                  <span key={r} className={`is-${r}`}>
                    <b>{CAPSULES[r]}%</b>
                    <small>{RARITY_LABEL[r]}</small>
                  </span>
                ))}
              </div>
            </>
          )}
          <h3>האחיזה: רק מיומנות</h3>
          <p>
            אין הגרלה. האחיזה נקבעת לפי כמה קרוב למרכז ירדת, כמה ישר מונח מה שתפסת, וכמה המנוף היה יציב. לקופסה מספיקה אחיזה של {Math.round(NEED.box * 100)}%, ולקפסולה אגדית {Math.round(NEED.legendary * 100)}%, כי היא כבדה.
          </p>
          <p>אחרי {TIGHT_AFTER} החמצות ברצף המנוף מתהדק, ומה שנוגעים בו נתפס.</p>
          {!night && (
            <p>
              בכל {STOCK_HOURS} שעות המכונה מתמלאת: {STOCK_BOXES} קופסאות ו־{STOCK_CAPSULES} קפסולות.
            </p>
          )}
        </div>
      </Sheet>
      {won && <Reveal c={won} onClose={after} action={night || won.full ? undefined : { label: 'עוד משיכה', go: after }} />}
    </div>
  );
}
