import { trickOf, ROOM_LIGHTS, DECOR, MACHINE_AT, MASTERY, NEONS, noMastery, readKrazyk, krazykAt, ROOM_FLOORS, ROOM_SIGNS, ROOM_WALLS, roomItem, setById, type Finish } from '@krazy/economy';
import { CABINET, cabinet, cabinRoom, formatClock, HALL_TILE as T, krazyk, PIECE, piece, walker, WALKER, type KrazykForm, type PieceId } from '@krazy/ui';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { startRace } from '../app/ghosts';
import { frameHue } from '../app/frames';
import { registry } from '../app/games';
import { buzz } from '../app/haptics';
import { DIFFICULTY_LABEL } from '../app/labels';
import { saveLook as saveMine, SIGN_LONG, useWhole, type RoomCard, type RoomLook } from '../app/room';
import { setRoomSong } from '../app/music';
import { isOpen, SONGS, useWon } from '../app/songs';
import { sfx } from '../app/sound';
import { useForms } from '../app/forms';
import { useAvatar } from '../app/avatar';
import { useWallet } from '../app/wallet';
import { Coins } from '../components/Coin';
import { GameIcon } from '../components/GameIcon';
import { Purse } from '../components/Purse';
import { Sheet } from '../components/Sheet';
import { TabBar } from '../components/TabBar';
import { lookOf } from '../world/AvatarArt';
import { useBuddy } from './Buddy';
import { DollPic } from './DollPic';
import { GoodPic } from './GoodPic';
import { DOLLS_NAME, DollShelf, inOrder } from './Dolls';
import { playAct } from './act';
import { before, behind, moveAt, trickTime } from './tricks';
import type { SpotId } from './hallMap';
import { arrange, BACK, DOOR, doorOf, fits, frontOf, isFlat, roomSolid, sizeOf, widthOf, type Spots } from './roomMap';
import { disco, roomShade } from './roomLight';
import { signatureOf } from './signatures';
import { useArrows } from './useArrows';
import { advance, aim, calm, COLS, feetAt, fit, follow, foot, nearest, path, S, shadow, standing, type Walker, keepSigns } from './walk';
import '../styles/world.css';
import '../styles/room.css';

const FINISHES = { floor: ROOM_FLOORS, wall: ROOM_WALLS, light: ROOM_LIGHTS, sign: ROOM_SIGNS } as const;
type FinishKind = keyof typeof FINISHES;
/** Where in the look each of them is kept. */
const KEY: Readonly<Record<FinishKind, 'floor' | 'wall' | 'light' | 'frame'>> = { floor: 'floor', wall: 'wall', light: 'light', sign: 'frame' };
type Tab = 'things' | 'song' | FinishKind;
const TABS: readonly (readonly [Tab, string])[] = [['things', 'רהיטים'], ['floor', 'רצפה'], ['wall', 'קיר'], ['light', 'תאורה'], ['sign', 'שלט'], ['song', 'שיר']];
const SPEED = 7.5, RUN = 13;
const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n));
export interface Goal { machine?: string; dolls?: boolean; out?: boolean; spot?: SpotId; run?: boolean }
type Tile = readonly [number, number];

/** Where the player stood when a machine or a game took them away: there they come back to, once. */
let stood: Tile | null = null;
export const takeStood = (): Tile | null => {
  const was = stood;
  stood = null;
  return was;
};
/** What walks and what is seen: the same for the hall and for the part under it. */
export function useWorld(start: Tile) {
  const me = useRef<Walker>(standing(...start)), pal = useRef<Walker>(standing(start[0] - 1, start[1]));
  const view = useRef<HTMLDivElement>(null), stage = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), world = useRef<HTMLDivElement>(null);
  const cam = useRef<{ x: number; y: number } | null>(null), leaving = useRef(false);
  const walk = useRef<(to: Tile, goal: Goal) => void>(() => undefined), speak = useRef<(line: string) => void>(() => undefined);
  const stay = () => void (stood = [Math.round(me.current.x), Math.round(me.current.y)]);
  return { me, pal, view, stage, canvas, world, cam, leaving, walk, speak, stay };
}
export type World = ReturnType<typeof useWorld>;
/** The hall over one's own part, for whoever's arcade it is. */
export interface HallPart {
  readonly rows: number;
  readonly light: string;
  readonly solid: Uint8Array;
  readonly floor: HTMLCanvasElement;
  draw(x: { g: CanvasRenderingContext2D; list: { foot: number; draw(): void }[]; cx: number; cy: number; W: number; H: number; now: number; dt: number; solid: Uint8Array }): void;
  arrive(id: SpotId): void;
  by(at: Tile): void;
  hello(): void;
  readonly signs: React.ReactNode;
  dock(toMine: () => void): React.ReactNode;
  readonly sheets: React.ReactNode;
}

/**
 * An arcade: a machine with a cup for every game one is good at, the dolls, and what was put in it.
 * One's own has the hall above it, on the same floor. A friend's is this part alone.
 */
export function RoomView({ room, mine, onMachine, hall, world: given, roof = false, save: saveLook = saveMine }: { room: RoomCard; mine: boolean; /** The penthouse, which keeps a look of its own. */ roof?: boolean; save?(change: Partial<RoomLook>): void; /** What a visitor may do at a machine. */ onMachine?: (game: string) => React.ReactNode; hall?: HallPart; world?: World }) {
  const navigate = useNavigate();
  const wallet = useWallet(), buddy = useBuddy(), forms = useForms();
  const { look } = room, whole = useWhole();
  const size = useMemo(() => sizeOf(room.machines.length), [room.machines.length]);
  const ids = useMemo(() => [...room.machines.map((m) => `m:${m.game}`), ...room.decor.filter((d) => !look.stored.includes(d)).map((d) => `d:${d}`)], [room.machines, room.decor, look.stored]);
  const at = useMemo(() => arrange(size, ids, look.at), [size, ids, look.at]);
  /** How far down the hall pushes this part; the places in it are counted from its own back wall. */
  const down0 = hall?.rows ?? 0, above = hall?.solid;
  const solid = useMemo(() => {
    const own = roomSolid(size, at);
    if (!above) return own;
    const all = new Uint8Array(above.length + own.length);
    all.set(above), all.set(own, above.length);
    return all;
  }, [size, at, above]);
  const dolls = useMemo(() => inOrder(room.dolls, look.order), [room.dolls, look.order]);

  // Its shelf has an address of its own, so the profile can lead straight to it.
  const [params] = useSearchParams(), won = useWon();
  const [open, setOpen] = useState<Goal | null>(() => (mine && params.has('dolls') ? { dolls: true } : null));
  const [edit, setEdit] = useState(false), [held, setHeld] = useState<string | null>(null), [tab, setTab] = useState<Tab>('things');
  const [note, setNote] = useState(''), [soon, setSoon] = useState(false);
  const noteTimer = useRef(0);
  const tell = (text: string) => {
    setNote(text);
    window.clearTimeout(noteTimer.current);
    noteTimer.current = window.setTimeout(() => setNote(''), 2_600);
  };
  useEffect(() => () => window.clearTimeout(noteTimer.current), []);

  const door = doorOf(size), alone = useWorld([door[0], door[1] + 1]), here = given ?? alone;
  const { me, pal, view, stage, canvas, world, cam } = here, goal = useRef<Goal>({});
  /** Which part one walks in now: the bar under the picture is for it. */
  const [inMine, setInMine] = useState(() => me.current.y >= down0), wasMine = useRef(inMine);
  const [say, setSay] = useState(''), bubble = useRef<HTMLParagraphElement>(null), sayTimer = useRef(0), cheer = useRef(0), trick = useRef(0);
  here.speak.current = (line) => {
    setSay(line);
    cheer.current = performance.now() + 900;
    window.clearTimeout(sayTimer.current);
    sayTimer.current = window.setTimeout(() => setSay(''), 3_200);
  };
  useEffect(() => () => window.clearTimeout(sayTimer.current), []);
  /** A few of the closest Krazyks live here too. */
  const family = useMemo(() => {
    if (!mine) return [];
    const out = [...wallet.points].filter(([key, n]) => n > 0 && wallet.shelf.count.has(key) && key !== `${buddy?.series}:${buddy?.i}`).sort((a, b) => b[1] - a[1]).slice(0, 4);
    return out.map(([key]) => key);
  }, [mine, wallet.points, wallet.shelf.count, buddy]);
  const pets = useRef(new Map<string, Walker & { rest: number }>());
  useEffect(() => {
    for (const key of pets.current.keys()) if (!family.includes(key)) pets.current.delete(key);
    family.forEach((key, i) => {
      const spot = nearest(solid, size.x0 + 3 + i * 3, down0 + size.rows - 4);
      if (!pets.current.has(key) && spot) pets.current.set(key, { ...standing(...spot), rest: 1 + i });
    });
    // Whatever was moved on top of someone sends them aside.
    for (const w of [me.current, pal.current, ...pets.current.values()]) {
      const spot = nearest(solid, Math.round(w.x), Math.round(w.y));
      if (spot && (spot[0] !== Math.round(w.x) || spot[1] !== Math.round(w.y))) ([w.x, w.y] = spot), (w.way = []);
    }
  }, [family, solid, size, down0, me, pal]);

  const arrive = () => {
    const g = goal.current;
    goal.current = {};
    if (g.spot) return hall?.arrive(g.spot);
    if (!g.machine && !g.dolls && !g.out) return;
    me.current.look = g.out ? undefined : 'back';
    if (g.out) return navigate(roof ? '/arcade' : '/friends');
    sfx.tap();
    buzz(8);
    setOpen(g);
  };
  const walk = (to: Tile, g: Goal) => {
    if (here.leaving.current) return;
    const w = me.current, same = JSON.stringify(g) !== '{}' && JSON.stringify(g) === JSON.stringify(goal.current);
    goal.current = g;
    if ((same && w.way.length) || calm()) {
      [w.x, w.y] = to;
      w.way = [];
      return arrive();
    }
    const from = w.way[0] ?? ([Math.round(w.x), Math.round(w.y)] as const), way = path(solid, from, to);
    if (!way.length && !w.way.length) return arrive();
    w.way = [...(w.way[0] ? [w.way[0]] : []), ...way];
  };
  here.walk.current = walk;
  const toMine = () => walk([door[0], down0 + door[1] + 2], { run: true }), toHall = () => (roof ? navigate('/arcade') : walk([door[0], down0 - 4], { run: true }));
  /** The companion's own trick, and everybody near sees it. */
  const perform = (from: { x: number; y: number }) => {
    const key = `${buddy!.series}:${buddy!.i}`;
    trick.current = performance.now();
    here.speak.current(signatureOf(key).tap);
    sfx.voice(key, true, buddy!.form);
    playAct(buddy!.series, buddy!.i, from, buddy!.form);
  };
  /** A place in this part, as one of the whole floor. */
  const low = ([x, y]: Tile): Tile => [x, y + down0];
  useArrows(me, solid, (to) => walk(to, {}), ([x, Y]) => {
    const y = Y - down0;
    if (y < 0) return hall?.by([x, Y]);
    const near = Object.entries(at).filter(([id]) => id.startsWith('m:')).map(([id, p]) => ({ id, p, d: Math.hypot(frontOf(p)[0] + 0.5 - x, frontOf(p)[1] - y) })).sort((a, b) => a.d - b.d)[0];
    if (near && near.d < 2.6) walk(low(frontOf(near.p)), { machine: near.id.slice(2) });
  }, edit);
  const tileOf = (e: React.MouseEvent): Tile | null => {
    const box = view.current!.getBoundingClientRect(), c = cam.current;
    return c && [Math.floor(((e.clientX - box.left) / S + c.x) / T), Math.floor(((e.clientY - box.top) / S + c.y) / T) - down0];
  };
  const thingAt = (t: readonly [number, number]) =>
    Object.entries(at)
      .filter(([id, [x, y]]) => t[0] >= x && t[0] < x + widthOf(id) && t[1] <= y + (isFlat(id) ? 1 : 0) && t[1] > y - (id.startsWith('m:') ? 4 : 2))
      .sort((a, b) => Number(isFlat(a[0])) - Number(isFlat(b[0])) || b[1][1] - a[1][1])[0]?.[0];

  /* ---------- by dragging ---------- */
  /** What the finger holds and the tile it is over; an empty id moves the view instead. */
  const drag = useRef<{ id: string; dx: number; dy: number; to: readonly [number, number]; ok: boolean; swap: string | null; x: number; y: number; moved: boolean } | null>(null);
  /** The view while rearranging: it no longer follows the player. */
  const gaze = useRef({ x: 0, y: 0 }), dragged = useRef(false);
  const show = (id: string) => {
    const spot = at[id];
    if (spot) gaze.current = { x: spot[0], y: spot[1] };
    setHeld(id);
  };
  const down = (e: React.PointerEvent) => {
    const t = edit ? tileOf(e) : null;
    dragged.current = false;
    if (!t) return;
    const id = thingAt(t) ?? '', spot = id ? at[id]! : t;
    drag.current = { id, dx: t[0] - spot[0], dy: t[1] - spot[1], to: spot, ok: true, swap: null, x: e.clientX, y: e.clientY, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  /** One machine dropped on another: they change places. */
  const swapFor = (g: { id: string }, t: readonly [number, number]) => {
    const other = g.id.startsWith('m:') ? thingAt(t) : undefined;
    return other?.startsWith('m:') && other !== g.id ? other : null;
  };
  const move = (e: React.PointerEvent) => {
    const g = drag.current, t = g && tileOf(e);
    if (!g || !t || (!g.moved && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 9)) return;
    if (!g.moved && g.id) sfx.tap(), setHeld(g.id);
    g.moved = dragged.current = true;
    if (g.id) {
      g.to = [t[0] - g.dx, t[1] - g.dy];
      g.swap = fits(size, at, g.id, g.to) ? null : swapFor(g, t);
      g.ok = g.swap !== null || fits(size, at, g.id, g.to);
    } else {
      gaze.current = { x: clamp(gaze.current.x - (e.clientX - g.x) / (T * S), size.x0, size.x0 + size.wide), y: clamp(gaze.current.y - (e.clientY - g.y) / (T * S), 0, size.rows) };
      [g.x, g.y] = [e.clientX, e.clientY];
    }
  };
  const drop = () => {
    const g = drag.current;
    drag.current = null;
    if (!g?.moved || !g.id) return;
    setHeld(null);
    if (!g.ok) return tell('כאן זה חוסם מכונה או את הדרך, אז חזר למקום');
    saveLook({ at: { ...look.at, ...at, ...(g.swap ? { [g.id]: at[g.swap]!, [g.swap]: at[g.id]! } : { [g.id]: g.to }) } as Spots });
    sfx.thud();
    buzz(12);
  };
  const tap = (e: React.MouseEvent) => {
    const t = tileOf(e);
    if (!t) return;
    if (!edit) {
      if (!hall && t[1] < BACK && Math.abs(t[0] + 0.5 - door[0]) < 1.6) return walk([door[0], 2], { out: true });
      const box = view.current!.getBoundingClientRect(), c = cam.current!, [bx, by] = feetAt(pal.current);
      if (buddy && Math.hypot(bx - (e.clientX - box.left) / S - c.x, by - 13 - (e.clientY - box.top) / S - c.y) < 16) return perform({ x: e.clientX, y: e.clientY });
      const to = nearest(solid, ...low(t));
      return to && walk(to, {});
    }
    // Rearranging by taps: whatever is under the finger is picked up, and then put where it is tapped.
    if (dragged.current) return void (dragged.current = false);
    const hit = thingAt(t);
    if (held) {
      const spot = [t[0] - Math.floor((widthOf(held) - 1) / 2), t[1]] as const;
      if (hit === held) return setHeld(null);
      if (fits(size, at, held, spot)) {
        saveLook({ at: { ...look.at, ...at, [held]: spot } as Spots });
        sfx.thud();
        buzz(12);
        return setHeld(null);
      }
      if (hit) return setHeld(hit);
      return tell('כאן זה חוסם מכונה או את הדרך');
    }
    if (hit) sfx.tap(), setHeld(hit);
  };

  /* ---------- every frame ---------- */
  const self = useAvatar(), mineLook = useMemo(() => lookOf(mine ? room.avatar : self), [mine, room.avatar, self]);
  // At a friend's, the friend is there too.
  const host = useMemo(() => (mine ? null : lookOf(room.avatar)), [mine, room.avatar]);
  const floor = useMemo(() => cabinRoom(COLS, size.rows, size.x0, size.wide, BACK, look.floor, look.wall, look.neon), [size, look.floor, look.wall, look.neon]);
  const kind = buddy ? trickOf(buddy.series, buddy.i) : null;
  const shade = useMemo(() => (look.light === 'day' ? null : roomShade(size, at, look.light)), [size, at, look.light]);
  const now_ = { drag, gaze, floor, at, solid, size, held, edit, machines: room.machines, person: mineLook, host, buddy, arrive, forms, hall, down: down0, trick: kind, shade, light: look.light };
  const scene = useRef(now_);
  scene.current = now_;
  useEffect(() => {
    const cv = canvas.current!, v = view.current!, g = cv.getContext('2d');
    if (!g) return;
    let raf = 0, was = performance.now(), W = 0, H = 0, lastSign: HTMLElement | null = null;
    const still = calm(), fitted = () => void ({ W, H } = fit(cv, v));
    fitted();
    const seen = new ResizeObserver(fitted);
    seen.observe(v);
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (!world.current) return;
      const dt = Math.min(0.05, (now - was) / 1000), q = scene.current, w = me.current, p = pal.current;
      was = now;
      if (advance(w, dt, goal.current.run ? RUN : SPEED)) q.arrive();
      const trotting = still ? false : follow(p, w, q.solid, dt, SPEED);
      for (const o of pets.current.values()) {
        advance(o, dt, 1.7);
        if (still || o.way.length || (o.rest -= dt) > 0) continue;
        o.rest = 2 + Math.random() * 6;
        const to = nearest(q.solid, Math.round(o.x + (Math.random() - 0.5) * 9), Math.round(o.y + (Math.random() - 0.5) * 7));
        if (to && to[1] >= q.down + BACK) o.way = [...path(q.solid, [Math.round(o.x), Math.round(o.y)], to)];
      }
      const [px, py] = feetAt(w), c = (cam.current = aim(cam.current, q.edit ? { ...w, x: q.gaze.current.x, y: q.gaze.current.y + q.down } : w, { W, H }, q.down + q.size.rows, dt)), cx = Math.round(c.x), cw = Math.round(c.y), cy = cw - q.down * T;
      if (world.current) keepSigns(world.current.querySelectorAll<HTMLElement>('.rm__machine small'), cx, W);
      g.fillStyle = '#0b0626';
      g.fillRect(0, 0, W, H);
      g.drawImage(q.floor, -cx, -cy);
      if (q.hall) g.drawImage(q.hall.floor, -cx, -cw);
      const mineNow = w.y >= q.down - 0.5;
      if (mineNow !== wasMine.current) setInMine((wasMine.current = mineNow));
      const blink = (Math.floor(now / 460) % 2) as 0 | 1, list: { foot: number; draw(): void }[] = [];
      const carried = q.drag.current?.moved && q.drag.current.id ? q.drag.current : null;
      if (carried) {
        // Held against the edge, the view goes on that way.
        const X = ((carried.to[0] + 0.5) * T - c.x) / W, Y = ((carried.to[1] + 0.5) * T - cy) / H, go = dt * 7;
        q.gaze.current = { x: clamp(q.gaze.current.x + (X < 0.16 ? -go : X > 0.84 ? go : 0), q.size.x0, q.size.x0 + q.size.wide), y: clamp(q.gaze.current.y + (Y < 0.16 ? -go : Y > 0.84 ? go : 0), 0, q.size.rows) };
      }
      // The picture and the name on a machine go with it.
      const sign = carried?.id.startsWith('m:') ? world.current!.querySelector<HTMLElement>(`[data-game="${carried.id.slice(2)}"]`) : null, home0 = carried && q.at[carried.id];
      if (lastSign && lastSign !== sign) lastSign.style.translate = '';
      if (sign && home0) sign.style.translate = `${(carried!.to[0] - home0[0]) * T * S}px ${(carried!.to[1] - home0[1]) * T * S}px`;
      lastSign = sign;
      for (const [id, home] of Object.entries(q.at)) {
        const lifted = carried?.id === id ? carried : null, [x, y] = lifted ? lifted.to : home;
        const flat = isFlat(id), key = id.slice(2), up = q.held === id ? 5 + Math.round(Math.sin(now / 160) * 2) : 0;
        const m = id.startsWith('m:') ? q.machines.find((n) => n.game === key) : null;
        const pic = m ? cabinet(frameHue(key), m.gold ? 5 : m.rank, blink) : piece(key as PieceId, blink), h = m ? CABINET.h : PIECE[key as PieceId].h, wide = m ? CABINET.w : PIECE[key as PieceId].w;
        const X = x * T + Math.round((widthOf(id) * T - wide) / 2) - cx, Y = (y + 1) * T - h + (flat ? 12 : 0) - cy;
        if (X > W || X + wide < 0 || Y > H || Y + h < 0) continue;
        list.push({
          foot: flat ? -1 : (y + 1 + q.down) * T - 1,
          draw: () => {
            if (q.held === id) (g.fillStyle = !lifted ? 'rgba(255,210,63,.45)' : lifted.ok ? 'rgba(95,211,141,.6)' : 'rgba(255,60,80,.6)'), g.fillRect(x * T - cx, y * T - cy, widthOf(id) * T, T);
            g.drawImage(pic, X, Y - up);
          },
        });
      }
      list.push({ foot: py, draw: () => (shadow(g, px - cx, py - cw, 9), g.drawImage(walker(q.person, { ...(w.look ? { look: w.look } : {}), foot: foot(w) }, now < cheer.current), px - WALKER.cx - cx, py - WALKER.h - cw - (foot(w) ? 1 : 0))) });
      if (q.host) {
        const spot = nearest(q.solid, doorOf(q.size)[0] + 2, doorOf(q.size)[1] + 1);
        if (spot) {
          const [x, y] = feetAt({ x: spot[0], y: spot[1] });
          list.push({ foot: y, draw: () => (shadow(g, x - cx, y - cy, 9), g.drawImage(walker(q.host!, { foot: 0 }, now % 4000 < 900), x - WALKER.cx - cx, y - WALKER.h - cy)) });
        }
      }
      const little = (who: Walker, k: { series: string; i: number }, how: '' | 'shine', moving: boolean, form: KrazykForm) => {
        const [x, y] = feetAt(who), hop = still ? 0 : Math.abs(Math.sin(who.gone * 3)) * (moving ? 4 : 0);
        list.push({ foot: y - 0.5, draw: () => (shadow(g, x - cx, y - cw, 7), g.drawImage(krazyk(krazykAt(k.series, k.i), how, (now + x * 31) % 4100 < 130 ? 'blink' : '', form), x - 14 - cx, Math.round(y - 27 - hop) - cw)) });
      };
      const t = now - trick.current;
      if (q.buddy && trick.current && t < trickTime(q.trick!)) {
        const [x, y] = feetAt(p), [mx, my] = moveAt(q.trick!, t), b = q.buddy;
        list.push({ foot: y - 0.5, draw: () => (shadow(g, x - cx, y - cw, 7), behind(g, q.trick!, t, x - cx, y - cw), g.drawImage(krazyk(krazykAt(b.series, b.i), b.how, 'happy', b.form), x - 14 - cx + mx, Math.round(y - 27) - cw + my), before(g, q.trick!, t, x - cx, y - cw)) });
      } else if (q.buddy) little(p, q.buddy, q.buddy.how, trotting, q.buddy.form);
      if (q.hall && cw < q.down * T) q.hall.draw({ g, list, cx, cy: cw, W, H, now, dt, solid: q.solid });
      for (const [key, o] of pets.current) little(o, readKrazyk(key)!, shiny.current.has(key) ? 'shine' : '', o.way.length > 0, q.forms(key));
      list.sort((a, b) => a.foot - b.foot).forEach((t) => t.draw());
      if (q.shade && !q.edit) g.drawImage(q.shade, -cx, -cy);
      if (q.light === 'disco' && !q.edit) disco(g, q.size, now, cx, cy, W, H, still);
      if (bubble.current) bubble.current.style.transform = `translate(-50%, -100%) translate(${(cx + Math.max(56, Math.min(W - 56, px - cx))) * S}px, ${(py - 44) * S}px)`;
      if (q.edit) {
        g.fillStyle = 'rgba(255,255,255,.1)';
        for (let x = q.size.x0; x <= q.size.x0 + q.size.wide; x++) g.fillRect(x * T - cx, BACK * T - cy, 1, (q.size.rows - 1 - BACK) * T);
        for (let y = BACK; y < q.size.rows; y++) g.fillRect(q.size.x0 * T - cx, y * T - cy, q.size.wide * T, 1);
      }
      world.current.style.transform = `translate3d(${-cx * S}px, ${-cw * S}px, 0)`;
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      seen.disconnect();
    };
    // Everything that changes is read through `scene`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const shiny = useRef(wallet.shelf.shining);
  shiny.current = wallet.shelf.shining;

  const chosen = open?.machine ? room.machines.find((m) => m.game === open.machine) : null;
  /** Nothing is bought by one tap: what it is, its price and what is left are said first. */
  const [ask, setAsk] = useState<{ kind: 'item' | FinishKind; id: string; name: string; price: number } | null>(null);
  const buy = async () => {
    if (!ask || !(await wallet.buyOnce(roomItem(ask.kind, ask.id), ask.price)).ok) return setAsk(null);
    sfx.reveal('rare');
    if (ask.kind !== 'item') saveLook({ [KEY[ask.kind]]: ask.id });
    else {
      // Its place is settled now, so what is bought next does not move it, and the view goes to it.
      const id = `d:${ask.id}`, all = arrange(size, [...ids.filter((x) => x !== id), id], { ...look.at, ...at });
      saveLook({ at: { ...look.at, ...all } as Spots });
      if (all[id]) gaze.current = { x: all[id][0] + widthOf(id) / 2, y: all[id][1] };
      setHeld(id);
      tell(`${ask.name} בחדר. גוררים למקום שרוצים`);
    }
    setAsk(null);
  };
  const owns = (kind: FinishKind, f: Finish) => f.price === 0 || wallet.purchases.some((p) => p.itemId === roomItem(kind, f.id));
  const finishes = (kind: FinishKind, all: readonly Finish[]) =>
    all.filter((f) => !f.set || whole.includes(f.set)).map((f) => {
      const mineToo = owns(kind, f), on = look[KEY[kind]] === f.id;
      return (
        <button key={f.id} aria-pressed={on} onClick={() => (mineToo ? saveLook({ [KEY[kind]]: f.id }) : setAsk({ kind, ...f }))}>
          {kind === 'sign' ? <GoodPic g={{ kind, id: f.id }} size={54} /> : <i className={`swatch is-${f.id}`} style={f.set ? { background: `radial-gradient(${setById(f.set)!.color}, #0b0626 75%)` } : undefined} aria-hidden="true" />}
          <b>{f.name}</b>
          <small>{on ? '✓' : mineToo ? 'שלך' : <Coins n={f.price} size={12} />}</small>
        </button>
      );
    });
  // The song of an arcade is heard in it: by its owner, and by whoever visits.
  useEffect(() => {
    setRoomSong(inMine || !mine ? look.song || null : null);
    return () => setRoomSong(null);
  }, [inMine, mine, look.song]);
  const signTo = DOOR[0] - 0.6, dollsFrom = DOOR[1] + 1.6;
  return (
    <div className={`page page--tabs rm ${hall ? `hall is-${hall.light}` : ''}`}>
      <header className="hall__top">
        <h1>
          <span>{roof ? 'הפנטהאוז' : mine ? 'ארקייד' : `הארקייד של ${room.name || 'חבר'}`}</span>
        </h1>
        <span className="head-end">
          <Purse />
        </span>
      </header>

      <div ref={view} className={`hw ${edit ? 'is-edit' : ''}`} onClick={tap} onPointerDown={down} onPointerMove={move} onPointerUp={drop} onPointerCancel={() => ((drag.current = null), setHeld(null))}>
        <div ref={stage} className="hw__stage">
          <canvas ref={canvas} aria-hidden="true" />
          <div ref={world} className="hw__world" style={{ width: COLS * T * S, height: (down0 + size.rows) * T * S }}>
            {!edit && hall?.signs}
            <div className="rm__area" style={{ top: down0 * T * S }}>
              <b className={`rm__neon ${(look.sign || room.name).length > 8 ? 'is-long' : ''} ${look.frame !== 'plain' ? 'is-framed' : ''}`} dir="auto" style={{ left: (size.x0 + 0.4) * T * S, width: (signTo - size.x0 - 0.4) * T * S, '--neon': look.neon } as React.CSSProperties}>
                {look.frame !== 'plain' ? (
                  <span className={`sign is-sign-${look.frame}`}>
                    <i aria-hidden="true">{setById(look.frame)?.icon}</i>
                    {look.sign || room.name || 'KRAZY'}
                  </span>
                ) : (
                  look.sign || room.name || 'KRAZY'
                )}
              </b>
              <button className="rm__dolls" style={{ left: dollsFrom * T * S, width: (size.x0 + size.wide - 0.4 - dollsFrom) * T * S }} onClick={(e) => (e.stopPropagation(), !edit && setOpen({ dolls: true }))} aria-label={`${DOLLS_NAME}, ${dolls.length} בובות`}>
                <span>
                  {dolls.slice(0, size.wide > 16 ? 7 : 4).map((d) => (
                    <DollPic key={d.id} d={d} size={36} />
                  ))}
                  {!dolls.length && <small>{mine ? `${DOLLS_NAME}: לראות מה אפשר להשיג` : DOLLS_NAME}</small>}
                </span>
              </button>
              {room.machines.map((m) => {
                const spot = at[`m:${m.game}`];
                if (!spot) return null;
                const [x, y] = spot, up = held === `m:${m.game}` ? 12 : 0;
                return (
                  <button key={m.game} data-game={m.game} className="rm__machine" style={{ left: x * T * S, top: ((y + 1) * T - 56) * S - up, pointerEvents: edit ? 'none' : undefined }} onClick={(e) => (e.stopPropagation(), walk(low(frontOf(spot)), { machine: m.game }))} aria-label={`${registry.get(m.game).meta.name}, גביע ${MASTERY[m.rank - 1]!.name}`}>
                    <GameIcon id={m.game} size={40} />
                    <small>{registry.get(m.game).meta.name}</small>
                  </button>
                );
              })}
            </div>
            <p ref={bubble} className={`hw__say ${say ? 'is-on' : ''}`} role="status">
              {say}
            </p>
          </div>
        </div>
        {hall && !edit && (
          <button className="hw__me" aria-label="להגיד שלום" onClick={(e) => (e.stopPropagation(), sfx.tap(), hall.hello())}>
            👋
          </button>
        )}
        {!room.machines.length && !edit && inMine && (
          <div className="rm__first">
            <b>{roof ? 'כאן עומדות המכונות הכי טובות' : mine ? 'המכונה הראשונה שלך קרובה' : 'עוד אין כאן מכונות'}</b>
            <small>{roof ? 'מי שמגיעה לדרגת זהב ומעלה עולה לפנטהאוז' : mine ? `כל משחק שאוספים בו ${MACHINE_AT} ⭐ מקבל כאן מכונה עם גביע` : ''}</small>
          </div>
        )}
        {note && <p className="rm__note" role="status">{note}</p>}
      </div>

      {!mine ? null : edit ? (
        <section className="rm__edit">
          <header>
            {held ? (
              <>
                <b>{held.startsWith('m:') ? registry.get(held.slice(2)).meta.name : DECOR.find((d) => `d:${d.id}` === held)?.name}: לאן?</b>
                {held.startsWith('d:') && <button onClick={() => (saveLook({ stored: [...look.stored, held.slice(2)] }), setHeld(null))}>לאחסן</button>}
              </>
            ) : (
              TABS.map(([id, name]) => (
                <button key={id} aria-pressed={tab === id} onClick={() => setTab(id)}>
                  {name}
                </button>
              ))
            )}
            <button className="is-done" aria-label="סיימתי" onClick={() => (setEdit(false), setHeld(null))}>
              ✓
            </button>
          </header>
          <div className="rm__goods">
            {tab === 'things' ? (
              DECOR.map((d) => {
                const own = room.decor.includes(d.id), out = own && !look.stored.includes(d.id);
                return (
                  <button key={d.id} aria-pressed={out} onClick={() => (out ? show(`d:${d.id}`) : own ? saveLook({ stored: look.stored.filter((x) => x !== d.id) }) : setAsk({ kind: 'item', ...d }))}>
                    <Thing id={d.id as PieceId} />
                    <b>{d.name}</b>
                    <small>{out ? 'להזיז' : own ? 'להוציא' : <Coins n={d.price} size={12} />}</small>
                  </button>
                );
              })
            ) : tab === 'sign' ? (
              <>
                <label className="rm__sign">
                  <small>מה כתוב על השלט</small>
                  <input value={look.sign} maxLength={SIGN_LONG} placeholder={room.name || 'KRAZY'} dir="auto" onChange={(e) => saveLook({ sign: e.target.value })} />
                </label>
                {finishes('sign', ROOM_SIGNS)}
                {NEONS.map((c) => (
                  <button key={c} className="is-small" aria-pressed={look.neon === c} onClick={() => saveLook({ neon: c })} aria-label="צבע ניאון">
                    <i className="swatch" style={{ background: c }} aria-hidden="true" />
                    <small>{look.neon === c ? '✓' : 'חינם'}</small>
                  </button>
                ))}
              </>
            ) : tab === 'song' ? (
              [{ id: '', name: 'השיר הרגיל', icon: '🔈' }, ...SONGS.filter((x) => isOpen(x, won))].map((x) => (
                <button key={x.id} aria-pressed={look.song === x.id} onClick={() => saveLook({ song: x.id })}>
                  <i className="rm__song" aria-hidden="true">{x.icon}</i>
                  <b>{x.name}</b>
                  <small>{look.song === x.id ? '✓' : 'לנגן כאן'}</small>
                </button>
              ))
            ) : (
              finishes(tab, FINISHES[tab])
            )}
          </div>
        </section>
      ) : inMine || !hall ? (
        <nav className="rm__bar is-icons" aria-label="בארקייד שלי">
          <button className="is-main" onClick={() => ((gaze.current = { x: me.current.x, y: Math.max(0, me.current.y - down0) }), setEdit(true), tell('גוררים כל דבר למקום חדש'))}>
            <span aria-hidden="true">🛠️</span>
            לעצב
          </button>
          <button onClick={() => setOpen({ dolls: true })} aria-label={DOLLS_NAME}>
            <span aria-hidden="true">🏅</span>
            בובות
          </button>
          <button onClick={() => setSoon(true)} aria-label="המכונות הבאות">
            <span aria-hidden="true">🕹️</span>
            <bdi dir="ltr">{room.machines.length}/{registry.list().length}</bdi>
          </button>
          <button onClick={toHall}>
            <span aria-hidden="true">{roof ? '🛗' : '⬆️'}</span>
            לאולם
          </button>
        </nav>
      ) : (
        hall.dock(toMine)
      )}

      <Sheet open={open !== null} onClose={() => setOpen(null)} label={open?.dolls ? DOLLS_NAME : 'מכונה'}>
        {open?.dolls && <DollShelf room={room} mine={mine} />}
        {chosen && (
          <div className="rm__game">
            <h2>
              <GameIcon id={chosen.game} size={34} /> {registry.get(chosen.game).meta.name}
            </h2>
            <Looks game={chosen.game} rank={chosen.rank} gold={chosen.gold === true} />
            <p>
              {chosen.gold ? '🏆 מכונת זהב: כל הרמות, והדרגה הכי גבוהה' : `${MASTERY[chosen.rank - 1]!.icon} גביע ${MASTERY[chosen.rank - 1]!.name}`}
              {mine && MASTERY[chosen.rank] && ` · עוד ${MASTERY[chosen.rank]!.at - chosen.points} ⭐ ל${MASTERY[chosen.rank]!.name}`}
            </p>
            {chosen.best && (
              <p>
                שיא: <bdi dir="ltr">{formatClock(chosen.best.ms)}</bdi> ברמת {DIFFICULTY_LABEL[chosen.best.d as 1]}
              </p>
            )}
            {onMachine?.(chosen.game) ?? (
              <>
                <button className="k-btn k-btn--primary" onClick={() => (here.stay(), navigate(`/stages/${chosen.game}`))}>
                  לשחק
                </button>
                {chosen.best && (
                  <button
                    className="k-btn k-btn--secondary"
                    onClick={() => {
                      const b = chosen.best!;
                      startRace({ game: chosen.game, d: b.d, ms: b.ms, p: b.p ?? [[100, 100]], who: 'השיא שלי', mine: true });
                      here.stay();
                      navigate(`/play/${chosen.game}?d=${b.d}`);
                    }}
                  >
                    👻 מול הרפא של השיא שלי
                  </button>
                )}
              </>
            )}
          </div>
        )}
      </Sheet>
      <Sheet open={ask !== null} onClose={() => setAsk(null)} label="קנייה לארקייד">
        {ask && (
          <div className="rm__buy">
            {ask.kind === 'item' ? <Thing id={ask.id as PieceId} big /> : ask.kind === 'sign' ? <GoodPic g={{ kind: 'sign', id: ask.id }} size={120} /> : <i className={`swatch is-${ask.id}`} aria-hidden="true" />}
            <h2>{ask.name}</h2>
            <p>
              <Coins n={ask.price} size={18} />
              <small>{wallet.coins >= ask.price ? 'יישארו לך' : 'חסרים לך'} <Coins n={Math.abs(wallet.coins - ask.price)} size={13} /></small>
            </p>
            <button className="k-btn k-btn--primary" disabled={wallet.coins < ask.price} onClick={() => void buy()}>
              לקנות
            </button>
            <button className="k-btn k-btn--secondary" onClick={() => setAsk(null)}>
              לא עכשיו
            </button>
          </div>
        )}
      </Sheet>
      <Sheet open={soon} onClose={() => setSoon(false)} label="המכונות הבאות">
        <Soon onOpen={(g) => navigate(`/stages/${g}`)} />
      </Sheet>
      {hall?.sheets}
      <TabBar />
    </div>
  );
}

/** The machine as it looks now, and at the ranks still ahead. */
function Looks({ game, rank, gold }: { game: string; rank: number; gold: boolean }) {
  const all = useMemo(() => MASTERY.map((_, i) => cabinet(frameHue(game), gold && i + 1 === rank ? 5 : i + 1).toDataURL()), [game, gold, rank]);
  return (
    <div className="rm__looks" role="img" aria-label="איך המכונה נראית בכל דרגה">
      {MASTERY.map((m, i) => (
        <span key={m.id} className={i + 1 === rank ? 'is-now' : i + 1 > rank ? 'is-far' : ''}>
          <img className="kzk" src={all[i]} width={i + 1 === rank ? 64 : 45} height={i + 1 === rank ? 144 : 101} alt="" />
          {m.name}
        </span>
      ))}
    </div>
  );
}
function Thing({ id, big }: { id: PieceId; big?: boolean }) {
  const src = useMemo(() => piece(id).toDataURL(), [id]), { w, h } = PIECE[id], k = big ? 3 : Math.min(1.5, 46 / h, 60 / w);
  return <img className="kzk" src={src} width={w * k} height={h * k} alt="" />;
}
/** Games without a machine yet, the nearest first. */
function Soon({ onOpen }: { onOpen(game: string): void }) {
  const { mastery } = useWallet();
  const left = registry.list().map((g) => ({ g, m: mastery.get(g.meta.id) ?? noMastery })).filter(({ m }) => m.rank === 0).sort((a, b) => b.m.points - a.m.points);
  return (
    <div className="rm__soon">
      <h2>{left.length ? 'המכונות הבאות' : 'כל המכונות אצלך! 👑'}</h2>
      {left.length > 0 && <p>כל משחק עם {MACHINE_AT} ⭐ מקבל מכונה. פתרון ברמה קשה נותן יותר.</p>}
      <div>
        {left.map(({ g, m }) => (
          <button key={g.meta.id} onClick={() => onOpen(g.meta.id)}>
            <GameIcon id={g.meta.id} size={36} />
            <b>{g.meta.name}</b>
            <i>
              <i style={{ width: `${Math.min(100, (m.points / MACHINE_AT) * 100)}%` }} />
            </i>
            <small dir="ltr">
              {m.points}/{MACHINE_AT}
            </small>
          </button>
        ))}
      </div>
    </div>
  );
}
