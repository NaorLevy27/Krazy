import { cleanAvatar, DEFAULT_AVATAR, FUN, heatLevel, LEAGUES, PULL_PRICE, SETS, SPARKS_FOR_NIGHT, wearById, WING_AT, WING_LEVEL, GOLD_COINS } from '@krazy/economy';
import { cabinet, HALL_COLORS, HALL_TILE as T, hallFloor, krazyBoxUrl, lowWall, machine, MACHINE, piece, PIECE, rug, walker, WALKER, type HallLight, type MachineId } from '@krazy/ui';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { buzz } from '../app/haptics';
import { useMyRoom } from '../app/room';
import { sfx } from '../app/sound';
import { ARCADE_TOUR } from '../app/tours';
import { useTour } from '../app/useTour';
import { useWallet } from '../app/wallet';
import { frameHue } from '../app/frames';
import { Coins } from '../components/Coin';
import { GameIcon } from '../components/GameIcon';
import { LeagueCard, useLeague } from '../components/League';
import { Sheet } from '../components/Sheet';
import { Tour } from '../components/Tour';
import { useOnline, type Friend } from '../online/account';
import { Face } from '../online/faces';
import { lookOf } from '../world/AvatarArt';
import { BACK, COLS, GATES, inWing, LOW_WALLS, OUT, path, PEDESTALS, PLANTS, ROWS, solidMap, spotById, SPOTS, type SpotId } from './hallMap';
import { GoldSheet, useGold } from './GoldWing';
import { useSets } from './Sets';
import { StageSheet, useEvent } from './Stage';
import { RoomView, takeStood, useWorld, type HallPart, type World } from './Room';
import { advance, calm, feetAt, foot, nearest, S, shadow, standing, type Walker } from './walk';
import '../styles/world.css';
import '../styles/sets.css';

const ROUTE: Partial<Record<SpotId, string>> = { claw: '/arcade/claw', wheel: '/arcade/wheel', shoot: '/arcade/shoot', pins: '/arcade/pins', prizes: '/arcade/prizes', packs: '/shop', neon: '/arcade/sets', roof: '/arcade/roof' };
const HELLO = ['יאללה, למנוף!', 'היום זה היום של הקופסה הטובה', 'ראית מה על הבמה השבוע?', 'עוד משיכה אחת ודי. אולי שתיים', 'יום אחד כל המכונות כאן יהיו מזהב'];
const DOCK: readonly { id: SpotId; icon: string; name: string }[] = [
  { id: 'claw', icon: '🕹️', name: 'מנוף' },
  { id: 'wheel', icon: '🎡', name: 'גלגל' },
  { id: 'shoot', icon: '🎯', name: 'קליעה' },
  { id: 'pins', icon: '📍', name: 'פצ׳ינקו' },
  { id: 'prizes', icon: '🎟️', name: 'דלפק' },
  { id: 'stage', icon: '🎤', name: 'במה' },
  { id: 'neon', icon: '🧩', name: 'סטים' },
];

/** The one behind the counter. */
const CLERK = lookOf({ ...DEFAULT_AVATAR, hair: 'short', hairColor: '#3B2A26', top: 'hoodie' });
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
  const { claw, freePulls, tickets } = wallet;
  const { social } = useOnline();
  const level = heatLevel(wallet.heat.total).level;
  // Wings open with machines of one's own. Whoever had one open by level, before that, keeps it.
  const machines = useMemo(() => [...wallet.mastery.values()].filter((m) => m.rank > 0).length, [wallet.mastery]);
  const wings = useMemo(() => ({ neon: machines >= WING_AT.neon || level >= WING_LEVEL.neon, gold: machines >= WING_AT.gold || level >= WING_LEVEL.gold }), [machines, level]), up = machines >= WING_AT.roof;
  const light: HallLight = wings.gold ? 'gold' : wings.neon ? 'neon' : 'small';
  const sets = useSets(), gold = useGold(), event = useEvent(), league = useLeague();
  const solid = useMemo(() => solidMap(wings), [wings]);
  const [night, setNight] = useState(false);
  const [met, setMet] = useState<Friend | null>(null);
  const tour = useTour('arcade', true);
  const ready = claw.sparks >= SPARKS_FOR_NIGHT, nightly = Boolean(claw.night);
  const [sheet, setSheet] = useState<'league' | 'stage' | 'gold' | 'friends' | null>(null);
  const away = useMemo(() => (social?.friends ?? []).filter((f) => !f.online).slice(0, 4), [social]);
  const here = useMemo(() => (social?.friends ?? []).filter((f) => f.online).slice(0, 5), [social]);
  const guests = useRef(new Map<string, Walker & { rest: number }>());
  const tags = useRef(new Map<string, HTMLButtonElement>());
  const near = useRef<SpotId | undefined>(undefined);

  /* ---------- the still part: floor, walls, rugs ---------- */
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
    // The league's wall: a flag for each, and a light over the one played in now.
    g.fillStyle = '#120a34';
    g.fillRect(16 * T - 4, 6, 6 * T + 8, 50);
    g.fillStyle = '#251460';
    g.fillRect(16 * T - 2, 8, 6 * T + 4, 46);
    LEAGUES.forEach((l, i) => {
      const X = 16 * T + 2 + i * 19, on = i === league.l.league;
      if (on) (g.fillStyle = 'rgba(255,243,166,.28)'), g.fillRect(X - 2, 8, 18, 46);
      g.globalAlpha = on ? 1 : i < league.l.league ? 0.85 : 0.4;
      (g.fillStyle = '#0b0626'), g.fillRect(X - 1, 13, 16, 26), (g.fillStyle = l.color), g.fillRect(X, 14, 14, 20), g.fillRect(X, 34, 5, 4), g.fillRect(X + 9, 34, 5, 4);
      (g.fillStyle = 'rgba(0,0,0,.35)'), g.fillRect(X + 4, 19, 6, 5), g.fillRect(X + 6, 24, 2, 3), g.fillRect(X + 4, 27, 6, 2);
      g.globalAlpha = 1;
    });
    // The lift to the penthouse.
    const L = 6 * T + 2;
    (g.fillStyle = '#0b0626'), g.fillRect(L, 8, 30, 50), (g.fillStyle = up ? '#ffd23f' : '#4a3f7a'), g.fillRect(L + 1, 9, 28, 3), g.fillRect(L + 1, 12, 2, 46), g.fillRect(L + 27, 12, 2, 46);
    (g.fillStyle = up ? '#cfd6ff' : '#3a3560'), g.fillRect(L + 4, 20, 10, 38), g.fillRect(L + 16, 20, 10, 38), (g.fillStyle = up ? '#fff3a6' : '#241d4a'), g.fillRect(L + 14, 20, 2, 38), (g.fillStyle = up ? '#5fd38d' : '#8a2a3a'), g.fillRect(L + 12, 14, 6, 3);
    // The stage: boards, a curtain behind them, and a row of lamps at its edge.
    const X0 = 2 * T, Y0 = 33 * T, W0 = 9 * T;
    (g.fillStyle = '#0b0626'), g.fillRect(X0 - 3, Y0 - 34, W0 + 6, 4 * T + 37);
    for (let x = 0; x < W0; x += 8) (g.fillStyle = x % 16 ? '#a01a4a' : '#d1265f'), g.fillRect(X0 + x, Y0 - 30, 8, 42), (g.fillStyle = 'rgba(0,0,0,.25)'), g.fillRect(X0 + x + 6, Y0 - 30, 2, 42);
    (g.fillStyle = '#ffd23f'), g.fillRect(X0 - 2, Y0 - 33, W0 + 4, 4);
    for (let y = 0; y < 3; y++) (g.fillStyle = y % 2 ? '#8a5a34' : '#94633b'), g.fillRect(X0, Y0 + 12 + y * 13, W0, 13), (g.fillStyle = '#5f3a1e'), g.fillRect(X0, Y0 + 24 + y * 13, W0, 1);
    (g.fillStyle = '#3b2390'), g.fillRect(X0, Y0 + 51, W0, 13), (g.fillStyle = '#ffd23f'), g.fillRect(X0, Y0 + 51, W0, 2);
    for (let x = 5; x < W0; x += 12) (g.fillStyle = '#fff3a6'), g.fillRect(X0 + x, Y0 + 56, 3, 3);
    // The friends' corner: a wall of pictures, a round rug and sofas.
    rug(g, 18 * T, 37.6 * T, 62, 26, '#17306e', '#5ce1e6');
    (g.fillStyle = '#0b0626'), g.fillRect(14 * T, 31 * T - 2, 8 * T, 3 * T), (g.fillStyle = '#1d4796'), g.fillRect(14 * T + 2, 31 * T, 8 * T - 4, 3 * T - 6), (g.fillStyle = '#5ce1e6'), g.fillRect(14 * T + 2, 34 * T - 6, 8 * T - 4, 2);
    for (let i = 0; i < 4; i++) (g.fillStyle = '#ffd23f'), g.fillRect(14 * T + 7 + i * 30, 31 * T + 4, 24, 32), (g.fillStyle = '#120a34'), g.fillRect(14 * T + 9 + i * 30, 31 * T + 6, 20, 28);
    away.forEach((f, i) => g.drawImage(walker(lookOf(cleanAvatar(f.avatar as never, { has: () => true } as never)), { foot: 0 }, false), 0, 0, 20, 26, 14 * T + 9 + i * 30, 31 * T + 8, 20, 26));
    for (const [x, y, w, h] of LOW_WALLS) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) lowWall(g, (x + i) * T, (y + j) * T, x < 12 ? '#2f6fd0' : '#c98f12', j === h - 1);
    return el;
  }, [light, league.l.league, up, away]);

  /** Everything that stands on the floor, by where its foot is. */
  const things = useMemo(() => {
    const out: { id: MachineId | HTMLCanvasElement; x: number; foot: number; /** Stands on the floor itself, not on a pedestal. */ low?: boolean }[] = [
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
    // A dummy in the clothes of each set, in full colour once the set is whole.
    PEDESTALS.neon.forEach(([x, y], i) => {
      const { set, parts } = sets[i]!, on = Object.fromEntries(set.wear.filter((w) => parts.some((p) => p.id === w && p.has)).map((w) => [wearById(w)!.slot, w]));
      out.push({ id: 'pedestal', x: x * T, foot: (y + 1) * T });
      out.push({ id: walker(lookOf({ ...DEFAULT_AVATAR, hair: 'bald', skin: '#8F86C8', top: 'tee-black', bottom: 'black', ...on }), { foot: 0 }, false), x: x * T + 8 - WALKER.cx, foot: (y + 1) * T + 0.1 });
    });
    PEDESTALS.gold.forEach(([x, y], i) => {
      const m = gold[i];
      if (m) out.push({ id: cabinet(frameHue(m.game), m.golden ? 5 : m.rank), x: x * T, foot: (y + 1) * T, low: true });
    });
    // On the stage: the week's three.
    event.games.forEach((id, i) => out.push({ id: cabinet(frameHue(id), event.done.includes(id) ? 3 : 1), x: 3 * T + i * 48, foot: 35 * T + 8, low: true }));
    for (const x of [14, 19]) out.push({ id: piece('sofa'), x: x * T, foot: 36 * T, low: true });
    return out;
  }, [wings, nightly, ready, sets, gold, event.games, event.done]);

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
    if (id === 'league' || id === 'stage' || id === 'friends') return sfx.tap(), setSheet(id);
    if (id === 'roof' && !up) return at.speak.current(`הפנטהאוז נפתח עם ${WING_AT.roof} מכונות. יש לך ${machines}`);
    if ((id === 'neon' || id === 'gold') && !wings[id]) return at.speak.current(`האגף נפתח עם ${WING_AT[id]} מכונות. יש לך ${machines}`);
    if (id === 'gold') return sfx.tap(), setSheet('gold');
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
          const h = typeof t.id === 'string' ? MACHINE[t.id].h : pic.height, wide = pic.width;
          const x = t.x - cx, y = Math.round(t.foot) - (typeof t.id === 'string' || t.low ? 0 : 14) - h - cy;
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
    list.push({ foot: 11 * T, draw: () => g.drawImage(walker(CLERK, { foot: 0 }, false), 19 * T - WALKER.cx - cx, 11 * T + 2 - WALKER.h - cy + blink) });
    if (first.current) (first.current = false), !calm() && zoom(1.9, 1, 320);
  };

  const name: Readonly<Record<SpotId, string>> = { claw: 'המנוף', wheel: FUN[0]!.name, shoot: FUN[1]!.name, pins: FUN[2]!.name, prizes: 'דלפק הפרסים', league: 'קיר הליגה', packs: 'חבילות', night: 'ליל הזהב', neon: 'אגף הסטים', gold: 'אגף הזהב', roof: 'פנטהאוז', stage: 'הבמה', friends: 'פינת החברים' };
  const under: Readonly<Record<SpotId, React.ReactNode>> = {
    claw: freePulls > 0 ? (freePulls > 1 ? `${freePulls} משיכות חינם!` : 'משיכה חינם!') : <Coins n={PULL_PRICE} size={12} />,
    wheel: <Coins n={FUN[0]!.price} size={12} />,
    shoot: <Coins n={FUN[1]!.price} size={12} />,
    pins: <Coins n={FUN[2]!.price} size={12} />,
    prizes: `${tickets} 🎟️`,
    league: `${league.at.icon} ${league.at.name}${league.others.length ? ` · מקום ${league.place}` : ''}`,
    roof: up ? 'למעלה' : `🔒 ${machines}/${WING_AT.roof}`,
    stage: event.taken ? 'נלקח ✓' : event.ready ? 'הפרס מחכה!' : `${event.done.length}/${event.games.length} השבוע`,
    friends: here.length ? `${here.length} כאן עכשיו` : 'לבקר ולשחק',
    packs: 'חנות הדמות',
    night: nightly ? 'פתוח עכשיו!' : ready ? 'אפשר לפתוח!' : `${claw.sparks}/${SPARKS_FOR_NIGHT} ✨`,
    neon: wings.neon ? `${sets.filter((x) => x.whole).length}/${SETS.length} שלמים` : `🔒 ${machines}/${WING_AT.neon} מכונות`,
    gold: wings.gold ? `${gold.filter((x) => x.golden).length} מזהב` : `🔒 ${machines}/${WING_AT.gold} מכונות`,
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
    hello: () => at.speak.current(claw.pulls ? HELLO[Math.floor(Math.random() * HELLO.length)]! : 'המשיכה הראשונה חינם, ובטוח תופסת!'),
    signs: (
      <>
        {SPOTS.map(({ id, box: [x, y, w, h] }) => (
          <button
            key={id}
            className={`hw__spot is-${id} ${(id === 'claw' && freePulls > 0) || (id === 'night' && (ready || nightly)) || (id === 'stage' && event.ready) ? 'is-free' : ''}`}
            style={{ left: x * T * S, top: y * T * S, width: w * T * S, height: h * T * S }}
            onClick={(e) => (e.stopPropagation(), toSpot(id))}
          >
            <span>
              <b>{name[id]}</b>
              <small>{under[id]}</small>
            </span>
          </button>
        ))}
        {[...event.games.map((g, i) => ({ g, x: 3 * T + i * 48, foot: 35 * T + 8 })), ...(wings.gold ? PEDESTALS.gold.flatMap(([x, y], i) => (gold[i] ? [{ g: gold[i]!.game, x: x * T, foot: (y + 1) * T }] : [])) : [])].map(({ g, x, foot: f }) => (
          <i key={`${g}${f}`} className="hw__screen" style={{ left: x * S, top: (f - 56) * S }} aria-hidden="true">
            <GameIcon id={g} size={40} />
          </i>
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
          <button key={d.id} className={(d.id === 'claw' && freePulls > 0) || (d.id === 'stage' && event.ready) ? 'is-free' : ''} onClick={() => toSpot(d.id, true)}>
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
      <Sheet open={night} onClose={() => setNight(false)} label="ליל הזהב">
        <div className="nightly">
          <h2 className="store-sheet__title">🌙 ליל הזהב</h2>
          <p>כל יום שמושכים בו נותן ניצוץ, ועם תפיסה שניים. עם {SPARKS_FOR_NIGHT} ניצוצות האורות כבים והקופסה המוזהבת מחכה: משהו אגדי לדמות שעוד אין לך. הכול כבר אצלך? <Coins n={GOLD_COINS} />. אחרי 3 החמצות המנוף מהודק ובטוח תופס.</p>
          <button className="nightly__box" disabled={!ready} onClick={() => void wallet.openNight().then((ok) => ok && navigate('/arcade/claw'))}>
            <img className="kzk" src={krazyBoxUrl('#ffc21a')} width={104} height={104} alt="" />
            <b>{ready ? 'לכבות את האורות' : 'מה בפנים? רק בלילה ההוא'}</b>
          </button>
          {!ready && <p className="nightly__left">עוד {SPARKS_FOR_NIGHT - claw.sparks} ניצוצות</p>}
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
          </div>
        )}
      </Sheet>
      <Sheet open={sheet === 'league'} onClose={() => setSheet(null)} label="קיר הליגה">
        <div className="evt">
          <h2>{league.at.icon} קיר הליגה</h2>
          <LeagueCard />
          <p>נגיעה בכרטיס מראה את כל הליגות, ומי מהחברים איפה.</p>
        </div>
      </Sheet>
      <Sheet open={sheet === 'stage'} onClose={() => setSheet(null)} label="הבמה">
        {sheet === 'stage' && <StageSheet />}
      </Sheet>
      <Sheet open={sheet === 'gold'} onClose={() => setSheet(null)} label="אגף הזהב">
        {sheet === 'gold' && <GoldSheet />}
      </Sheet>
      <Sheet open={sheet === 'friends'} onClose={() => setSheet(null)} label="פינת החברים">
        <div className="evt">
          <h2>🛋️ פינת החברים</h2>
          {social?.friends.length ? (
            <ul className="evt__friends">
              {[...social.friends].sort((a, b) => Number(b.online) - Number(a.online)).map((f) => (
                <li key={f.id}>
                  <Face avatar={f.avatar} />
                  <span>
                    <bdi>{f.name}</bdi>
                    <small>{f.online ? '🟢 כאן עכשיו' : 'לא כאן כרגע'}</small>
                  </span>
                  <button onClick={() => navigate(`/visit/${f.id}`)}>לבקר</button>
                  <button onClick={() => navigate(`/together?friend=${f.id}`)}>לשחק</button>
                </li>
              ))}
            </ul>
          ) : (
            <>
              <p>בארקייד של חבר מטיילים, ומשחקים על המכונות שלו מול הרפא שלו.</p>
              <button className="k-btn k-btn--primary" onClick={() => navigate('/friends')}>
                להזמין חבר
              </button>
            </>
          )}
        </div>
      </Sheet>
        <Tour open={tour.open} steps={ARCADE_TOUR} onClose={tour.close} />
      </>
    ),
  };
}
