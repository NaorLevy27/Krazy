import { bondAt, CAMP_GAMES, cravers, favourite, krazykAt, mealsOn, readKrazyk, SECOND_AT, secondTrick, SHOWS, talentOf, trickOf, type KMood, type KTrick, type SnackId } from '@krazy/economy';
import { localDay } from '@krazy/game-sdk';
import { BIT, bit, gardenFloor, HALL_TILE as T, IconBack, krazyk, plant, PLANT, walker, WALKER, type KrazykFace, type KrazykForm, type PlantId } from '@krazy/ui';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useForms } from '../app/forms';
import { useAvatar } from '../app/avatar';
import { leaveSnack, leftToday, useCampKept, type CampOne } from '../app/camp';
import { buzz } from '../app/haptics';
import { sfx } from '../app/sound';
import { ALL_KRAZYKS, useWallet, type Catch } from '../app/wallet';
import { NeedsNet } from '../components/Net';
import { Purse } from '../components/Purse';
import { Sheet } from '../components/Sheet';
import { TabBar } from '../components/TabBar';
import { useOnline } from '../online/account';
import { Face } from '../online/faces';
import { iso } from '../online/names';
import { useFriendRoom } from '../online/rooms';
import { lookOf } from '../world/AvatarArt';
import { useBuddy } from './Buddy';
import { Fun, useEarn, type FunId } from './Fun';
import { painted } from './playScene';
import { signatureOf } from './signatures';
import { AT_HOME, FETCHED, LOVED, YUM } from './gardenLines';
import { gardenSolid, ground, GROWS, homes, PLACES, placeById, ROWS, type PlaceId } from './gardenMap';
import { GardenPanel } from './GardenPanel';
import { before, behind, faceAt, moveAt, spreads, trickTime } from './gardenTricks';
import { SOUND } from './Performer';
import { Reveal } from './Reveal';
import { Card } from './Shelf';
import { advance, aim, calm, COLS, feetAt, fit, follow, foot, free, keepSigns, nearest, path, S, shadow, standing, type Walker } from './walk';
import '../styles/world.css';
import '../styles/garden.css';
import '../styles/camp.css';

const SPEED = 7.5, STROLL = 1.7, TROT = 5, DASH = 6.4;
/** Milliseconds: a meal, and the flight of the ball. */
const EATS = 1_900, FLIES = 750;
/** What each does when nobody asks, by its temper. */
const IDLE: Readonly<Record<KMood, KTrick>> = { hyper: 'dance', sleepy: 'doze', grumpy: 'sneeze', shy: 'hop', proud: 'king', hungry: 'look', dreamy: 'bubbles', prankster: 'hop', brainy: 'look' };
const one = <X,>(list: readonly X[]) => list[Math.floor(Math.random() * list.length)]!;
const HELLO = ['כולם פה! מי ראשון לחיבוק?', 'איזה יופי של אוויר', 'מישהו אכל את הפרחים?', 'הם זוכרים אותי!'];
/** Where the player went from here: back from the shelf, they stand by it. */
let last: PlaceId | null = null;

interface Resident extends Walker {
  rest: number;
  /** Happy until then, by the frame's clock. */
  glad: number;
  /** Hurrying to the player who called. */
  called: boolean;
  /** The trick it is doing. */
  act: { readonly kind: KTrick; readonly at: number } | null;
  meal: { readonly snack: SnackId; readonly at: number; readonly loved: boolean } | null;
  /** After the ball. */
  chase: boolean;
}
interface Ball {
  x: number;
  y: number;
  readonly from: readonly [number, number];
  readonly at: number;
  /** Who has it. */
  by: string | null;
}
/** Where the caught Krazyks live. One walks among them, stops by one to talk, and the shelf with everyone stands at the end of the path. */
export function Garden() {
  return <GardenView host={null} />;
}
interface Host {
  readonly id: string;
  readonly name: string;
  readonly avatar: ReturnType<typeof useAvatar>;
  readonly all: readonly CampOne[];
}
/** The same garden at a friend's: theirs are in it, and mine comes along to meet them. */
export function FriendGarden() {
  const { id = '' } = useParams(), navigate = useNavigate(), { social } = useOnline(), friend = social?.friends.find((f) => f.id === id), card = useFriendRoom(id), { ready } = useWallet();
  const host = useMemo((): Host | null => {
    if (!card) return null;
    const buddy = card.avatar.buddy, all: readonly CampOne[] = card.camp?.length ? card.camp : buddy && readKrazyk(buddy) ? [{ key: buddy, form: 0, shine: false }] : [];
    return { id, name: friend?.name ?? card.name, avatar: card.avatar, all };
  }, [card, friend?.name, id]);
  if (host && ready) return <GardenView key={id} host={host} />;
  return (
    <div className="page page--tabs gdn">
      <header className="hall__top">
        <h1>
          <span>הגן של חבר</span>
        </h1>
      </header>
      <NeedsNet what="ביקורים אצל חברים" />
      <p className="fr-empty" role="status">
        {card === undefined ? 'בדרך לגן…' : 'הגן הזה עוד לא נפתח. הוא יופיע אחרי שהאפליקציה תתעדכן בצד השני.'}
      </p>
      <button className="k-btn k-btn--secondary" onClick={() => navigate('/shelf')}>
        לגן שלי
      </button>
      <TabBar />
    </div>
  );
}
const NOBODY: ReadonlyMap<string, number> = new Map(), NONE: readonly never[] = [];
const TOGETHER = ['ביחד זה הכי כיף!', 'עוד פעם! עוד פעם!', 'מצאתי חבר!'];
function GardenView({ host }: { host: Host | null }) {
  const navigate = useNavigate();
  const wallet = useWallet(), { shelf } = wallet, points = host ? NOBODY : wallet.points, finds = host ? NONE : wallet.finds;
  const [params, setParams] = useSearchParams();
  const avatar = useAvatar(), buddy = useBuddy(), own = useForms(), kept = useCampKept(), earn = useEarn(), { social } = useOnline();
  const pal = buddy ? `${buddy.series}:${buddy.i}` : null;
  const mine = useMemo(() => (host ? [...(pal ? [pal] : []), ...host.all.map((o) => o.key).filter((key) => key !== pal)] : [...shelf.count.keys()].filter((key) => readKrazyk(key))), [shelf, host, pal]);
  const forms = useMemo(() => (host ? (key: string) => (key === pal ? own(key) : (host.all.find((o) => o.key === key)?.form ?? 0)) : own), [host, own, pal]);
  const shining = useMemo((): ReadonlySet<string> => (host ? new Set([...host.all.filter((o) => o.shine && o.key !== pal).map((o) => o.key), ...(pal && shelf.shining.has(pal) ? [pal] : [])]) : shelf.shining), [host, shelf.shining, pal]);
  const [menu, setMenu] = useState<'play' | 'visit' | null>(() => (host ? null : params.has('visit') ? 'visit' : params.has('play') ? 'play' : null)), [fun, setFun] = useState<FunId | null>(null);
  const solid = useMemo(gardenSolid, []);
  const [talk, setTalk] = useState<{ key: string | null; line: string } | null>(null);
  const [met, setMet] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [box, setBox] = useState<Catch | null>(null);

  const view = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), world = useRef<HTMLDivElement>(null), bubble = useRef<HTMLParagraphElement>(null);
  const me = useRef<Walker>(host ? standing(12, 27) : last ? standing(...placeById(last).stand) : standing(12, 34));
  const all = useRef(new Map<string, Resident>());
  const cam = useRef<{ x: number; y: number } | null>(null);
  const goal = useRef<{ place?: PlaceId; key?: string }>({});
  const cheer = useRef(0);
  const ball = useRef<Ball | null>(null);
  const found = useMemo(() => new Map(finds.map((f) => [f.key, f])), [finds]);
  /** Who has their favourite on their mind today, until they get something. */
  const wants = useMemo(() => new Set(host ? [] : cravers(localDay(), mine).filter((key) => !mealsOn(wallet.purchases, key, localDay()))), [mine, wallet.purchases, host]);

  // Whoever is new comes in; whoever was given away is gone.
  useEffect(() => {
    const at = homes(solid, mine);
    for (const key of all.current.keys()) if (!at.has(key)) all.current.delete(key);
    mine.forEach((key, i) => {
      if (all.current.has(key)) return;
      // At a friend's they are all about the fountain, close to where one comes in.
      const spot = key === pal ? ([me.current.x - 1, me.current.y] as const) : host ? (nearest(solid, [9, 14, 15, 8][i % 4]!, [25, 25, 22, 22][i % 4]!) ?? at.get(key)!) : at.get(key)!;
      all.current.set(key, { ...standing(...spot), rest: 0.5 + ((i * 0.618) % 1) * 7, glad: 0, called: false, act: null, meal: null, chase: false });
    });
  }, [mine, solid, pal, host]);

  /** Everything that stands, by where its foot is. */
  const things = useMemo(() => {
    const out: { id: PlantId; x: number; foot: number }[] = GROWS.map(([id, x, y]) => ({ id, x: x * T - Math.round((PLANT[id].w - (id === 'bench' ? 2 : 1) * T) / 2), foot: (y + 1) * T - 1 }));
    out.push({ id: 'bookcase', x: 7 * T, foot: 7 * T }, { id: 'fountain', x: 10 * T, foot: 22 * T + 6 }, { id: 'arch', x: 10 * T, foot: 39 * T }, { id: 'easel', x: 18 * T - 4, foot: 10 * T });
    return out;
  }, []);
  const onBoards = useMemo(() => [...mine].reverse().slice(0, 18).map((key) => art(key, shining.has(key), '', forms(key))), [mine, shining, forms]);
  /** The last picture painted hangs on the easel. */
  const hung = useMemo(() => {
    const last_ = host ? undefined : Object.values(kept.art ?? {}).at(-1);
    return last_ ? painted(last_) : null;
  }, [kept.art, host]);

  const timer = useRef(0);
  const speak = (key: string | null, line: string) => {
    setTalk({ key, line });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setTalk(null), 3_200);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const act = (key: string, kind: KTrick, loud = true) => {
    const r = all.current.get(key), now = performance.now();
    if (!r) return;
    r.act = { kind, at: now };
    r.way = [];
    r.rest = 3;
    if (loud) (SOUND[kind] ?? sfx.pop)();
    // Some tricks get everyone near dancing.
    if (loud && spreads(kind)) for (const [k, o] of all.current) if (k !== key && !o.act && !o.meal && !o.chase && Math.hypot(o.x - r.x, o.y - r.y) < 7) (o.act = { kind: 'dance', at: now + Math.random() * 250 }), (o.way = []);
  };
  const greet = (key: string) => {
    const k = readKrazyk(key)!, r = all.current.get(key), find = found.get(key);
    if (!r) return;
    const w = me.current, now = performance.now();
    w.look = Math.abs(r.x - w.x) < 0.4 ? (r.y < w.y ? 'back' : undefined) : r.x < w.x ? 'left' : 'right';
    r.glad = now + 1_800;
    r.rest = 6;
    r.called = false;
    if (!host) setMet(key);
    buzz(8);
    if (find) {
      speak(key, find.coins ? `מצאתי לך ${find.coins} מטבעות!` : `מצאתי לך ${find.tickets} כרטיסים!`);
      sfx.coin();
      cheer.current = now + 900;
      return void wallet.takeFind(find.id);
    }
    speak(key, one(AT_HOME[krazykAt(k.series, k.i).mood]));
    sfx.tap();
  };
  const arrive = () => {
    const { place, key } = goal.current;
    goal.current = {};
    if (key) return greet(key);
    if (!place) return;
    if (!host) last = place;
    if (place === 'case') return navigate(host ? `/shelf/all?friend=${host.id}` : '/shelf/all');
    if (place === 'easel') return setFun({ game: 'draw' });
    last = null;
    if (host) return navigate('/shelf');
    navigate('/arcade');
  };
  const walk = (to: readonly [number, number], for_: { place?: PlaceId; key?: string }) => {
    const w = me.current, same = (for_.key && for_.key === goal.current.key) || (for_.place && for_.place === goal.current.place);
    setMet(null);
    if ((same && w.way.length) || calm()) {
      // Again on the same one while on the way: there at once.
      [w.x, w.y] = to;
      w.way = [];
      goal.current = for_;
      return arrive();
    }
    const from = w.way[0] ?? ([Math.round(w.x), Math.round(w.y)] as const), way = path(solid, from, to);
    goal.current = for_;
    if (!way.length && !w.way.length) return arrive();
    w.way = [...(w.way[0] ? [w.way[0]] : []), ...way];
  };
  /** Up to a Krazyk: it waits, and the player stops one tile away. */
  const visit = (key: string) => {
    const r = all.current.get(key)!, w = me.current, x = Math.round(r.x), y = Math.round(r.y);
    r.way = [];
    r.rest = 12;
    r.called = false;
    if (key === pal || Math.hypot(r.x - w.x, r.y - w.y) < 1.6) {
      w.way = [];
      goal.current = {};
      return greet(key);
    }
    const near = ([[1, 0], [-1, 0], [0, 1], [1, 1], [-1, 1], [0, -1]] as const).map(([i, j]) => [x + i, y + j] as const).filter((p) => free(solid, ...p));
    const by = near.sort((a, b) => Math.hypot(a[0] - w.x, a[1] - w.y) - Math.hypot(b[0] - w.x, b[1] - w.y))[0];
    if (by) walk(by, { key });
  };
  const tap = (e: React.MouseEvent) => {
    const area = view.current!.getBoundingClientRect(), c = cam.current;
    if (!c) return;
    const x = (e.clientX - area.left) / S + c.x, y = (e.clientY - area.top) / S + c.y;
    let hit: string | null = null, close = 17;
    for (const [key, r] of all.current) {
      const [fx, fy] = feetAt(r), d = Math.hypot(fx - x, fy - 13 - y);
      if (d < close) (close = d), (hit = key);
    }
    if (hit) return visit(hit);
    const at = nearest(solid, Math.floor(x / T), Math.floor(y / T));
    if (at) walk(at, {});
  };
  const callAll = () => {
    for (const r of all.current.values()) (r.called = true), (r.rest = Math.random() * 0.8), (r.way = []), (r.act = null);
    cheer.current = performance.now() + 900;
    speak(null, mine.length ? 'קרייזיקים! בואו!' : 'הלו? יש פה מישהו?');
    sfx.coinIn();
    buzz(12);
  };
  /** Its own trick, and once it is a friend the other one, in turns. */
  const other = useRef(false);
  const perform = (key: string) => {
    const k = readKrazyk(key)!, second = other.current && bondAt(points.get(key) ?? 0).rank >= SECOND_AT;
    other.current = !other.current;
    setTalk(null);
    act(key, second ? secondTrick(k.series, k.i) : trickOf(k.series, k.i));
  };
  const feed = async (key: string, snack: SnackId) => {
    const r = all.current.get(key), was = bondAt(points.get(key) ?? 0).rank;
    if (!r || r.meal) return;
    r.act = null;
    r.meal = { snack, at: performance.now(), loved: snack === favourite(key) };
    r.way = [];
    r.rest = 5;
    const how = await wallet.feed(key, snack);
    if (!how) return void (r.meal = null);
    [0, 500, 1_000].forEach((ms) => window.setTimeout(sfx.pop, ms));
    buzz([8, 480, 8, 480, 8]);
    speak(key, one(YUM));
    window.setTimeout(() => {
      const up = bondAt((points.get(key) ?? 0) + (how === 'loved' ? 2 : 1));
      if (up.rank > was) return closer(key, up);
      r.glad = performance.now() + 1_800;
      if (how === 'loved') speak(key, one(LOVED)), sfx.win();
    }, EATS);
  };
  const closer = (key: string, b: ReturnType<typeof bondAt>) => {
    const r = all.current.get(key), k = readKrazyk(key)!;
    if (r) r.glad = performance.now() + 4_000;
    speak(key, b.rank === 1 ? 'אנחנו מכרים! ממחר אמצא לך דברים בגן' : `עכשיו אנחנו ${b.now!.name} ${b.now!.icon}`);
    sfx.reveal('epic');
    act(key, b.rank === SECOND_AT ? secondTrick(k.series, k.i) : trickOf(k.series, k.i), false);
  };
  const grow = async (key: string) => {
    const b = bondAt(points.get(key) ?? 0);
    if (b.next && (await wallet.grow(key))) closer(key, bondAt(b.next.at));
  };
  /** The ball goes a few steps off, and whoever is near runs for it. */
  const throwBall = () => {
    const w = me.current, now = performance.now();
    if (ball.current) return;
    setMet(null);
    let to: readonly [number, number] | null = null;
    for (let n = 0; n < 20 && !to; n++) {
      const a = Math.random() * Math.PI * 2, d = 3.5 + Math.random() * 2, at = nearest(solid, Math.round(w.x + Math.cos(a) * d), Math.round(w.y + Math.sin(a) * d));
      if (at && Math.hypot(at[0] - w.x, at[1] - w.y) > 2.5) to = at;
    }
    const near = [...all.current].filter(([key, r]) => key !== pal && !r.meal && !found.has(key)).sort((a, b) => Math.hypot(a[1].x - w.x, a[1].y - w.y) - Math.hypot(b[1].x - w.x, b[1].y - w.y)).slice(0, 5);
    if (!to || !near.length) return speak(null, 'אין עוד מי שירוץ אחריו');
    ball.current = { x: to[0], y: to[1], from: [w.x, w.y], at: now, by: null };
    for (const [, r] of near) (r.chase = true), (r.called = false), (r.act = null), (r.way = [...path(solid, [Math.round(r.x), Math.round(r.y)], to)]);
    cheer.current = now + 500;
    sfx.slip();
    buzz(10);
  };
  /** Where the one that has it brings it. */
  const back = (key: string, r: Resident) => {
    ball.current = null;
    r.chase = false;
    r.glad = performance.now() + 2_400;
    r.rest = 3;
    speak(key, one(host ? TOGETHER : FETCHED));
    if (host && pal) earn(pal), act(pal, 'dance', false);
    sfx.coinIn();
  };
  // From its card on the shelf, straight to it.
  const at = params.get('at');
  useEffect(() => {
    if (!at || !all.current.has(at)) return;
    setOpen(null);
    setParams({}, { replace: true });
    const r = all.current.get(at)!, by = nearest(solid, Math.round(r.x) + 1, Math.round(r.y));
    r.way = [];
    r.rest = 12;
    if (by) (me.current = standing(...by)), (cam.current = null);
    greet(at);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at]);

  // At a friend's: one of theirs comes up, and the two say hello.
  useEffect(() => {
    const first = host && mine.find((key) => key !== pal);
    if (!first) return;
    const near = window.setTimeout(() => {
      const r = all.current.get(first);
      if (r) (r.called = true), (r.rest = 0), (r.act = null);
    }, 700);
    const hello = window.setTimeout(() => {
      speak(first, signatureOf(first).hi);
      sfx.voice(first);
      const a = readKrazyk(first)!;
      act(first, trickOf(a.series, a.i), false);
      if (!pal) return;
      const b = readKrazyk(pal)!;
      act(pal, trickOf(b.series, b.i), false);
      earn(pal);
    }, 3_400);
    return () => (window.clearTimeout(near), window.clearTimeout(hello));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [host?.id]);

  /* ---------- every frame ---------- */
  const look = useMemo(() => lookOf(avatar), [avatar]);
  const theirs = useMemo(() => (host ? lookOf(host.avatar) : null), [host]);
  const now_ = { theirs, hung, look, pal, shining, onBoards, talk, met, found, wants, points, arrive, act, back, speak, forms };
  const scene = useRef(now_);
  scene.current = now_;
  useEffect(() => {
    const cv = canvas.current!, v = view.current!, g = cv.getContext('2d');
    if (!g) return;
    const floor = gardenFloor(COLS, ROWS, ground), hour = new Date().getHours(), dark = hour < 6 || hour >= 19, still = calm();
    const signs = [...world.current!.querySelectorAll<HTMLElement>('.hw__spot > span')];
    let raf = 0, was = performance.now(), W = 0, H = 0, chat = 0;
    const size = () => void ({ W, H } = fit(cv, v));
    size();
    const seen = new ResizeObserver(size);
    seen.observe(v);
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - was) / 1000), q = scene.current, w = me.current;
      was = now;
      if (advance(w, dt, SPEED)) q.arrive();
      let planned = 0;
      const b = ball.current;
      if (b && !b.by && now - b.at > 14_000) (ball.current = null), all.current.forEach((r) => (r.chase = false));
      for (const [key, r] of all.current) {
        if (r.act && now - r.act.at > trickTime(r.act.kind)) r.act = null;
        if (r.meal && now - r.meal.at > EATS) {
          const { loved } = r.meal;
          r.meal = null;
          if (loved && !r.act) q.act(key, trickOf(readKrazyk(key)!.series, readKrazyk(key)!.i), false);
        }
        if (r.act || r.meal) continue;
        if (key === q.pal) {
          // On the other side of whoever is being talked to.
          const by = q.met && q.met !== key ? all.current.get(q.met) : undefined;
          if (!still) r.called = follow(r, w, solid, dt, SPEED, by && by.x < w.x - 0.3 ? 1 : -1);
          continue;
        }
        advance(r, dt, r.chase ? DASH : r.called ? TROT : STROLL);
        if (r.chase) {
          const bl = ball.current;
          if (!bl || (bl.by && bl.by !== key)) (r.chase = false), (r.way = []), (r.rest = 1 + Math.random() * 2), (r.glad = now + 900);
          else if (bl.by === key) {
            if (Math.hypot(r.x - w.x, r.y - w.y) < 1.7) (r.way = []), q.back(key, r);
            else if (!r.way.length) {
              const home = nearest(solid, Math.round(w.x), Math.round(w.y));
              r.way = home ? [...path(solid, [Math.round(r.x), Math.round(r.y)], home)] : [];
              if (!r.way.length) q.back(key, r);
            }
          } else if (now - bl.at > FLIES && Math.hypot(r.x - bl.x, r.y - bl.y) < 0.7) (bl.by = key), (r.way = []), sfx.pop();
          else if (!r.way.length) r.way = [...path(solid, [Math.round(r.x), Math.round(r.y)], [bl.x, bl.y])];
          continue;
        }
        // Whoever found something stays by it.
        if (q.found.has(key) && !r.called && !r.way.length) continue;
        // A few find their way in each frame, so a whole crowd never holds it up.
        if (still || r.way.length || (r.rest -= dt) > 0 || planned > 3) continue;
        planned++;
        // Now and then something of its own, instead of a walk; and whoever is near may join.
        if (!r.called && Math.random() < 0.3) {
          const kind = IDLE[krazykAt(readKrazyk(key)!.series, readKrazyk(key)!.i).mood];
          q.act(key, kind, false);
          if (kind === 'dance') for (const [k, o] of all.current) if (k !== key && !o.act && !o.meal && !o.chase && !o.way.length && Math.hypot(o.x - r.x, o.y - r.y) < 3) q.act(k, 'dance', false);
          continue;
        }
        const from = [Math.round(r.x), Math.round(r.y)] as const, by = r.called ? w : r, wide = r.called ? Math.max(6, Math.sqrt(all.current.size) * 1.5) : 8;
        r.rest = r.called ? 5 + Math.random() * 4 : 2 + Math.random() * 7;
        if (r.called) r.glad = now + 5_000;
        const to = nearest(solid, Math.round(by.x + (Math.random() - 0.5) * wide), Math.round(by.y + (Math.random() - 0.5) * wide));
        r.way = to ? [...path(solid, from, to)] : [];
        if (!r.way.length) r.called = false;
      }

      const [px, py] = feetAt(w), c = (cam.current = aim(cam.current, w, { W, H }, ROWS, dt)), cx = Math.round(c.x), cy = Math.round(c.y);
      g.fillStyle = '#0f3d2b';
      g.fillRect(0, 0, W, H);
      g.drawImage(floor, -cx, -cy);
      const blink = (Math.floor(now / 520) % 2) as 0 | 1, list: { foot: number; draw(): void }[] = [], seen_: string[] = [];
      for (const t of things) {
        const { w: tw, h: th } = PLANT[t.id], x = t.x - cx, y = t.foot - th - cy;
        if (x > W || x + tw < 0 || y > H || y + th < 0) continue;
        list.push({
          foot: t.foot,
          draw: () => {
            g.drawImage(plant(t.id, blink), x, y);
            if (t.id === 'easel' && q.hung) g.drawImage(q.hung, x + 4, y + 6, 16, 15);
            if (t.id !== 'bookcase') return;
            q.onBoards.forEach((pic, i) => g.drawImage(pic, x + 8 + (i % 6) * 24, y + 14 + Math.floor(i / 6) * 20, 26, 26));
          },
        });
      }
      if (q.theirs) {
        // Whoever lives here stands by the fountain, and waves now and then.
        const [x, y] = feetAt({ x: 10, y: 24 });
        list.push({ foot: y, draw: () => (shadow(g, x - cx, y - cy, 9), g.drawImage(walker(q.theirs!, { foot: 0 }, now % 4_000 < 1_100), x - WALKER.cx - cx, y - WALKER.h - cy)) });
      }
      list.push({ foot: py, draw: () => (shadow(g, px - cx, py - cy, 9), g.drawImage(walker(q.look, { ...(w.look ? { look: w.look } : {}), foot: foot(w) }, now < cheer.current), px - WALKER.cx - cx, py - WALKER.h - cy - (foot(w) ? 1 : 0))) });
      for (const [key, r] of all.current) {
        const [x, y] = feetAt(r);
        if (x < cx - 20 || x > cx + W + 20 || y < cy - 8 || y > cy + H + 40) continue;
        seen_.push(key);
        const glad = now < r.glad || r.chase, moving = r.way.length > 0 || (key === q.pal && r.called), t = r.act ? now - r.act.at : 0, kind = r.act && t >= 0 ? r.act.kind : null, ate = r.meal ? (now - r.meal.at) / EATS : 0;
        const [mx, my] = still || !kind ? [0, 0] : moveAt(kind, t), hop = still || kind || r.meal ? 0 : Math.abs(Math.sin(glad && !moving ? now / 130 + x : r.gone * 3.4)) * (glad && !moving ? 6 : moving ? 3 : 0);
        const face: KrazykFace = r.meal ? (Math.floor(now / 190) % 2 ? 'wow' : 'happy') : kind ? faceAt(kind, t) : glad ? 'happy' : (now + x * 37) % 4200 < 130 ? 'blink' : '', X = x - cx, Y = y - cy, find = q.found.get(key), bob = still ? 0 : Math.round(Math.sin(now / 260 + x) * 1.5);
        list.push({
          foot: y - 0.5,
          draw: () => {
            shadow(g, X, Y, 8);
            if (kind && !still) behind(g, kind, t, X, Y);
            // The closest of friends has sparks about it.
            if (!still && (q.points.get(key) ?? 0) >= 30)
              for (let n = 0; n < 5; n++) {
                const a = now / 900 + n * 1.257;
                (g.fillStyle = n % 2 ? '#fff3a6' : '#ffd23f'), g.fillRect(Math.round(X + Math.cos(a) * 17), Math.round(Y - 13 + Math.sin(a) * 13), 2, 2);
              }
            g.drawImage(art(key, q.shining.has(key), face, q.forms(key)), X - 14 + mx, Math.round(Y - 27 - hop + my));
            if (kind && !still) before(g, kind, t, X + mx, Y + my);
            if (r.meal) {
              // Three bites, and crumbs.
              const eaten = Math.min(BIT, Math.floor(ate * 3.4) * 4);
              g.drawImage(bit(r.meal.snack), eaten, 0, BIT - eaten, BIT, X - 5 + eaten, Y - 14, BIT - eaten, BIT);
              if (!still) for (let n = 0; n < 5; n++) (g.fillStyle = '#ffe9a8'), g.fillRect(Math.round(X - 6 + n * 3 + Math.sin(now / 90 + n) * 2), Math.round(Y - 6 + ((now / 40 + n * 5) % 9)), 1, 1);
            }
            if (ball.current?.by === key) g.drawImage(bit('ball'), X - 5, Math.round(Y - 37 - hop));
            if (now < r.glad && !r.chase) g.drawImage(bit('heart'), X + 6, Y - 38 - (still ? 0 : Math.round((now / 60) % 8)));
            if (find) {
              g.drawImage(bit(find.coins ? 'coin' : 'ticket'), X + 11, Y - 9);
              (g.fillStyle = '#120a34'), g.fillRect(X - 3, Y - 41 + bob, 6, 13), (g.fillStyle = '#ffd23f'), g.fillRect(X - 2, Y - 40 + bob, 4, 7), g.fillRect(X - 2, Y - 32 + bob, 4, 3);
            } else if (q.wants.has(key) && !r.meal && !kind && !(now < r.glad)) {
              (g.fillStyle = '#120a34'), g.fillRect(X + 5, Y - 44 + bob, 17, 17), (g.fillStyle = '#fff'), g.fillRect(X + 6, Y - 43 + bob, 15, 15), g.fillRect(X + 5, Y - 26 + bob, 3, 3);
              g.drawImage(bit(favourite(key)), X + 8, Y - 41 + bob);
            }
          },
        });
      }
      const flying = ball.current;
      if (flying && !flying.by) {
        const a = Math.min(1, (now - flying.at) / FLIES), [bx, by] = feetAt({ x: flying.from[0] + (flying.x - flying.from[0]) * a, y: flying.from[1] + (flying.y - flying.from[1]) * a });
        list.push({ foot: by, draw: () => (shadow(g, bx - cx, by - cy, 4), g.drawImage(bit('ball'), bx - 5 - cx, Math.round(by - 10 - Math.sin(a * Math.PI) * 34) - cy)) });
      }
      // Now and then one of those in sight says something.
      if (now > chat) {
        if (chat && !q.talk && !q.met && seen_.length) {
          const key = one(seen_), k = readKrazyk(key)!;
          if (!all.current.get(key)?.act) q.speak(key, one(AT_HOME[krazykAt(k.series, k.i).mood]));
        }
        chat = now + 6_000 + Math.random() * 5_000;
      }
      list.sort((a, b) => a.foot - b.foot).forEach((t) => t.draw());
      if (dark) {
        g.fillStyle = 'rgba(18,10,70,.34)';
        g.fillRect(0, 0, W, H);
        for (const t of things)
          if (t.id === 'lamp') {
            const x = t.x + 5 - cx, y = t.foot - 31 - cy;
            if (x < -40 || x > W + 40 || y < -40 || y > H + 40) continue;
            const glow: CanvasGradient = g.createRadialGradient(x, y, 2, x, y, 38);
            glow.addColorStop(0, 'rgba(255,220,120,.55)'), glow.addColorStop(1, 'rgba(255,220,120,0)');
            g.fillStyle = glow;
            g.fillRect(x - 38, y - 38, 76, 76);
          }
        // Fireflies.
        for (let i = 0; i < 16; i++) {
          const a = still ? i : now / 2600 + i * 2.4, x = ((i * 97) % (COLS * T)) + Math.sin(a) * 14 - cx, y = ((i * 211) % (ROWS * T)) + Math.cos(a * 1.3) * 10 - cy;
          if (Math.sin(a * 3) > -0.2) (g.fillStyle = '#fff3a6'), g.fillRect(Math.round(x), Math.round(y), 2, 2);
        }
      }

      world.current!.style.transform = `translate3d(${-cx * S}px, ${-cy * S}px, 0)`;
      keepSigns(signs, cx, W);
      if (bubble.current && q.talk) {
        const who = q.talk.key ? all.current.get(q.talk.key) : undefined, [x, y] = who ? feetAt(who) : [px, py - 8];
        bubble.current.style.transform = `translate(-50%, -100%) translate(${(cx + Math.max(56, Math.min(W - 56, x - cx))) * S}px, ${(y - 38) * S}px)`;
      }
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      seen.disconnect();
    };
  }, [solid, things]);

  const chosen = open ? readKrazyk(open) : null;
  /** Who plays: the one being talked to, else the companion, else whoever is here. */
  const player = met ?? pal ?? mine[0] ?? null;
  return (
    <div className="page page--tabs gdn">
      <header className="hall__top">
        {host && (
          <button className="icon-btn" onClick={() => navigate('/shelf')} aria-label="לגן שלי">
            <IconBack />
          </button>
        )}
        <h1>
          <span>{host ? <>הגן של {iso(host.name)}</> : 'הקרייזיקים שלי'}</span>
        </h1>
        {!host && (
          <span className="head-end">
            <Purse />
          </span>
        )}
      </header>

      <div ref={view} className="hw" onClick={tap}>
        <div className="hw__stage">
          <canvas ref={canvas} aria-hidden="true" />
          <div ref={world} className="hw__world" style={{ width: COLS * T * S, height: ROWS * T * S }}>
            {PLACES.filter((p) => !host || p.id !== 'easel').map(({ id, box: [x, y, w, h], stand }) => (
              <button key={id} className={`hw__spot is-${id}`} style={{ left: x * T * S, top: y * T * S, width: w * T * S, height: h * T * S }} onClick={(e) => (e.stopPropagation(), walk(stand, { place: id }))}>
                <span>
                  <b>{id === 'case' ? 'המדף' : id === 'easel' ? 'לצייר' : host ? 'לגן שלי' : 'לארקייד'}</b>
                  {id === 'case' && !host && (
                    <small>
                      <bdi dir="ltr">
                        {mine.length}/{ALL_KRAZYKS}
                      </bdi>
                    </small>
                  )}
                </span>
              </button>
            ))}
            <p ref={bubble} className={`hw__say ${talk ? 'is-on' : ''}`} role="status">
              {talk?.line}
            </p>
          </div>
        </div>
        {!mine.length && (
          <div className="gdn__empty">
            <b>הגן מחכה לקרייזיק הראשון</b>
            <button className="k-btn k-btn--primary" onClick={(e) => (e.stopPropagation(), navigate('/arcade/claw'))}>
              למנוף, לתפוס אחד
            </button>
          </div>
        )}
        {finds.length > 0 && !met && (
          <button
            className="gdn__finds"
            onClick={(e) => {
              e.stopPropagation();
              const w = me.current, near = finds.filter((f) => all.current.has(f.key)).sort((a, b) => Math.hypot(all.current.get(a.key)!.x - w.x, all.current.get(a.key)!.y - w.y) - Math.hypot(all.current.get(b.key)!.x - w.x, all.current.get(b.key)!.y - w.y))[0];
              if (near) visit(near.key);
            }}
          >
            🎁 {finds.length === 1 ? 'מישהו מצא לך משהו' : `${finds.length} מצאו לך משהו`} ←
          </button>
        )}
        <button className="hw__me" aria-label="להגיד שלום" onClick={(e) => (e.stopPropagation(), sfx.tap(), (cheer.current = performance.now() + 900), speak(null, HELLO[Math.floor(Math.random() * HELLO.length)]!))}>
          👋
        </button>
      </div>

      <div className="gdn__dock">
        {host ? (
          <nav className="gdn__bar is-icons" aria-label="בגן של חבר">
            <button className="is-main" disabled={leftToday(kept, host.id)} onClick={() => (leaveSnack(kept, host.id), sfx.coinIn(), buzz(12), speak(null, `השארתי חטיף ל${iso(host.name)}!`))}>
              <span aria-hidden="true">🎁</span>
              {leftToday(kept, host.id) ? 'השארת היום' : 'להשאיר חטיף'}
            </button>
            <button onClick={throwBall}>
              <span aria-hidden="true">🎾</span>
              לשחק יחד
            </button>
            <button onClick={() => navigate(`/visit/${host.id}`)}>
              <span aria-hidden="true">🕹️</span>
              לארקייד
            </button>
            <button onClick={() => setMenu('visit')}>
              <span aria-hidden="true">👥</span>
              חבר אחר
            </button>
          </nav>
        ) : (
          <nav className="gdn__bar is-icons" aria-label="בגן">
            <button className="is-main" onClick={() => ((last = null), navigate('/shelf/all'))}>
              <span aria-hidden="true">📚</span>
              המדף
            </button>
            <button onClick={() => setMenu('play')}>
              <span aria-hidden="true">🎪</span>
              לשחק
            </button>
            <button onClick={throwBall}>
              <span aria-hidden="true">🎾</span>
              כדור
            </button>
            <button onClick={callAll}>
              <span aria-hidden="true">📣</span>
              אליי
            </button>
            <button onClick={() => setMenu('visit')}>
              <span aria-hidden="true">👥</span>
              לבקר
            </button>
          </nav>
        )}
        {met && <GardenPanel key={met} id={met} onFeed={(x) => void feed(met, x)} onTrick={() => perform(met)} onGrow={() => void grow(met)} onCard={() => setOpen(met)} />}
      </div>

      <Sheet open={open !== null} onClose={() => setOpen(null)} label="קרייזיק">
        {chosen && (
          <Card
            key={open}
            series={chosen.series}
            i={chosen.i}
            shelf={shelf}
            friend={null}
            onGiven={() => setOpen(null)}
            onBox={(c) => (setOpen(null), setBox(c))}
onTrick={() => undefined}
          />
        )}
      </Sheet>
      <Sheet open={menu === 'play' && player !== null} onClose={() => setMenu(null)} label="לשחק בגן">
        {menu === 'play' && player && (
          <div className="cmp__menu">
            <h2>לשחק עם {nameOf(player)}</h2>
            <div>
              {CAMP_GAMES.map((x) => (
                <button key={x.id} onClick={() => (setMenu(null), setFun({ game: x.id }))}>
                  <span aria-hidden="true">{x.icon}</span>
                  <b>{x.name}</b>
                  {talentOf(player) === x.id && <em>הכי אוהב 💗</em>}
                </button>
              ))}
              {SHOWS.filter((s) => s.id === 'fashion' || s.id === 'moves').map((s) => (
                <button key={s.id} onClick={() => (setMenu(null), setFun({ show: s.id }))}>
                  <span aria-hidden="true">{s.icon}</span>
                  <b>{s.name}</b>
                </button>
              ))}
            </div>
          </div>
        )}
      </Sheet>
      <Sheet open={menu === 'visit'} onClose={() => setMenu(null)} label="לבקר בגן של חבר">
        {menu === 'visit' && (
          <div className="cmp__menu">
            <h2>לבקר בגן של…</h2>
            <NeedsNet what="ביקורים אצל חברים" />
            {(social?.friends ?? []).filter((f) => f.id !== host?.id).map((f) => (
              <button key={f.id} className="cmp__friend" onClick={() => (setMenu(null), navigate(`/garden/${f.id}`))}>
                <Face avatar={f.avatar} />
                <b dir="auto">{f.name}</b>
                <span aria-hidden="true">‹</span>
              </button>
            ))}
            {!social?.friends.length && (
              <button className="k-btn k-btn--primary" onClick={() => navigate('/friends')}>
                להוסיף חבר או חברה
              </button>
            )}
          </div>
        )}
      </Sheet>
      {fun && player && <Fun what={fun} who={player} others={mine} onClose={() => setFun(null)} />}
      {box && <Reveal c={box} onClose={() => setBox(null)} />}
      <TabBar />
    </div>
  );
}

const nameOf = (key: string) => krazykAt(readKrazyk(key)!.series, readKrazyk(key)!.i).name;
function art(key: string, shining: boolean, face: KrazykFace = '', form: KrazykForm = 0) {
  const k = readKrazyk(key)!;
  return krazyk(krazykAt(k.series, k.i), shining ? 'shine' : '', face, form);
}
