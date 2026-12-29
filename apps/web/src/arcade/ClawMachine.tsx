import { hallOf, hasKrazyk, holdChance, inSet, isSeason, krazykAt, LEGEND, ODDS, PILE_SIZE, pullPrice, RARITY_LABEL, rarityOf, seriesById, SET, SURE, untilSure, untilWonderful, type Boxed } from '@krazy/economy';
import { IconBack, krazyBox, krazyk } from '@krazy/ui';
import { useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { buzz } from '../app/haptics';
import { motor, sfx } from '../app/sound';
import { useWallet, type Catch } from '../app/wallet';
import { Coins } from '../components/Coin';
import { Sheet } from '../components/Sheet';
import { WalletCoins } from '../components/WalletCoins';
import { KrazykPic } from './KrazykPic';
import { Reveal } from './Reveal';
import { CHUTE, FLOOR, H, LEFT, R, RAIL, RIGHT, Scene, W, WALL } from './scene';

const GLOW = { common: '#b9c4e8', rare: '#5ce1e6', epic: '#b06bff', wonderful: '#ff5ca8', legendary: '#ffd23f' } as const;
const INK = '#150d3a';

interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  c: string;
}

/** One machine: steer, let the claw down, and hope. */
export function ClawMachine() {
  const { id = '' } = useParams();
  const wallet = useWallet();
  const claw = seriesById(id);
  if (!wallet.ready) return null;
  if (!claw || !wallet.machines.includes(id)) return <Navigate to="/arcade" replace />;
  return <Machine key={id} id={id} />;
}

function Machine({ id }: { id: string }) {
  const navigate = useNavigate();
  const wallet = useWallet();
  const claw = seriesById(id)!;
  // For the whole visit: the night ends the moment the box is caught, and its lights stay on until it opens.
  const [night] = useState(() => wallet.shelf.night?.machine === id);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<Scene | null>(null);
  const [busy, setBusy] = useState(false);
  const [say, setSay] = useState<string | null>(null);
  const [won, setWon] = useState<Catch | null>(null);
  const [odds, setOdds] = useState(false);
  /** A box right below the claw, for the line under the glass. */
  const [under, setUnder] = useState(false);
  const caught = useRef<Catch | null>(null);
  const bits = useRef<Bit[]>([]);
  const shake = useRef(0);
  /** The legendary is already home: its place at the back is empty. */
  const mine = useRef(false);
  mine.current = hasKrazyk(wallet.shelf, id, LEGEND);
  const pull = useRef(wallet.pull);
  pull.current = wallet.pull;
  const misses = night ? (wallet.shelf.night?.misses ?? 0) : (wallet.shelf.misses.get(id) ?? 0);
  const price = night || wallet.freePulls ? 0 : pullPrice(id);
  const first = wallet.shelf.pulls === 0;
  const can = wallet.coins >= price;

  useEffect(() => {
    const el = canvas.current!, ctx = el.getContext('2d')!;
    const ratio = Math.min(3, window.devicePixelRatio || 1);
    el.width = W * ratio;
    el.height = H * ratio;
    const burst = (x: number, y: number, c: string, n: number, up = 160) => {
      for (let i = 0; i < n; i++) bits.current.push({ x, y, vx: (Math.random() - 0.5) * 260, vy: -Math.random() * up - 40, life: 0.6 + Math.random() * 0.6, c });
    };
    const pile = night ? [LEGEND] : Array.from({ length: PILE_SIZE }, () => 0);
    const s = new Scene(
      pile,
      (e, body) => {
        if (e === 'bump') (sfx.bump(), buzz(18), (shake.current = 5), burst(s.tip().x, s.tip().y + 18, '#ffffff', 8, 90));
        if (e === 'closed') (sfx.clamp(), buzz(10));
        if (e === 'near') (sfx.near(), buzz([8, 40, 8, 40, 8]), setSay('מחזיק… מחזיק…'));
        if (e === 'slip' && body) (sfx.slip(), buzz([40, 30, 60]), (shake.current = 4), setSay('איי! ממש ברגע האחרון'), burst(body.x, body.y, '#ff8fb1', 10));
        if (e === 'out' && caught.current) {
          const c = caught.current;
          caught.current = null;
          sfx.fall();
          setSay('יש!!!');
          burst(42, H - 30, '#ffffff', 34, 320);
          buzz([20, 30, 20]);
          window.setTimeout(() => setWon(c), 320);
        }
        if (e === 'ready') setBusy(false);
      },
      (g) => {
        // The claw is closing. What comes of it is settled and written down now.
        if (!g.body) {
          void pull.current(id, 0).then(() => (s.decide('air'), setSay('רק אוויר. לכוון מעל קופסה')));
          return;
        }
        void pull.current(id, g.aim).then((c) => {
          if (c?.result === 'hold') (caught.current = c), setSay('תפס! עולה… לא לנשום');
          else if (c?.result === 'slip') setSay('תפס! עולה… לא לנשום');
          else if (c?.result === 'air') setSay('קרוב! קצת יותר למרכז הקופסה');
          s.decide(c?.result ?? 'air');
        });
      },
    );
    scene.current = s;
    if (import.meta.env.DEV || new URLSearchParams(window.location.search).has('qa')) (window as unknown as { __claw: Scene }).__claw = s;

    let raf = 0, last = performance.now(), told = false;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      s.step(dt);
      motor(s.phase === 'lift' ? 96 + s.strain * 50 : s.phase === 'drop' ? 62 : s.phase === 'carry' || (s.phase === 'aim' && (s.dir || (s.want !== null && Math.abs(s.want - s.x) > 6))) ? 78 : null);
      const below = s.phase === 'aim' ? s.under().aim > 0.05 : told;
      if (below !== told) (told = below), setUnder(below);
      for (const b of bits.current) (b.x += b.vx * dt), (b.y += b.vy * dt), (b.vy += 620 * dt), (b.life -= dt);
      bits.current = bits.current.filter((b) => b.life > 0);
      shake.current *= 1 - Math.min(1, dt * 9);
      draw(ctx, s, id, claw.color, night, now / 1000, ratio, shake.current, bits.current, mine.current);
    };
    raf = requestAnimationFrame(frame);
    if (night) sfx.lights();
    return () => {
      cancelAnimationFrame(raf);
      motor(null);
      scene.current = null;
    };
  }, [id, night, claw.color]);

  const drop = () => {
    const s = scene.current;
    if (!s || busy || !can || won) return;
    if (!s.drop()) return;
    setBusy(true);
    setSay(null);
    if (price) sfx.coinIn();
    buzz(14);
  };
  // Arrow keys and space, on a computer.
  const act = useRef(drop);
  act.current = drop;
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const s = scene.current;
      if (!s) return;
      if (e.key === 'ArrowLeft') s.dir = -1;
      if (e.key === 'ArrowRight') s.dir = 1;
      if (e.key === ' ' || e.key === 'ArrowDown') (e.preventDefault(), act.current());
    };
    const up = (e: KeyboardEvent) => {
      if (scene.current && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) scene.current.dir = 0;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => (window.removeEventListener('keydown', down), window.removeEventListener('keyup', up));
  }, []);

  const hold = (dir: -1 | 1) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      if (scene.current) (scene.current.want = null), (scene.current.dir = dir);
      buzz(6);
    },
    onPointerUp: () => scene.current && (scene.current.dir = 0),
    onPointerCancel: () => scene.current && (scene.current.dir = 0),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });
  /** A finger on the glass leads the claw. */
  const lead = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!scene.current || scene.current.phase !== 'aim' || !e.buttons) return;
    const box = e.currentTarget.getBoundingClientRect();
    scene.current.want = ((e.clientX - box.left) / box.width) * W;
  };
  const after = () => {
    const c = won!;
    setWon(null);
    const s = scene.current;
    if (night) return navigate(`/arcade/shelf?series=${id}`, { replace: true });
    if (!s) return;
    // Another box falls in.
    s.add(0);
    if (c.full) navigate(`/arcade/shelf?series=${id}`);
  };
  const grip = night ? 'gold' : 'box';
  const left = untilSure(grip, misses);
  const wonder = untilWonderful(wallet.shelf.dry.get(id) ?? 0);

  return (
    <div className={`page mach ${night ? 'is-night' : ''}`} style={{ '--claw': claw.color } as React.CSSProperties}>
      <header className="mach__top">
        <button className="icon-btn" onClick={() => navigate('/arcade')} aria-label="חזרה לאולם">
          <IconBack />
        </button>
        <h1>{night ? 'ליל האגדי' : `${claw.label} · ${claw.name}`}</h1>
        <WalletCoins />
      </header>
      <div className="mach__set" aria-label={`הסט: ${inSet(wallet.shelf, id)} מתוך ${SET.length}`}>
        {[...SET.keys(), 6, LEGEND].map((i) => {
          const mine = hasKrazyk(wallet.shelf, id, i);
          return (
            <span key={i} className={`is-${rarityOf(i)} ${mine ? 'is-mine' : ''}`} title={krazykAt(id, i).name}>
              <KrazykPic machine={id} i={i} how={mine ? '' : 'shadow'} size={34} />
            </span>
          );
        })}
      </div>
      <div className="mach__glass">
        <canvas ref={canvas} onPointerDown={(e) => (e.currentTarget.setPointerCapture(e.pointerId), lead(e))} onPointerMove={lead} role="img" aria-label="המכונה. גוררים או לוחצים על החיצים כדי לכוון את המנוף" />
      </div>
      <p className={`mach__say ${under && !busy ? 'is-on' : ''}`} role="status">
        {busy ? (say ?? '\u00a0') : under ? (
          <>
            <b>מעל קופסה</b> · {first ? 'משיכה ראשונה: בטוח תופס!' : left === 1 ? 'עכשיו בטוח תופס!' : `בטוח תוך ${left}`}
          </>
        ) : (
          (say ?? 'לכוון מעל קופסה ולהוריד')
        )}
      </p>
      <div className="mach__heat" role="meter" aria-label="חום המנוף" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((100 * misses) / SURE[grip])}>
        <span>🌶️</span>
        <i>
          <i style={{ transform: `scaleX(${Math.min(1, misses / (SURE[grip] - 1))})` }} />
        </i>
        {!night && (
          <small>
            מופלא {wonder === 1 ? 'בקופסה הבאה!' : <>תוך <b>{wonder}</b> קופסאות</>}
          </small>
        )}
        <button onClick={() => setOdds(true)}>סיכויים</button>
      </div>
      <div className="mach__pad" dir="ltr">
        <button className="mach__dir" {...hold(-1)} aria-label="שמאלה">
          ◀
        </button>
        <button className="mach__go" onClick={drop} disabled={busy || !can}>
          <b>להוריד</b>
          <small>{night ? 'ליל האגדי' : price ? can ? <Coins n={price} /> : <>חסרים <Coins n={price - wallet.coins} /></> : 'משיכה חינם'}</small>
        </button>
        <button className="mach__dir" {...hold(1)} aria-label="ימינה">
          ▶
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
              <h3>מה בקופסה</h3>
              <div className="odds__row">
                {(Object.keys(ODDS) as Boxed[]).map((r) => (
                  <span key={r} className={`is-${r}`}>
                    <b>{ODDS[r]}%</b>
                    <small>{RARITY_LABEL[r]}</small>
                  </span>
                ))}
              </div>
              <p>
                מופלא מובטח תוך {wonder === 1 ? 'קופסה אחת' : `${wonder} קופסאות`}. שלוש הקופסאות הראשונות בסדרה אף פעם לא כפולות.
              </p>
            </>
          )}
          <h3>האחיזה של המנוף</h3>
          <div className="odds__row">
            <span>
              <b>{Math.round(holdChance(grip, 1, misses) * 100)}%</b>
              <small>עכשיו, בול במרכז</small>
            </span>
            <span>
              <b>{Math.round(holdChance(grip, 0.36, misses) * 100)}%</b>
              <small>עכשיו, בקצה</small>
            </span>
            <span>
              <b>{left}</b>
              <small>עד תפיסה בטוחה</small>
            </span>
          </div>
          <p>כל החמצה מחזקת את המנוף, ותפיסה מאפסת אותו. {isSeason(id) ? 'המכונה העונתית' : hallOf(id).name} זוכרת הכול גם אם יוצאים.</p>
          {!night && <p>האגדי עומד מאחור, על המדף המואר. הוא יוצא רק בליל האגדי.</p>}
        </div>
      </Sheet>
      {won && <Reveal c={won} onClose={after} action={night ? undefined : { label: 'עוד משיכה', go: after }} />}
    </div>
  );
}

/* ---------- drawing ---------- */

function draw(ctx: CanvasRenderingContext2D, s: Scene, id: string, color: string, night: boolean, t: number, ratio: number, shake: number, bits: readonly Bit[], home: boolean): void {
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.imageSmoothingEnabled = false;
  const box = (x: number, y: number, w: number, h: number, c: string) => ((ctx.fillStyle = c), ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)));
  // The back wall: a lit grid, and lamps that run round it.
  const back = ctx.createLinearGradient(0, 0, 0, H);
  back.addColorStop(0, night ? '#0a0620' : '#2c1c78');
  back.addColorStop(1, night ? '#1c0f3d' : '#140b40');
  ctx.fillStyle = back;
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = night ? 0.1 : 0.2;
  for (let x = 20; x < W; x += 30) box(x, 30, 1, H, color);
  for (let y = 60; y < H; y += 30) box(0, y, W, 1, color);
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  if (!night) {
    // The legendary, on its own ledge behind a pane: in sight of everyone, out of the claw's reach.
    const x = 236, y = 118;
    box(x - 4, y - 4, 76, 78, INK);
    const g = ctx.createRadialGradient(x + 34, y + 34, 4, x + 34, y + 34, 48);
    g.addColorStop(0, `rgba(255,210,63,${0.62 + Math.sin(t * 2) * 0.14})`);
    g.addColorStop(1, '#2a1670');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, 68, 70);
    if (!home) ctx.drawImage(krazyk(krazykAt(id, LEGEND), '', t % 5 < 0.15 ? 'blink' : ''), x + 6, y + 8 + Math.round(Math.sin(t * 2) * 1.5), 56, 56);
    for (let i = 1; i < 4; i++) box(x + i * 17, y, 2, 70, '#ffffff30');
    box(x - 4, y + 70, 76, 5, '#ffd23f');
    for (let i = 0; i < 5; i++) box(x + i * 16, y - 4, 5, 3, (Math.floor(t * 3) + i) % 3 ? '#7a4a00' : '#fff3a6');
  }
  if (night) {
    // One light on the one doll.
    const it = s.bodies.find((b) => b.doll === LEGEND);
    if (it) {
      const g = ctx.createRadialGradient(it.x, it.y, 6, it.x, it.y, 120);
      g.addColorStop(0, `rgba(255,210,63,${0.5 + Math.sin(t * 3) * 0.12})`);
      g.addColorStop(1, 'rgba(255,210,63,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(255,240,170,.09)';
      ctx.beginPath();
      ctx.moveTo(it.x - 12, RAIL);
      ctx.lineTo(it.x + 12, RAIL);
      ctx.lineTo(it.x + 60, FLOOR);
      ctx.lineTo(it.x - 60, FLOOR);
      ctx.fill();
    }
  }
  // Floor, chute and its wall.
  box(CHUTE, FLOOR, W - CHUTE, H - FLOOR, '#3a2390');
  for (let x = CHUTE; x < W; x += 16) box(x, FLOOR, 8, 5, color);
  box(0, WALL, CHUTE, H - WALL, '#070418');
  ctx.globalAlpha = 0.5 + Math.sin(t * 5) * 0.3;
  for (let i = 0; i < 3; i++) (ctx.fillStyle = color), ctx.beginPath(), ctx.moveTo(30, WALL + 22 + i * 24), ctx.lineTo(54, WALL + 22 + i * 24), ctx.lineTo(42, WALL + 34 + i * 24), ctx.fill();
  ctx.globalAlpha = 1;
  box(CHUTE - 4, WALL, 6, H - WALL, '#cfe0ff');
  box(CHUTE - 4, WALL, 2, H - WALL, '#ffffff');

  const doll = (b: { x: number; y: number; a: number; doll: number; vy: number; held: boolean }) => {
    const r = rarityOf(b.doll);
    ctx.save();
    ctx.translate(b.x, b.y);
    if (r === 'wonderful' || r === 'legendary') {
      const g = ctx.createRadialGradient(0, 0, 8, 0, 0, 40);
      g.addColorStop(0, `${GLOW[r]}${Math.round(110 + Math.sin(t * 4 + b.x) * 50).toString(16).padStart(2, '0')}`);
      g.addColorStop(1, `${GLOW[r]}00`);
      ctx.fillStyle = g;
      ctx.fillRect(-40, -40, 80, 80);
    }
    ctx.rotate(b.a);
    ctx.drawImage(krazyBox(b.doll === LEGEND ? '#ffc928' : color), -29, -31, 58, 58);
    ctx.restore();
  };
  for (const b of s.bodies) if (!b.held) doll(b);

  // The rail, the trolley, the cable and the claw.
  box(0, RAIL - 16, W, 6, '#8fa0d8');
  box(0, RAIL - 16, W, 2, '#dfe6ff');
  box(s.x - 17, RAIL - 20, 34, 15, INK);
  box(s.x - 15, RAIL - 18, 30, 11, night ? '#ffd23f' : '#d1268b');
  box(s.x - 15, RAIL - 18, 30, 3, '#ffffff66');
  const tip = s.tip();
  // Where it will come down.
  if (s.phase === 'aim') {
    ctx.globalAlpha = 0.35;
    for (let y = tip.y + 34; y < FLOOR; y += 12) box(tip.x - 1, y, 2, 6, '#ffffff');
    ctx.globalAlpha = 1;
  }
  ctx.strokeStyle = '#c8d3f5';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(s.x, RAIL - 6);
  ctx.lineTo(tip.x, tip.y - 8);
  ctx.stroke();
  if (s.held?.held) doll(s.held);
  ctx.save();
  ctx.translate(tip.x, tip.y);
  ctx.rotate(-s.swing);
  const metal = night ? '#ffd23f' : '#e4eaff', dark = night ? '#b87900' : '#7d8cc4';
  box(-9, -12, 18, 12, INK);
  box(-7, -10, 14, 8, metal);
  box(-7, -4, 14, 2, dark);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.translate(6, -2);
    ctx.rotate(-(0.2 + s.open * 0.55));
    box(-1, 0, 6, 20, INK), box(0, 0, 4, 19, metal), box(3, 0, 1, 19, dark);
    ctx.translate(2, 18);
    ctx.rotate(0.95);
    box(-3, 0, 6, 16, INK), box(-2, 0, 4, 15, metal);
    ctx.restore();
  }
  box(-2, -2, 4, 15, dark);
  ctx.restore();

  for (const b of bits) (ctx.globalAlpha = Math.min(1, b.life * 2)), box(b.x, b.y, 4, 4, b.c);
  ctx.globalAlpha = 1;
  ctx.restore();
  // The glass: two streaks of light, and the lamps of the frame.
  ctx.fillStyle = '#ffffff0f';
  ctx.beginPath(), ctx.moveTo(210, 0), ctx.lineTo(262, 0), ctx.lineTo(120, H), ctx.lineTo(68, H), ctx.fill();
  ctx.beginPath(), ctx.moveTo(280, 0), ctx.lineTo(292, 0), ctx.lineTo(150, H), ctx.lineTo(138, H), ctx.fill();
  const lamps = 16;
  for (let i = 0; i < lamps; i++) {
    const lit = (Math.floor(t * (s.strain ? 14 : 5)) + i) % 4 === 0;
    box(6 + (i * (W - 18)) / (lamps - 1), 4, 6, 6, lit ? '#fff3a6' : night ? '#4a3300' : '#5b2b8f');
  }
}
export const machineEdge = { LEFT, RIGHT, R };
