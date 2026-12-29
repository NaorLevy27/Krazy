import { FUN, heatLevel, krazykAt, PULL_PRICE, readKrazyk, SPARKS_FOR_NIGHT, WAVES, cleanAvatar } from '@krazy/economy';
import { HALL_COLORS, HALL_TILE as T, hallFloor, krazyBox, krazyBoxUrl, krazyk, lowWall, machine, MACHINE, rug, walker, WALKER, type HallLight, type MachineId } from '@krazy/ui';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAvatar } from '../app/avatar';
import { buzz } from '../app/haptics';
import { sfx } from '../app/sound';
import { ARCADE_TOUR } from '../app/tours';
import { useTour } from '../app/useTour';
import { ALL_KRAZYKS, useWallet } from '../app/wallet';
import { Coins } from '../components/Coin';
import { Sheet } from '../components/Sheet';
import { TabBar } from '../components/TabBar';
import { Tour } from '../components/Tour';
import { Purse } from '../components/Purse';
import { useOnline, type Friend } from '../online/account';
import { Face } from '../online/faces';
import { lookOf } from '../world/AvatarArt';
import { useBuddy } from './Buddy';
import { BACK, COLS, free, GATES, inWing, LOW_WALLS, nearest, path, PEDESTALS, PLANTS, ROWS, solidMap, spotById, SPOTS, type SpotId } from './hallMap';
import '../styles/world.css';

/** Page pixels for one art pixel. */
const S = 2;
/** Tiles a second: a brisk walk across the hall takes about three. */
const SPEED = 7.5, RUN = 13;
const ROUTE: Partial<Record<SpotId, string>> = { claw: '/arcade/claw', wheel: '/arcade/wheel', shoot: '/arcade/shoot', pins: '/arcade/pins', prizes: '/arcade/prizes', shelf: '/arcade/shelf', packs: '/shop' };
const HELLO = ['יאללה, למנוף!', 'היום זה היום של הקופסה הטובה', 'ראית את הקפסולה הזהובה?', 'עוד משיכה אחת ודי. אולי שתיים', 'מי שמייצב את המנוף, מנצח'];
const calm = () => document.documentElement.dataset.motion === 'reduce' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Where the player went from here: back from a machine, they stand by it. */
let last: SpotId | null = null;

interface Walker {
  x: number;
  y: number;
  way: (readonly [number, number])[];
  look: 'back' | 'left' | 'right' | undefined;
  /** Distance walked, for the feet. */
  gone: number;
}
const standing = (x: number, y: number): Walker => ({ x, y, way: [], look: undefined, gone: 0 });
/** One step of the clock along the way. True on arrival. */
function advance(w: Walker, dt: number, speed: number): boolean {
  let left = dt * speed;
  while (left > 0 && w.way.length) {
    const [tx, ty] = w.way[0]!, dx = tx - w.x, dy = ty - w.y, d = Math.hypot(dx, dy);
    if (d > 0.001) w.look = Math.abs(dx) > Math.abs(dy) * 1.1 ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'back' : undefined;
    const step = Math.min(left, d);
    if (d <= left) (w.x = tx), (w.y = ty), w.way.shift();
    else (w.x += (dx / d) * step), (w.y += (dy / d) * step);
    w.gone += step;
    left -= Math.max(step, 0.0001);
    if (!w.way.length) return true;
  }
  return false;
}
const foot = (w: Walker): 0 | 1 | 2 => (w.way.length ? ([1, 0, 2, 0] as const)[Math.floor(w.gone * 2.6) % 4]! : 0);
const feetAt = (w: { x: number; y: number }) => [Math.round((w.x + 0.5) * T), Math.round((w.y + 0.85) * T)] as const;

/** The arcade: a big lit room one walks about in. Tap a machine to go to it, tap again to be there at once. */
export function Hall() {
  const navigate = useNavigate();
  const wallet = useWallet();
  const { shelf, freePulls, tickets } = wallet;
  const avatar = useAvatar(), buddy = useBuddy();
  const { social } = useOnline();
  const level = heatLevel(wallet.heat.total).level;
  const light: HallLight = level >= WAVES[2]!.level ? 'gold' : level >= WAVES[1]!.level ? 'neon' : 'small';
  const wings = useMemo(() => ({ neon: level >= WAVES[1]!.level, gold: level >= WAVES[2]!.level }), [level]);
  const solid = useMemo(() => solidMap(wings), [wings]);
  const [night, setNight] = useState(false);
  const [say, setSay] = useState('');
  const [met, setMet] = useState<Friend | null>(null);
  const tour = useTour('arcade', true);
  const ready = shelf.sparks >= SPARKS_FOR_NIGHT, nightly = Boolean(shelf.night);
  const mine = useMemo(() => [...shelf.count.keys()].reverse(), [shelf]);
  const here = useMemo(() => (social?.friends ?? []).filter((f) => f.online).slice(0, 5), [social]);

  const view = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), stage = useRef<HTMLDivElement>(null), world = useRef<HTMLDivElement>(null), bubble = useRef<HTMLParagraphElement>(null);
  const start = spotById(last ?? 'claw').stand;
  const me = useRef<Walker>(last ? { ...standing(...start), look: undefined } : standing(12, 10));
  const pal = useRef<Walker>(standing(me.current.x - 1, me.current.y));
  const guests = useRef(new Map<string, Walker & { rest: number }>());
  const tags = useRef(new Map<string, HTMLButtonElement>());
  const cam = useRef<{ x: number; y: number } | null>(null);
  const signs = useRef<HTMLElement[]>([]);
  const goal = useRef<{ id: SpotId | null; run: boolean }>({ id: null, run: false });
  const leaving = useRef(false);
  const cheer = useRef(0);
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
    // The way in, below.
    g.fillStyle = '#120a34';
    g.fillRect(10 * T, (ROWS - 1) * T, 4 * T, T);
    g.fillStyle = '#ffd23f';
    for (let i = 0; i < 8; i++) g.fillRect(10 * T + 3 + i * 8, (ROWS - 1) * T + 4, 4, 2);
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
        out.push({ id: shelf.count.has(key) ? krazyk(krazykAt(k.series, k.i)) : krazyBox(n ? '#ffc21a' : '#5ce1e6'), x: x * T - 5, foot: (y + 1) * T + 0.1, w: 26, h: 26 });
      });
    return out;
  }, [wings, nightly, ready, shelf.count]);

  const look = useMemo(() => lookOf(avatar), [avatar]);
  const looks = useMemo(() => new Map(here.map((f) => [f.id, lookOf(cleanAvatar(f.avatar as never, { has: () => true } as never))])), [here]);
  const art = useMemo(() => (buddy ? { calm: krazyk(krazykAt(buddy.series, buddy.i)), glad: krazyk(krazykAt(buddy.series, buddy.i), '', 'happy') } : null), [buddy]);

  // Friends who are in the app now walk about too.
  useEffect(() => {
    const all = guests.current;
    for (const id of all.keys()) if (!here.some((f) => f.id === id)) all.delete(id);
    here.forEach((f, i) => {
      if (all.has(f.id)) return;
      const at = nearest(solid, [7, 16, 8, 17, 12][i]!, [14, 15, 9, 6, 22][i]!)!;
      all.set(f.id, { ...standing(...at), rest: 1 + i });
    });
  }, [here, solid]);

  const arrive = (id: SpotId) => {
    const w = me.current;
    w.look = spotById(id).look;
    if (id === 'night') return nightly ? leave('claw') : setNight(true);
    if (id === 'neon' || id === 'gold') {
      const n = id === 'neon' ? 1 : 2, at = WAVES[n]!.level;
      return speak(wings[id] ? `האגף פתוח! מכאן הגיעו ${WAVES[n]!.families.length * 7} קרייזיקים למנוף` : `האגף נפתח ברמת חריפות ${at}. עוד ${at - level} רמות`);
    }
    leave(id);
  };
  /** Steps up to it, the picture comes closer, and the machine itself opens. */
  const leave = (id: SpotId) => {
    if (leaving.current) return;
    leaving.current = true;
    last = id;
    me.current.look = 'back';
    const go = () => navigate(ROUTE[id]!);
    sfx.coinIn();
    buzz(12);
    if (calm() || !stage.current) return go();
    zoom(1, 2.1, 300);
    window.setTimeout(go, 290);
  };
  const zoom = (from: number, to: number, ms: number) => {
    const el = stage.current, c = cam.current, v = view.current;
    if (!el || !c || !v) return;
    const [x, y] = feetAt(me.current);
    el.style.transformOrigin = `${(x - c.x) * S}px ${(y - 34 - c.y) * S}px`;
    el.animate([{ transform: `scale(${from})`, opacity: to > from ? 1 : 0.4 }, { transform: `scale(${to})`, opacity: to > from ? 0.25 : 1 }], { duration: ms, easing: 'ease-in', fill: 'forwards' });
  };
  const sayTimer = useRef(0);
  const speak = (line: string) => {
    setSay(line);
    cheer.current = performance.now() + 900;
    window.clearTimeout(sayTimer.current);
    sayTimer.current = window.setTimeout(() => setSay(''), 3_200);
  };
  const walk = (to: readonly [number, number], id: SpotId | null, run = false) => {
    if (leaving.current) return;
    const w = me.current;
    // Again on the same machine while on the way: there at once.
    if (id && goal.current.id === id && w.way.length) {
      [w.x, w.y] = to;
      w.way = [];
      goal.current = { id: null, run };
      return arrive(id);
    }
    const from = w.way[0] ?? ([Math.round(w.x), Math.round(w.y)] as const), way = path(solid, from, to);
    goal.current = { id, run };
    if (!way.length && from[0] === to[0] && from[1] === to[1] && !w.way.length) {
      goal.current.id = null;
      return id ? arrive(id) : undefined;
    }
    w.way = [...(w.way[0] ? [w.way[0]] : []), ...way];
    if (calm()) (([w.x, w.y] = to), (w.way = []), id && arrive(id));
  };
  const toSpot = (id: SpotId, run = false) => walk(spotById(id).stand, id, run);
  const act = useRef({ arrive });
  act.current = { arrive };
  const tapFloor = (e: React.MouseEvent) => {
    const box = view.current!.getBoundingClientRect(), c = cam.current;
    if (!c) return;
    const x = Math.floor(((e.clientX - box.left) / S + c.x) / T), y = Math.floor(((e.clientY - box.top) / S + c.y) / T);
    const at = nearest(solid, x, y);
    if (at) walk(at, null);
  };

  /* ---------- every frame ---------- */
  const scene = useRef({ floor, things, look, looks, art, solid });
  scene.current = { floor, things, look, looks, art, solid };
  useEffect(() => {
    const cv = canvas.current!, v = view.current!;
    const g = cv.getContext('2d');
    if (!g) return;
    let raf = 0, was = performance.now(), W = 0, H = 0;
    const size = () => {
      W = Math.ceil(v.clientWidth / S);
      H = Math.ceil(v.clientHeight / S);
      cv.width = W;
      cv.height = H;
      cv.style.width = `${W * S}px`;
      cv.style.height = `${H * S}px`;
      g.imageSmoothingEnabled = false;
    };
    size();
    const seen = new ResizeObserver(size);
    seen.observe(v);
    let first = last !== null;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - was) / 1000);
      was = now;
      const q = scene.current, w = me.current;
      if (advance(w, dt, goal.current.run ? RUN : SPEED)) {
        const id = goal.current.id;
        goal.current = { id: null, run: false };
        if (id) act.current.arrive(id);
      }
      // The companion keeps a step behind.
      const p = pal.current;
      // On the way it follows; when they stop it comes to stand at their side.
      const side = w.way.length ? 0 : free(q.solid, Math.round(w.x) - 1, Math.round(w.y)) ? -1.05 : 1.05;
      const gx = w.x + side, gy = w.y + (side ? 0.05 : 0), far = Math.hypot(gx - p.x, gy - p.y), moving = far > (side ? 0.06 : 1.25);
      if (moving) {
        const k = Math.min(1, (dt * SPEED * Math.max(0.8, far - 0.4)) / far);
        (p.x += (gx - p.x) * k), (p.y += (gy - p.y) * k), (p.gone += dt * 6);
      }
      // The sign of whatever one stands at would cover the player.
      const at = w.way.length ? undefined : SPOTS.find((t) => t.stand[0] === Math.round(w.x) && t.stand[1] === Math.round(w.y))?.id;
      if (at !== near.current) {
        near.current = at;
        for (const el of world.current?.querySelectorAll('.hw__spot') ?? []) el.classList.toggle('is-near', at !== undefined && el.classList.contains(`is-${at}`));
      }
      for (const f of guests.current.values()) {
        advance(f, dt, 2.6);
        if (f.way.length || (f.rest -= dt) > 0) continue;
        f.rest = 3 + Math.random() * 6;
        f.look = undefined;
        const at = nearest(q.solid, Math.round(f.x + (Math.random() - 0.5) * 9), Math.round(f.y + (Math.random() - 0.5) * 7));
        if (at && at[1] > BACK) f.way = [...path(q.solid, [Math.round(f.x), Math.round(f.y)], at)];
      }

      // The camera: on the player, a little above, never past the walls.
      const [px, py] = feetAt(w), worldW = COLS * T, worldH = ROWS * T;
      const clamp = (n: number, view: number, all: number) => (view >= all ? (all - view) / 2 : Math.max(0, Math.min(all - view, n)));
      const tx = clamp(px - W / 2, W, worldW), ty = clamp(py - 18 - H / 2, H, worldH);
      const c = (cam.current ??= { x: tx, y: ty }), ease = 1 - Math.exp(-dt * 7);
      (c.x += (tx - c.x) * ease), (c.y += (ty - c.y) * ease);
      const cx = Math.round(c.x), cy = Math.round(c.y);

      g.fillStyle = '#0b0626';
      g.fillRect(0, 0, W, H);
      g.drawImage(q.floor, -cx, -cy);
      const blink = (Math.floor(now / 420) % 2) as 0 | 1;
      const list: { foot: number; draw(): void }[] = q.things.map((t) => ({
        foot: t.foot,
        draw: () => {
          const pic = typeof t.id === 'string' ? machine(t.id, blink) : t.id;
          const h = t.h ?? MACHINE[t.id as MachineId].h, wide = t.w ?? pic.width;
          const x = t.x - cx, y = Math.round(t.foot) - (typeof t.id === 'string' ? 0 : 14) - h - cy;
          if (x < W && x + wide > 0 && y < H && y + h > 0) g.drawImage(pic, x, y, wide, h);
        },
      }));
      const shadow = (x: number, y: number, r: number) => {
        g.fillStyle = 'rgba(8,3,30,.4)';
        g.fillRect(x - r, y - 2, r * 2, 3);
        g.fillRect(x - r + 2, y - 3, r * 2 - 4, 5);
      };
      const person = (who: Walker, face: ReturnType<typeof lookOf>, glad: boolean) => {
        const [x, y] = feetAt(who);
        list.push({ foot: y, draw: () => (shadow(x - cx, y - cy, 9), g.drawImage(walker(face, { ...(who.look ? { look: who.look } : {}), foot: foot(who) }, glad), x - WALKER.cx - cx, y - WALKER.h - cy - (foot(who) ? 1 : 0))) });
      };
      person(w, q.look, now < cheer.current);
      for (const [id, f] of guests.current) if (q.looks.has(id)) person(f, q.looks.get(id)!, false);
      if (q.art) {
        const [x, y] = feetAt(p), hop = Math.abs(Math.sin(p.gone * 2.2)) * (moving ? 5 : now < cheer.current ? 8 : 0), pic = now < cheer.current ? q.art.glad : q.art.calm;
        list.push({ foot: y - 0.5, draw: () => (shadow(x - cx, y - cy, 7), g.drawImage(pic, x - 11 - cx, Math.round(y - 23 - hop) - cy, 22, 22)) });
      }
      // The one behind the counter.
      list.push({ foot: 11 * T, draw: () => g.drawImage(krazyk(krazykAt('s2', 3), '', blink ? 'happy' : ''), 18 * T - cx, 11 * T - 34 - cy + blink, 30, 30) });
      list.sort((a, b) => a.foot - b.foot).forEach((t) => t.draw());

      const move = `translate3d(${-cx * S}px, ${-cy * S}px, 0)`;
      if (world.current) {
        world.current.style.transform = move;
        // A sign stays whole at the edge of the screen; a machine that is mostly outside has none.
        if (!signs.current.length) signs.current = [...world.current.querySelectorAll<HTMLElement>('.hw__spot > span')];
        for (const el of signs.current) {
          const box = el.parentElement!, mid = box.offsetLeft + box.offsetWidth / 2 - cx * S, half = el.offsetWidth / 2 + 4;
          el.style.translate = `${Math.round(Math.max(half, Math.min(W * S - half, mid)) - mid)}px 0`;
          el.style.visibility = mid < 0 || mid > W * S ? 'hidden' : '';
        }
      }
      if (bubble.current) bubble.current.style.transform = `translate(-50%, -100%) translate(${(cx + Math.max(56, Math.min(W - 56, px - cx))) * S}px, ${(py - 44) * S}px)`;
      for (const [id, f] of guests.current) {
        const el = tags.current.get(id), [x, y] = feetAt(f);
        if (el) el.style.transform = `translate(-50%, -100%) translate(${x * S}px, ${y * S}px)`;
      }
      if (first) (first = false), !calm() && zoom(1.9, 1, 320);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      seen.disconnect();
    };
    // Everything that changes is read through `scene`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const name: Readonly<Record<SpotId, string>> = { claw: 'המנוף', wheel: FUN[0]!.name, shoot: FUN[1]!.name, pins: FUN[2]!.name, prizes: 'דלפק הפרסים', shelf: 'המדף שלי', packs: 'חבילות', night: 'ליל האגדי', neon: 'אגף הניאון', gold: 'אגף הזהב' };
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
  const DOCK: readonly { id: SpotId; icon: string; name: string }[] = [
    { id: 'claw', icon: '🕹️', name: 'מנוף' },
    { id: 'wheel', icon: '🎡', name: 'גלגל' },
    { id: 'shoot', icon: '🎯', name: 'קליעה' },
    { id: 'pins', icon: '📍', name: 'פצ׳ינקו' },
    { id: 'prizes', icon: '🎟️', name: 'דלפק' },
    { id: 'shelf', icon: '👾', name: 'מדף' },
    { id: 'packs', icon: '🎁', name: 'חנות' },
  ];

  return (
    <div className={`page page--tabs hall is-${light}`}>
      <header className="hall__top">
        <h1>
          <span>ארקייד</span>
        </h1>
        <span className="head-end">
          <Purse />
        </span>
      </header>

      <div ref={view} className="hw" onClick={tapFloor}>
        <div ref={stage} className="hw__stage">
          <canvas ref={canvas} aria-hidden="true" />
          <div ref={world} className="hw__world" style={{ width: COLS * T * S, height: ROWS * T * S }}>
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
              <button
                key={f.id}
                ref={(el) => void (el ? tags.current.set(f.id, el) : tags.current.delete(f.id))}
                className="hw__friend"
                onClick={(e) => (e.stopPropagation(), setMet(f))}
                aria-label={`${f.name}, באפליקציה עכשיו`}
              >
                <b dir="auto">{f.name}</b>
              </button>
            ))}
            <p ref={bubble} className={`hw__say ${say ? 'is-on' : ''}`} role="status">
              {say}
            </p>
          </div>
        </div>
        <button className="hw__me" aria-label="להגיד שלום" onClick={(e) => (e.stopPropagation(), sfx.tap(), speak(shelf.pulls ? HELLO[Math.floor(Math.random() * HELLO.length)]! : 'המשיכה הראשונה חינם, ובטוח תופסת!'))}>
          👋
        </button>
      </div>

      <nav className="hw__dock" aria-label="לאן הולכים">
        {DOCK.map((d) => (
          <button key={d.id} className={d.id === 'claw' && freePulls > 0 ? 'is-free' : ''} onClick={() => toSpot(d.id, true)}>
            <span aria-hidden="true">{d.icon}</span>
            {d.name}
          </button>
        ))}
      </nav>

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
            <button className="k-btn k-btn--ghost" onClick={() => navigate(`/arcade/shelf?friend=${met.id}`)}>
              👾 המדף: מי יש ומי חסר
            </button>
          </div>
        )}
      </Sheet>
      <TabBar />
      <Tour open={tour.open} steps={ARCADE_TOUR} onClose={tour.close} />
    </div>
  );
}
