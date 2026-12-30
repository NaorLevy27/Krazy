import { krazykAt, RARITY_LABEL, rarityOf, readKrazyk, TRICK_LINE, trickOf } from '@krazy/economy';
import { gardenFloor, HALL_TILE as T, krazyk, plant, PLANT, walker, WALKER, type PlantId } from '@krazy/ui';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAvatar } from '../app/avatar';
import { buzz } from '../app/haptics';
import { sfx } from '../app/sound';
import { ALL_KRAZYKS, useWallet, type Catch } from '../app/wallet';
import { Purse } from '../components/Purse';
import { Sheet } from '../components/Sheet';
import { TabBar } from '../components/TabBar';
import { lookOf } from '../world/AvatarArt';
import { useBuddy } from './Buddy';
import { LINES } from './buddyLines';
import { gardenSolid, ground, GROWS, homes, PLACES, placeById, ROWS, type PlaceId } from './gardenMap';
import { KrazykPic } from './KrazykPic';
import { Reveal } from './Reveal';
import { Card } from './Shelf';
import { advance, aim, calm, COLS, feetAt, fit, follow, foot, free, keepSigns, nearest, path, S, shadow, standing, type Walker } from './walk';
import '../styles/world.css';
import '../styles/garden.css';

const SPEED = 7.5, STROLL = 1.7, TROT = 5;
const HELLO = ['כולם פה! מי ראשון לחיבוק?', 'איזה יופי של אוויר', 'מישהו אכל את הפרחים?', 'הם זוכרים אותי!'];
/** Where the player went from here: back from the shelf, they stand by it. */
let last: PlaceId | null = null;

interface Resident extends Walker {
  rest: number;
  /** Happy until then, by the frame's clock. */
  glad: number;
  /** Hurrying to the player who called. */
  called: boolean;
}
/** A heart, six by five. */
const HEART = ['.x.x.', 'xxxxx', 'xxxxx', '.xxx.', '..x..'];

/** Where the caught Krazyks live. One walks among them, stops by one to talk, and the shelf with everyone stands at the end of the path. */
export function Garden() {
  const navigate = useNavigate();
  const { shelf } = useWallet();
  const avatar = useAvatar(), buddy = useBuddy();
  const pal = buddy ? `${buddy.series}:${buddy.i}` : null;
  const mine = useMemo(() => [...shelf.count.keys()].filter((key) => readKrazyk(key)), [shelf]);
  const solid = useMemo(gardenSolid, []);
  const [talk, setTalk] = useState<{ key: string | null; line: string } | null>(null);
  const [met, setMet] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [box, setBox] = useState<Catch | null>(null);

  const view = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), world = useRef<HTMLDivElement>(null), bubble = useRef<HTMLParagraphElement>(null);
  const me = useRef<Walker>(last ? standing(...placeById(last).stand) : standing(12, 34));
  const all = useRef(new Map<string, Resident>());
  const cam = useRef<{ x: number; y: number } | null>(null);
  const goal = useRef<{ place?: PlaceId; key?: string }>({});
  const cheer = useRef(0);
  const party = useRef(0);

  // Whoever is new comes in; whoever was given away is gone.
  useEffect(() => {
    const at = homes(solid, mine);
    for (const key of all.current.keys()) if (!at.has(key)) all.current.delete(key);
    mine.forEach((key, i) => {
      if (all.current.has(key)) return;
      const spot = key === pal ? ([me.current.x - 1, me.current.y] as const) : at.get(key)!;
      all.current.set(key, { ...standing(...spot), rest: 0.5 + ((i * 0.618) % 1) * 7, glad: 0, called: false });
    });
  }, [mine, solid, pal]);

  /** Everything that stands, by where its foot is. */
  const things = useMemo(() => {
    const out: { id: PlantId; x: number; foot: number }[] = GROWS.map(([id, x, y]) => ({ id, x: x * T - Math.round((PLANT[id].w - (id === 'bench' ? 2 : 1) * T) / 2), foot: (y + 1) * T - 1 }));
    out.push({ id: 'bookcase', x: 7 * T, foot: 7 * T }, { id: 'fountain', x: 10 * T, foot: 22 * T + 6 }, { id: 'arch', x: 10 * T, foot: 39 * T });
    return out;
  }, []);
  const onBoards = useMemo(() => [...mine].reverse().slice(0, 18).map((key) => art(key, shelf.shining.has(key)).calm), [mine, shelf.shining]);

  const timer = useRef(0);
  const speak = (key: string | null, line: string) => {
    setTalk({ key, line });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setTalk(null), 3_200);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const greet = (key: string) => {
    const k = readKrazyk(key)!, r = all.current.get(key), who = krazykAt(k.series, k.i), lines = [...LINES[who.mood].tap, ...LINES[who.mood].hi];
    if (!r) return;
    const w = me.current, now = performance.now();
    w.look = Math.abs(r.x - w.x) < 0.4 ? (r.y < w.y ? 'back' : undefined) : r.x < w.x ? 'left' : 'right';
    r.glad = now + 1_800;
    r.rest = 6;
    r.called = false;
    setMet(key);
    speak(key, lines[Math.floor(Math.random() * lines.length)]!);
    sfx.tap();
    buzz(8);
  };
  const arrive = () => {
    const { place, key } = goal.current;
    goal.current = {};
    if (key) return greet(key);
    if (!place) return;
    last = place;
    if (place === 'case') return navigate('/shelf/all');
    last = null;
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
    for (const r of all.current.values()) (r.called = true), (r.rest = Math.random() * 0.8), (r.way = []);
    cheer.current = performance.now() + 900;
    speak(null, mine.length ? 'קרייזיקים! בואו!' : 'הלו? יש פה מישהו?');
    sfx.coinIn();
    buzz(12);
  };
  const perform = (key: string) => {
    const k = readKrazyk(key)!, r = all.current.get(key);
    if (r) r.glad = performance.now() + 2_600;
    speak(key, TRICK_LINE[trickOf(k.series, k.i)]);
    sfx.reveal('rare');
  };

  /* ---------- every frame ---------- */
  const look = useMemo(() => lookOf(avatar), [avatar]);
  const scene = useRef({ look, pal, shining: shelf.shining, onBoards, talk, arrive });
  scene.current = { look, pal, shining: shelf.shining, onBoards, talk, arrive };
  useEffect(() => {
    const cv = canvas.current!, v = view.current!, g = cv.getContext('2d');
    if (!g) return;
    const floor = gardenFloor(COLS, ROWS, ground), hour = new Date().getHours(), dark = hour < 6 || hour >= 19, still = calm();
    const signs = [...world.current!.querySelectorAll<HTMLElement>('.hw__spot > span')];
    let raf = 0, was = performance.now(), W = 0, H = 0;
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
      for (const [key, r] of all.current) {
        if (key === q.pal) {
          if (!still) r.called = follow(r, w, solid, dt, SPEED);
          continue;
        }
        advance(r, dt, r.called ? TROT : STROLL);
        // A few find their way in each frame, so a whole crowd never holds it up.
        if (still || r.way.length || (r.rest -= dt) > 0 || planned > 3) continue;
        planned++;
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
      const blink = (Math.floor(now / 520) % 2) as 0 | 1, list: { foot: number; draw(): void }[] = [];
      for (const t of things) {
        const { w: tw, h: th } = PLANT[t.id], x = t.x - cx, y = t.foot - th - cy;
        if (x > W || x + tw < 0 || y > H || y + th < 0) continue;
        list.push({
          foot: t.foot,
          draw: () => {
            g.drawImage(plant(t.id, blink), x, y);
            if (t.id !== 'bookcase') return;
            q.onBoards.forEach((pic, i) => g.drawImage(pic, x + 8 + (i % 6) * 24, y + 14 + Math.floor(i / 6) * 20, 26, 26));
          },
        });
      }
      list.push({ foot: py, draw: () => (shadow(g, px - cx, py - cy, 9), g.drawImage(walker(q.look, { ...(w.look ? { look: w.look } : {}), foot: foot(w) }, now < cheer.current), px - WALKER.cx - cx, py - WALKER.h - cy - (foot(w) ? 1 : 0))) });
      for (const [key, r] of all.current) {
        const [x, y] = feetAt(r);
        if (x < cx - 20 || x > cx + W + 20 || y < cy - 8 || y > cy + H + 40) continue;
        const glad = now < r.glad || now < party.current, moving = r.way.length > 0 || (key === q.pal && r.called);
        const hop = still ? 0 : Math.abs(Math.sin(glad ? now / 130 + x : r.gone * 3.4)) * (glad ? 6 : moving ? 3 : 0), pics = art(key, q.shining.has(key));
        list.push({
          foot: y - 0.5,
          draw: () => {
            shadow(g, x - cx, y - cy, 8);
            g.drawImage(glad ? pics.glad : pics.calm, x - 14 - cx, Math.round(y - 27 - hop) - cy);
            if (now < r.glad) HEART.forEach((row, j) => [...row].forEach((ch, i) => ch === 'x' && ((g.fillStyle = '#ff5ca8'), g.fillRect(x + 9 + i - cx, y - 36 - cy - Math.round(((now / 60) % 8)) + j, 1, 1))));
          },
        });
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

  const one = met ? readKrazyk(met) : null, chosen = open ? readKrazyk(open) : null;
  return (
    <div className="page page--tabs gdn">
      <header className="hall__top">
        <h1>
          <span>הקרייזיקים שלי</span>
        </h1>
        <span className="head-end">
          <Purse />
        </span>
      </header>

      <div ref={view} className="hw" onClick={tap}>
        <div className="hw__stage">
          <canvas ref={canvas} aria-hidden="true" />
          <div ref={world} className="hw__world" style={{ width: COLS * T * S, height: ROWS * T * S }}>
            {PLACES.map(({ id, box: [x, y, w, h], stand }) => (
              <button key={id} className={`hw__spot is-${id}`} style={{ left: x * T * S, top: y * T * S, width: w * T * S, height: h * T * S }} onClick={(e) => (e.stopPropagation(), walk(stand, { place: id }))}>
                <span>
                  <b>{id === 'case' ? 'המדף' : 'לארקייד'}</b>
                  {id === 'case' && (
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
        <button className="hw__me" aria-label="להגיד שלום" onClick={(e) => (e.stopPropagation(), sfx.tap(), (cheer.current = performance.now() + 900), speak(null, HELLO[Math.floor(Math.random() * HELLO.length)]!))}>
          👋
        </button>
      </div>

      {one && met ? (
        <div className="gdn__bar is-met">
          <KrazykPic machine={one.series} i={one.i} how={shelf.shining.has(met) ? 'shine' : ''} size={42} mute />
          <span>
            <b>{krazykAt(one.series, one.i).name}</b>
            <small>{RARITY_LABEL[rarityOf(one.i)]}</small>
          </span>
          <button onClick={() => perform(met)}>🎩 טריק</button>
          <button className="is-main" onClick={() => setOpen(met)}>
            לכרטיס
          </button>
        </div>
      ) : (
        <nav className="gdn__bar" aria-label="בגן">
          <button className="is-main" onClick={() => (last = null, navigate('/shelf/all'))}>
            📚 המדף
          </button>
          <button onClick={callAll}>📣 לקרוא לכולם</button>
        </nav>
      )}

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
            onTrick={(x) => (x === 'dj' || x === 'lights') && (party.current = performance.now() + 2_600)}
          />
        )}
      </Sheet>
      {box && <Reveal c={box} onClose={() => setBox(null)} />}
      <TabBar />
    </div>
  );
}

function art(key: string, shining: boolean) {
  const k = readKrazyk(key)!, who = krazykAt(k.series, k.i), light = shining ? 'shine' : '';
  return { calm: krazyk(who, light), glad: krazyk(who, light, 'happy') };
}
