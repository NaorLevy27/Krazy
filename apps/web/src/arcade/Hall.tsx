import { FUN, heatLevel, krazykAt, PULL_PRICE, readKrazyk, SPARKS_FOR_NIGHT, WAVES, cleanAvatar } from '@krazy/economy';
import { HALL_COLORS, HALL_TILE as T, hallFloor, krazyBox, krazyBoxUrl, krazyk, lowWall, machine, MACHINE, rug, walker, WALKER, type HallLight, type MachineId } from '@krazy/ui';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { buzz } from '../app/haptics';
import { useMyRoom } from '../app/room';
import { sfx } from '../app/sound';
import { ARCADE_TOUR } from '../app/tours';
import { useTour } from '../app/useTour';
import { ALL_KRAZYKS, useWallet } from '../app/wallet';
import { Coins } from '../components/Coin';
import { Sheet } from '../components/Sheet';
import { Tour } from '../components/Tour';
import { useOnline, type Friend } from '../online/account';
import { Face } from '../online/faces';
import { lookOf } from '../world/AvatarArt';
import { BOX_COLOR } from './colors';
import { BACK, COLS, GATES, inWing, LOW_WALLS, OUT, path, PEDESTALS, PLANTS, ROWS, solidMap, spotById, SPOTS, type SpotId } from './hallMap';
import { RoomView, takeStood, useWorld, type HallPart, type World } from './Room';
import { advance, calm, feetAt, foot, nearest, S, shadow, standing, type Walker } from './walk';
import '../styles/world.css';

const ROUTE: Partial<Record<SpotId, string>> = { claw: '/arcade/claw', wheel: '/arcade/wheel', shoot: '/arcade/shoot', pins: '/arcade/pins', prizes: '/arcade/prizes', shelf: '/shelf/all', packs: '/shop' };
const HELLO = ['יאללה, למנוף!', 'היום זה היום של הקופסה הטובה', 'ראית את הקפסולה הזהובה?', 'עוד משיכה אחת ודי. אולי שתיים', 'מי שמייצב את המנוף, מנצח'];
const DOCK: readonly { id: SpotId; icon: string; name: string }[] = [
  { id: 'claw', icon: '🕹️', name: 'מנוף' },
  { id: 'wheel', icon: '🎡', name: 'גלגל' },
  { id: 'shoot', icon: '🎯', name: 'קליעה' },
  { id: 'pins', icon: '📍', name: 'פצ׳ינקו' },
  { id: 'prizes', icon: '🎟️', name: 'דלפק' },
  { id: 'packs', icon: '🎁', name: 'חנות' },
];

/** The arcade, one place: the hall with its machines, and through the way below it one's own part, to build. */
export function Hall() {
  const { ready } = useWallet(), room = useMyRoom(), { pathname } = useLocation();
  const [stood] = useState(takeStood);
  const world = useWorld(stood ?? (pathname === '/arcade/mine' ? [OUT[1], ROWS + BACK + 1] : [12, 10]));
  const hall = useHall(world, stood !== null);
  return ready ? <RoomView room={room} mine world={world} hall={hall} /> : null;
}

/** Everything of the hall: what stands in it, who walks about, and what each place opens. */
function useHall(at: World, back: boolean): HallPart {
  const navigate = useNavigate();
  const wallet = useWallet();
  const { shelf, freePulls, tickets } = wallet;
  const { social } = useOnline();
  const level = heatLevel(wallet.heat.total).level;
  const light: HallLight = level >= WAVES[2]!.level ? 'gold' : level >= WAVES[1]!.level ? 'neon' : 'small';
  const wings = useMemo(() => ({ neon: level >= WAVES[1]!.level, gold: level >= WAVES[2]!.level }), [level]);
  const solid = useMemo(() => solidMap(wings), [wings]);
  const [night, setNight] = useState(false);
  const [met, setMet] = useState<Friend | null>(null);
  const tour = useTour('arcade', true);
  const ready = shelf.sparks >= SPARKS_FOR_NIGHT, nightly = Boolean(shelf.night);
  const mine = useMemo(() => [...shelf.count.keys()].reverse(), [shelf]);
  const here = useMemo(() => (social?.friends ?? []).filter((f) => f.online).slice(0, 5), [social]);
  const guests = useRef(new Map<string, Walker & { rest: number }>());
  const tags = useRef(new Map<string, HTMLButtonElement>());
  const near = useRef<SpotId | undefined>(undefined);

  /* ---------- the still part: floor, walls, rugs, the shelf ---------- */
  const floor = useMemo(() => {
    const el = hallFloor(COLS, ROWS, light, BACK, inWing);
    const g = el.getContext('2d');
    if (!g) return el;
    const c = HALL_COLORS[light];
    rug(g, 12 * T, 8.2 * T, 58, 26, '#5a1f6b', '#ff5ca8');
    rug(g, 18.5 * T, 12.6 * T, 60, 13, '#3b2390', '#8f6bff');
    rug(g, 12 * T, 18.2 * T, 46, 14, '#3b2390', '#ffd23f');
    // Below, a ledge with a way through it, to one's own part.
    for (const [x, w] of [[0, OUT[0]], [OUT[1] + 1, COLS - OUT[1] - 1]] as const) (g.fillStyle = '#120a34'), g.fillRect(x * T, (ROWS - 1) * T, w * T, T), (g.fillStyle = c.trim), g.fillRect(x * T, (ROWS - 1) * T, w * T, 2);
    g.fillStyle = '#ffd23f';
    for (const y of [3, 9]) g.fillRect(OUT[0] * T + 10, (ROWS - 1) * T + y, 12, 2), g.fillRect(OUT[0] * T + 13, (ROWS - 1) * T + y + 2, 6, 2);
    // A neon sign over the claw.
    g.strokeStyle = c.trim;
    g.lineWidth = 2;
    g.strokeRect(8.5 * T, 10, 7 * T, 24);
    const SIGN = ['x.x.xx..xxx.xxx.x.x', 'x.x.x.x.x.x...x.x.x', 'xx..xx..xxx..x...x.', 'x.x.x.x.x.x.x....x.', 'x.x.x.x.x.x.xxx..x.'];
    SIGN.forEach((row, y) => [...row].forEach((ch, x) => ch === 'x' && ((g.fillStyle = y < 2 ? '#fff' : c.lamp), g.fillRect(12 * T - 38 + x * 4, 12 + y * 4, 4, 4))));
    // The collection's wall: two boards, and whoever was caught last.
    for (const [n, y] of [0, 1].entries()) {
      const top = 8 + y * 26;
      g.fillStyle = '#120a34';
      g.fillRect(16 * T - 4, top - 2, 6 * T + 8, 27);
      g.fillStyle = '#251460';
      g.fillRect(16 * T - 2, top, 6 * T + 4, 22);
      g.fillStyle = '#8f6bff';
      g.fillRect(16 * T - 4, top + 22, 6 * T + 8, 3);
      mine.slice(n * 4, n * 4 + 4).forEach((key, i) => {
        const k = readKrazyk(key)!;
        g.drawImage(krazyk(krazykAt(k.series, k.i), shelf.shining.has(key) ? 'shine' : ''), 16 * T - 2 + i * 25, top - 3, 26, 26);
      });
    }
    for (const [x, y, w, h] of LOW_WALLS) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) lowWall(g, (x + i) * T, (y + j) * T, x < 12 ? '#2f6fd0' : '#c98f12', j === h - 1);
    return el;
  }, [light, mine, shelf.shining]);

  /** Everything that stands on the floor, by where its foot is. */
  const things = useMemo(() => {
    const out: { id: MachineId | HTMLCanvasElement; x: number; foot: number; w?: number; h?: number }[] = [
      { id: 'claw', x: 10 * T, foot: 8 * T },
      { id: 'wheel', x: 2 * T, foot: 12 * T },
      { id: 'shoot', x: 5 * T, foot: 12 * T },
      { id: 'pins', x: 2 * T, foot: 18 * T },
      { id: 'counter', x: 15 * T, foot: 12 * T },
      { id: 'kiosk', x: 10 * T, foot: 18 * T },
      { id: nightly || ready ? 'nightOpen' : 'night', x: 3 * T, foot: BACK * T },
      ...PLANTS.map(([x, y]) => ({ id: 'plant' as const, x: x * T, foot: (y + 1) * T })),
      ...(wings.neon ? [] : [{ id: 'gate' as const, x: GATES.neon[0] * T + 4, foot: (GATES.neon[1] + 2) * T }]),
      ...(wings.gold ? [] : [{ id: 'gateGold' as const, x: GATES.gold[0] * T + 4, foot: (GATES.gold[1] + 2) * T }]),
    ];
    // Who joins with each wing: closed boxes, until met.
    for (const [n, w] of (['neon', 'gold'] as const).entries())
      PEDESTALS[w].forEach(([x, y], i) => {
        const family = WAVES[n + 1]!.families[Math.floor(i / 2)]!, key = `${family}:${i % 2 ? 6 : 4}`, k = readKrazyk(key)!;
        out.push({ id: 'pedestal', x: x * T, foot: (y + 1) * T });
        out.push({ id: shelf.count.has(key) ? krazyk(krazykAt(k.series, k.i), shelf.shining.has(key) ? 'shine' : '') : krazyBox(BOX_COLOR), x: x * T - 5, foot: (y + 1) * T + 0.1, w: 26, h: 26 });
      });
    return out;
  }, [wings, nightly, ready, shelf.count]);

  const looks = useMemo(() => new Map(here.map((f) => [f.id, lookOf(cleanAvatar(f.avatar as never, { has: () => true } as never))])), [here]);
  // Friends who are in the app now walk about too.
  useEffect(() => {
    const all = guests.current;
    for (const id of all.keys()) if (!here.some((f) => f.id === id)) all.delete(id);
    here.forEach((f, i) => {
      if (all.has(f.id)) return;
      const spot = nearest(solid, [7, 16, 8, 17, 12][i]!, [14, 15, 9, 6, 22][i]!)!;
      all.set(f.id, { ...standing(...spot), rest: 1 + i });
    });
  }, [here, solid]);

  const zoom = (from: number, to: number, ms: number) => {
    const el = at.stage.current, c = at.cam.current;
    if (!el || !c || !at.view.current) return;
    const [x, y] = feetAt(at.me.current);
    el.style.transformOrigin = `${(x - c.x) * S}px ${(y - 34 - c.y) * S}px`;
    el.animate([{ transform: `scale(${from})`, opacity: to > from ? 1 : 0.4 }, { transform: `scale(${to})`, opacity: to > from ? 0.25 : 1 }], { duration: ms, easing: 'ease-in', fill: 'forwards' });
  };
  /** Steps up to it, the picture comes closer, and the machine itself opens. */
  const leave = (id: SpotId) => {
    if (at.leaving.current) return;
    at.leaving.current = true;
    at.me.current.look = 'back';
    const go = () => (at.stay(), navigate(ROUTE[id]!));
    sfx.coinIn();
    buzz(12);
    if (calm() || !at.stage.current) return go();
    zoom(1, 2.1, 300);
    window.setTimeout(go, 290);
  };
  const arrive = (id: SpotId) => {
    at.me.current.look = spotById(id).look;
    if (id === 'night') return nightly ? leave('claw') : setNight(true);
    if (id === 'neon' || id === 'gold') {
      const n = id === 'neon' ? 1 : 2, need = WAVES[n]!.level;
      return at.speak.current(wings[id] ? `האגף פתוח! מכאן הגיעו ${WAVES[n]!.families.length * 7} קרייזיקים למנוף` : `האגף נפתח ברמת חריפות ${need}. עוד ${need - level} רמות`);
    }
    leave(id);
  };
  const toSpot = (id: SpotId, run = false) => at.walk.current(spotById(id).stand, { spot: id, ...(run ? { run } : {}) });
  const first = useRef(back);
  const draw: HallPart['draw'] = ({ g, list, cx, cy, W, H, now, dt, solid: all }) => {
    const w = at.me.current;
    // The sign of whatever one stands at would cover the player.
    const by = w.way.length ? undefined : SPOTS.find((t) => t.stand[0] === Math.round(w.x) && t.stand[1] === Math.round(w.y))?.id;
    if (by !== near.current) {
      near.current = by;
      for (const el of at.world.current?.querySelectorAll('.hw__spot') ?? []) el.classList.toggle('is-near', by !== undefined && el.classList.contains(`is-${by}`));
    }
    const blink = (Math.floor(now / 420) % 2) as 0 | 1;
    for (const t of things)
      list.push({
        foot: t.foot,
        draw: () => {
          const pic = typeof t.id === 'string' ? machine(t.id, blink) : t.id;
          const h = t.h ?? MACHINE[t.id as MachineId].h, wide = t.w ?? pic.width;
          const x = t.x - cx, y = Math.round(t.foot) - (typeof t.id === 'string' ? 0 : 14) - h - cy;
          if (x < W && x + wide > 0 && y < H && y + h > 0) g.drawImage(pic, x, y, wide, h);
        },
      });
    for (const [id, f] of guests.current) {
      advance(f, dt, 2.6);
      if (!f.way.length && (f.rest -= dt) <= 0) {
        f.rest = 3 + Math.random() * 6;
        f.look = undefined;
        const to = nearest(all, Math.round(f.x + (Math.random() - 0.5) * 9), Math.round(f.y + (Math.random() - 0.5) * 7));
        if (to && to[1] > BACK && to[1] < ROWS - 1) f.way = [...path(all, [Math.round(f.x), Math.round(f.y)], to)];
      }
      const face = looks.get(id), [x, y] = feetAt(f), el = tags.current.get(id);
      if (el) el.style.transform = `translate(-50%, -100%) translate(${x * S}px, ${y * S}px)`;
      if (face) list.push({ foot: y, draw: () => (shadow(g, x - cx, y - cy, 9), g.drawImage(walker(face, { ...(f.look ? { look: f.look } : {}), foot: foot(f) }, false), x - WALKER.cx - cx, y - WALKER.h - cy - (foot(f) ? 1 : 0))) });
    }
    // The one behind the counter.
    list.push({ foot: 11 * T, draw: () => g.drawImage(krazyk(krazykAt('s2', 3), '', blink ? 'happy' : ''), 18 * T - cx, 11 * T - 34 - cy + blink, 30, 30) });
    if (first.current) (first.current = false), !calm() && zoom(1.9, 1, 320);
  };

  const name: Readonly<Record<SpotId, string>> = { claw: 'המנוף', wheel: FUN[0]!.name, shoot: FUN[1]!.name, pins: FUN[2]!.name, prizes: 'דלפק הפרסים', shelf: 'הקרייזיקים שלי', packs: 'חבילות', night: 'ליל האגדי', neon: 'אגף הניאון', gold: 'אגף הזהב' };
  const under: Readonly<Record<SpotId, React.ReactNode>> = {
    claw: freePulls > 0 ? (freePulls > 1 ? `${freePulls} משיכות חינם!` : 'משיכה חינם!') : <Coins n={PULL_PRICE} size={12} />,
    wheel: <Coins n={FUN[0]!.price} size={12} />,
    shoot: <Coins n={FUN[1]!.price} size={12} />,
    pins: <Coins n={FUN[2]!.price} size={12} />,
    prizes: `${tickets} 🎟️`,
    shelf: <bdi dir="ltr">{shelf.count.size}/{ALL_KRAZYKS}</bdi>,
    packs: 'חנות הדמות',
    night: nightly ? 'פתוח עכשיו!' : ready ? 'אפשר לפתוח!' : `${shelf.sparks}/${SPARKS_FOR_NIGHT} ✨`,
    neon: wings.neon ? 'פתוח' : `🔒 רמה ${WAVES[1]!.level}`,
    gold: wings.gold ? 'פתוח' : `🔒 רמה ${WAVES[2]!.level}`,
  };

  return {
    rows: ROWS,
    light,
    solid,
    floor,
    draw,
    arrive,
    /** What Enter opens from here. */
    by: ([x, y]) => {
      const one = SPOTS.map((s) => ({ s, d: Math.min(Math.hypot(s.stand[0] - x, s.stand[1] - y), Math.hypot(Math.max(s.box[0] - x, 0, x - s.box[0] - s.box[2]), Math.max(s.box[1] - y, 0, y - s.box[1] - s.box[3]))) })).sort((a, b) => a.d - b.d)[0]!;
      if (one.d < 2.3) toSpot(one.s.id);
    },
    hello: () => at.speak.current(shelf.pulls ? HELLO[Math.floor(Math.random() * HELLO.length)]! : 'המשיכה הראשונה חינם, ובטוח תופסת!'),
    signs: (
      <>
        {SPOTS.map(({ id, box: [x, y, w, h] }) => (
          <button
            key={id}
            className={`hw__spot is-${id} ${(id === 'claw' && freePulls > 0) || (id === 'night' && (ready || nightly)) ? 'is-free' : ''}`}
            style={{ left: x * T * S, top: y * T * S, width: w * T * S, height: h * T * S }}
            onClick={(e) => (e.stopPropagation(), toSpot(id))}
          >
            <span>
              <b>{name[id]}</b>
              <small>{under[id]}</small>
            </span>
          </button>
        ))}
        {here.map((f) => (
          <button key={f.id} ref={(el) => void (el ? tags.current.set(f.id, el) : tags.current.delete(f.id))} className="hw__friend" onClick={(e) => (e.stopPropagation(), setMet(f))} aria-label={`${f.name}, באפליקציה עכשיו`}>
            <b dir="auto">{f.name}</b>
          </button>
        ))}
      </>
    ),
    dock: (toMine) => (
      <nav className="hw__dock" aria-label="לאן הולכים">
        {DOCK.map((d) => (
          <button key={d.id} className={d.id === 'claw' && freePulls > 0 ? 'is-free' : ''} onClick={() => toSpot(d.id, true)}>
            <span aria-hidden="true">{d.icon}</span>
            {d.name}
          </button>
        ))}
        <button className="is-mine" onClick={toMine}>
          <span aria-hidden="true">🛠️</span>
          שלי
        </button>
      </nav>
    ),
    sheets: (
      <>
      <Sheet open={night} onClose={() => setNight(false)} label="ליל האגדי">
        <div className="nightly">
          <h2 className="store-sheet__title">🌙 ליל האגדי</h2>
          <p>כל יום שמושכים בו נותן ניצוץ, ועם תפיסה שניים. עם {SPARKS_FOR_NIGHT} ניצוצות האורות כבים, הזכוכית נפתחת, והאגדי שלך: אחרי 3 החמצות המנוף מהודק ובטוח תופס.</p>
          <button className="nightly__box" disabled={!ready} onClick={() => void wallet.openNight().then((ok) => ok && navigate('/arcade/claw'))}>
            <img className="kzk" src={krazyBoxUrl('#ffc21a')} width={104} height={104} alt="" />
            <b>{ready ? 'לכבות את האורות' : 'מי בפנים? רק בלילה ההוא'}</b>
          </button>
          {!ready && <p className="nightly__left">עוד {SPARKS_FOR_NIGHT - shelf.sparks} ניצוצות</p>}
        </div>
      </Sheet>
      <Sheet open={met !== null} onClose={() => setMet(null)} label="חבר באולם">
        {met && (
          <div className="fr-pick">
            <div className="fr-vs">
              <Face avatar={met.avatar} />
              <div>
                <h2 className="levels__title">
                  <bdi>{met.name}</bdi>
                </h2>
                <p className="levels__sub">🟢 באפליקציה עכשיו</p>
              </div>
            </div>
            <button className="k-btn k-btn--primary" onClick={() => navigate(`/together?friend=${met.id}`)}>
              ⚔️ לשחק
            </button>
            <button className="k-btn k-btn--secondary" onClick={() => navigate(`/visit/${met.id}`)}>
              🕹️ לבקר בארקייד
            </button>
            <button className="k-btn k-btn--ghost" onClick={() => navigate(`/shelf/all?friend=${met.id}`)}>
              👾 הקרייזיקים: מי יש ומי חסר
            </button>
          </div>
        )}
      </Sheet>
        <Tour open={tour.open} steps={ARCADE_TOUR} onClose={tour.close} />
      </>
    ),
  };
}
