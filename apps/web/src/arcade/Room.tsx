import { DECOR, MACHINE_AT, MASTERY, NEONS, noMastery, readKrazyk, krazykAt, ROOM_FLOORS, ROOM_WALLS, roomItem, type Finish } from '@krazy/economy';
import { CABINET, cabinet, cabinRoom, formatClock, HALL_TILE as T, krazyk, PIECE, piece, walker, WALKER, type PieceId } from '@krazy/ui';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { startRace } from '../app/ghosts';
import { frameHue } from '../app/frames';
import { registry } from '../app/games';
import { buzz } from '../app/haptics';
import { DIFFICULTY_LABEL } from '../app/labels';
import { saveLook, useMyRoom, type RoomCard } from '../app/room';
import { sfx } from '../app/sound';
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
import { DOLLS_NAME, DollShelf, inOrder } from './Dolls';
import { arrange, BACK, doorOf, fits, frontOf, isFlat, roomSolid, sizeOf, widthOf, type Spots } from './roomMap';
import { advance, aim, calm, COLS, feetAt, fit, follow, foot, nearest, path, S, shadow, standing, type Walker } from './walk';
import '../styles/world.css';
import '../styles/room.css';

const SPEED = 7.5;
type Goal = { machine?: string; dolls?: boolean; out?: boolean };
/** The two halves of the arcade, one tap apart. */
export function ArcadeTabs({ here }: { here: 'hall' | 'mine' }) {
  const navigate = useNavigate();
  return (
    <nav className="halves" aria-label="ארקייד">
      <button aria-pressed={here === 'hall'} onClick={() => here !== 'hall' && navigate('/arcade')}>
        האולם
      </button>
      <button aria-pressed={here === 'mine'} onClick={() => here !== 'mine' && navigate('/arcade/mine')}>
        שלי
      </button>
    </nav>
  );
}

export function MyRoom() {
  const { ready } = useWallet(), room = useMyRoom();
  return ready ? <RoomView room={room} mine /> : null;
}

/** An arcade of one's own: a machine with a cup for every game one is good at, and the dolls. */
export function RoomView({ room, mine, onMachine }: { room: RoomCard; mine: boolean; /** What a visitor may do at a machine. */ onMachine?: (game: string) => React.ReactNode }) {
  const navigate = useNavigate();
  const wallet = useWallet(), buddy = useBuddy();
  const { look } = room;
  const size = useMemo(() => sizeOf(room.machines.length), [room.machines.length]);
  const ids = useMemo(() => [...room.machines.map((m) => `m:${m.game}`), ...room.decor.filter((d) => !look.stored.includes(d)).map((d) => `d:${d}`)], [room.machines, room.decor, look.stored]);
  const at = useMemo(() => arrange(size, ids, look.at), [size, ids, look.at]);
  const solid = useMemo(() => roomSolid(size, at), [size, at]);
  const dolls = useMemo(() => inOrder(room.dolls, look.order), [room.dolls, look.order]);

  // Its shelf has an address of its own, so the profile can lead straight to it.
  const [params] = useSearchParams();
  const [open, setOpen] = useState<Goal | null>(() => (mine && params.has('dolls') ? { dolls: true } : null));
  const [edit, setEdit] = useState(false), [held, setHeld] = useState<string | null>(null), [tab, setTab] = useState<'things' | 'floor' | 'wall' | 'neon'>('things');
  const [note, setNote] = useState(''), [soon, setSoon] = useState(false);
  const noteTimer = useRef(0);
  const tell = (text: string) => {
    setNote(text);
    window.clearTimeout(noteTimer.current);
    noteTimer.current = window.setTimeout(() => setNote(''), 2_600);
  };
  useEffect(() => () => window.clearTimeout(noteTimer.current), []);

  const view = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), world = useRef<HTMLDivElement>(null);
  const door = doorOf(size);
  const me = useRef<Walker>(standing(door[0], door[1] - 1)), pal = useRef<Walker>(standing(door[0] - 1, door[1] - 1));
  const cam = useRef<{ x: number; y: number } | null>(null), goal = useRef<Goal>({});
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
      const spot = nearest(solid, size.x0 + 3 + i * 3, size.rows - 4);
      if (!pets.current.has(key) && spot) pets.current.set(key, { ...standing(...spot), rest: 1 + i });
    });
    // Whatever was moved on top of someone sends them aside.
    for (const w of [me.current, pal.current, ...pets.current.values()]) {
      const spot = nearest(solid, Math.round(w.x), Math.round(w.y));
      if (spot && (spot[0] !== Math.round(w.x) || spot[1] !== Math.round(w.y))) ([w.x, w.y] = spot), (w.way = []);
    }
  }, [family, solid, size]);

  const arrive = () => {
    const g = goal.current;
    goal.current = {};
    if (!g.machine && !g.dolls && !g.out) return;
    me.current.look = g.out ? undefined : 'back';
    if (g.out) return navigate(mine ? '/arcade' : '/friends');
    sfx.tap();
    buzz(8);
    setOpen(g);
  };
  const walk = (to: readonly [number, number], g: Goal) => {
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
  const tileOf = (e: React.MouseEvent): readonly [number, number] | null => {
    const box = view.current!.getBoundingClientRect(), c = cam.current;
    return c && [Math.floor(((e.clientX - box.left) / S + c.x) / T), Math.floor(((e.clientY - box.top) / S + c.y) / T)];
  };
  const tap = (e: React.MouseEvent) => {
    const t = tileOf(e);
    if (!t) return;
    if (!edit) {
      if (t[1] >= size.rows - 1 && Math.abs(t[0] + 0.5 - door[0]) < 2) return walk(door, { out: true });
      const to = nearest(solid, ...t);
      return to && walk(to, {});
    }
    // Rearranging: whatever is under the finger is picked up, and then put where it is tapped.
    const hit = Object.entries(at)
      .filter(([id, [x, y]]) => t[0] >= x && t[0] < x + widthOf(id) && t[1] <= y + (isFlat(id) ? 1 : 0) && t[1] > y - (id.startsWith('m:') ? 4 : isFlat(id) ? 2 : 2))
      .sort((a, b) => Number(isFlat(a[0])) - Number(isFlat(b[0])) || b[1][1] - a[1][1])[0]?.[0];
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
  const now_ = { floor, at, solid, size, held, edit, machines: room.machines, person: mineLook, host, buddy, arrive };
  const scene = useRef(now_);
  scene.current = now_;
  useEffect(() => {
    const cv = canvas.current!, v = view.current!, g = cv.getContext('2d');
    if (!g) return;
    let raf = 0, was = performance.now(), W = 0, H = 0;
    const still = calm(), fitted = () => void ({ W, H } = fit(cv, v));
    fitted();
    const seen = new ResizeObserver(fitted);
    seen.observe(v);
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - was) / 1000), q = scene.current, w = me.current, p = pal.current;
      was = now;
      if (advance(w, dt, SPEED)) q.arrive();
      const trotting = still ? false : follow(p, w, q.solid, dt, SPEED);
      for (const o of pets.current.values()) {
        advance(o, dt, 1.7);
        if (still || o.way.length || (o.rest -= dt) > 0) continue;
        o.rest = 2 + Math.random() * 6;
        const to = nearest(q.solid, Math.round(o.x + (Math.random() - 0.5) * 9), Math.round(o.y + (Math.random() - 0.5) * 7));
        if (to) o.way = [...path(q.solid, [Math.round(o.x), Math.round(o.y)], to)];
      }
      const [px, py] = feetAt(w), c = (cam.current = aim(cam.current, w, { W, H }, q.size.rows, dt)), cx = Math.round(c.x), cy = Math.round(c.y);
      g.fillStyle = '#0b0626';
      g.fillRect(0, 0, W, H);
      g.drawImage(q.floor, -cx, -cy);
      const blink = (Math.floor(now / 460) % 2) as 0 | 1, list: { foot: number; draw(): void }[] = [];
      for (const [id, [x, y]] of Object.entries(q.at)) {
        const flat = isFlat(id), key = id.slice(2), up = q.held === id ? 5 + Math.round(Math.sin(now / 160) * 2) : 0;
        const m = id.startsWith('m:') ? q.machines.find((n) => n.game === key) : null;
        const pic = m ? cabinet(frameHue(key), m.rank, blink) : piece(key as PieceId, blink), h = m ? CABINET.h : PIECE[key as PieceId].h, wide = m ? CABINET.w : PIECE[key as PieceId].w;
        const X = x * T + Math.round((widthOf(id) * T - wide) / 2) - cx, Y = (y + 1) * T - h + (flat ? 12 : 0) - cy;
        if (X > W || X + wide < 0 || Y > H || Y + h < 0) continue;
        list.push({
          foot: flat ? -1 : (y + 1) * T - 1,
          draw: () => {
            if (q.held === id) (g.fillStyle = 'rgba(255,210,63,.45)'), g.fillRect(x * T - cx, y * T - cy, widthOf(id) * T, T);
            g.drawImage(pic, X, Y - up);
          },
        });
      }
      list.push({ foot: py, draw: () => (shadow(g, px - cx, py - cy, 9), g.drawImage(walker(q.person, { ...(w.look ? { look: w.look } : {}), foot: foot(w) }, false), px - WALKER.cx - cx, py - WALKER.h - cy - (foot(w) ? 1 : 0))) });
      if (q.host) {
        const spot = nearest(q.solid, doorOf(q.size)[0] + 2, doorOf(q.size)[1] - 1);
        if (spot) {
          const [x, y] = feetAt({ x: spot[0], y: spot[1] });
          list.push({ foot: y, draw: () => (shadow(g, x - cx, y - cy, 9), g.drawImage(walker(q.host!, { foot: 0 }, now % 4000 < 900), x - WALKER.cx - cx, y - WALKER.h - cy)) });
        }
      }
      const little = (who: Walker, k: { series: string; i: number }, how: '' | 'shine', moving: boolean) => {
        const [x, y] = feetAt(who), hop = still ? 0 : Math.abs(Math.sin(who.gone * 3)) * (moving ? 4 : 0);
        list.push({ foot: y - 0.5, draw: () => (shadow(g, x - cx, y - cy, 7), g.drawImage(krazyk(krazykAt(k.series, k.i), how, (now + x * 31) % 4100 < 130 ? 'blink' : ''), x - 14 - cx, Math.round(y - 27 - hop) - cy)) });
      };
      if (q.buddy) little(p, q.buddy, q.buddy.how, trotting);
      for (const [key, o] of pets.current) little(o, readKrazyk(key)!, shiny.current.has(key) ? 'shine' : '', o.way.length > 0);
      list.sort((a, b) => a.foot - b.foot).forEach((t) => t.draw());
      if (q.edit) {
        g.fillStyle = 'rgba(255,255,255,.1)';
        for (let x = q.size.x0; x <= q.size.x0 + q.size.wide; x++) g.fillRect(x * T - cx, BACK * T - cy, 1, (q.size.rows - 1 - BACK) * T);
        for (let y = BACK; y < q.size.rows; y++) g.fillRect(q.size.x0 * T - cx, y * T - cy, q.size.wide * T, 1);
      }
      world.current!.style.transform = `translate3d(${-cx * S}px, ${-cy * S}px, 0)`;
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      seen.disconnect();
    };
  }, []);
  const shiny = useRef(wallet.shelf.shining);
  shiny.current = wallet.shelf.shining;

  const chosen = open?.machine ? room.machines.find((m) => m.game === open.machine) : null;
  const buy = async (kind: 'item' | 'floor' | 'wall', id: string, price: number) => {
    if (!(await wallet.buyOnce(roomItem(kind, id), price)).ok) return false;
    sfx.reveal('rare');
    return true;
  };
  const owns = (kind: 'floor' | 'wall', f: Finish) => f.price === 0 || wallet.purchases.some((p) => p.itemId === roomItem(kind, f.id));
  const finishes = (kind: 'floor' | 'wall', all: readonly Finish[]) =>
    all.map((f) => {
      const mineToo = owns(kind, f), on = look[kind] === f.id;
      return (
        <button key={f.id} aria-pressed={on} disabled={!mineToo && wallet.coins < f.price} onClick={() => void (mineToo ? Promise.resolve(true) : buy(kind, f.id, f.price)).then((ok) => ok && saveLook({ [kind]: f.id }))}>
          <i className={`swatch is-${f.id}`} aria-hidden="true" />
          <b>{f.name}</b>
          <small>{on ? '✓' : mineToo ? 'שלך' : <Coins n={f.price} size={12} />}</small>
        </button>
      );
    });
  const wallX = size.x0 + size.wide / 2;
  return (
    <div className="page page--tabs rm">
      <header className="hall__top">
        {mine ? <ArcadeTabs here="mine" /> : <h1><span>{`הארקייד של ${room.name || 'חבר'}`}</span></h1>}
        <span className="head-end">
          <Purse />
        </span>
      </header>

      <div ref={view} className="hw" onClick={tap}>
        <div className="hw__stage">
          <canvas ref={canvas} aria-hidden="true" />
          <div ref={world} className="hw__world" style={{ width: COLS * T * S, height: size.rows * T * S }}>
            <b className="rm__neon" dir="auto" style={{ left: (size.x0 + 0.4) * T * S, width: (size.wide / 2 - 1) * T * S, '--neon': look.neon } as React.CSSProperties}>
              {room.name || 'KRAZY'}
            </b>
            <button className="rm__dolls" style={{ left: (wallX - 0.4) * T * S, width: (size.wide / 2) * T * S }} onClick={(e) => (e.stopPropagation(), !edit && setOpen({ dolls: true }))} aria-label={`${DOLLS_NAME}, ${dolls.length} בובות`}>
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
                <button key={m.game} className="rm__machine" style={{ left: x * T * S, top: ((y + 1) * T - 56) * S - up, pointerEvents: edit ? 'none' : undefined }} onClick={(e) => (e.stopPropagation(), walk(frontOf(spot), { machine: m.game }))} aria-label={`${registry.get(m.game).meta.name}, גביע ${MASTERY[m.rank - 1]!.name}`}>
                  <GameIcon id={m.game} size={40} />
                  <small>{registry.get(m.game).meta.name}</small>
                </button>
              );
            })}
          </div>
        </div>
        {!room.machines.length && !edit && (
          <div className="rm__first">
            <b>{mine ? 'המכונה הראשונה שלך קרובה' : 'עוד אין כאן מכונות'}</b>
            <small>{mine ? `כל משחק שאוספים בו ${MACHINE_AT} ⭐ מקבל כאן מכונה עם גביע` : ''}</small>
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
              ([['things', 'רהיטים'], ['floor', 'רצפה'], ['wall', 'קיר'], ['neon', 'ניאון']] as const).map(([id, name]) => (
                <button key={id} aria-pressed={tab === id} onClick={() => setTab(id)}>
                  {name}
                </button>
              ))
            )}
            <button className="is-done" onClick={() => (setEdit(false), setHeld(null))}>
              ✓ סיימתי
            </button>
          </header>
          <div className="rm__goods">
            {tab === 'things'
              ? DECOR.map((d) => {
                  const own = room.decor.includes(d.id), out = own && !look.stored.includes(d.id);
                  return (
                    <button key={d.id} aria-pressed={out} disabled={!own && wallet.coins < d.price} onClick={() => (out ? setHeld(`d:${d.id}`) : own ? saveLook({ stored: look.stored.filter((x) => x !== d.id) }) : void buy('item', d.id, d.price).then((ok) => ok && tell(`${d.name} בחדר. נוגעים בו כדי להזיז`)))}>
                      <Thing id={d.id as PieceId} />
                      <b>{d.name}</b>
                      <small>{out ? 'להזיז' : own ? 'להוציא' : <Coins n={d.price} size={12} />}</small>
                    </button>
                  );
                })
              : tab === 'neon'
                ? NEONS.map((c) => (
                    <button key={c} aria-pressed={look.neon === c} onClick={() => saveLook({ neon: c })} aria-label="צבע ניאון">
                      <i className="swatch" style={{ background: c }} aria-hidden="true" />
                      <small>{look.neon === c ? '✓' : 'חינם'}</small>
                    </button>
                  ))
                : finishes(tab, tab === 'floor' ? ROOM_FLOORS : ROOM_WALLS)}
          </div>
        </section>
      ) : (
        <nav className="gdn__bar" aria-label="בארקייד שלי">
          <button className="is-main" onClick={() => setEdit(true)}>
            🛠️ לעצב
          </button>
          <button onClick={() => setOpen({ dolls: true })}>🏅 {DOLLS_NAME}</button>
          <button onClick={() => setSoon(true)}>
            🕹️ <bdi dir="ltr">{room.machines.length}/{registry.list().length}</bdi>
          </button>
        </nav>
      )}

      <Sheet open={open !== null} onClose={() => setOpen(null)} label={open?.dolls ? DOLLS_NAME : 'מכונה'}>
        {open?.dolls && <DollShelf room={room} mine={mine} />}
        {chosen && (
          <div className="rm__game">
            <GameIcon id={chosen.game} size={64} />
            <h2>{registry.get(chosen.game).meta.name}</h2>
            <p>
              {MASTERY[chosen.rank - 1]!.icon} גביע {MASTERY[chosen.rank - 1]!.name}
              {mine && MASTERY[chosen.rank] && ` · עוד ${MASTERY[chosen.rank]!.at - chosen.points} ⭐ ל${MASTERY[chosen.rank]!.name}`}
            </p>
            {chosen.best && (
              <p>
                שיא: <bdi dir="ltr">{formatClock(chosen.best.ms)}</bdi> ברמת {DIFFICULTY_LABEL[chosen.best.d as 1]}
              </p>
            )}
            {onMachine?.(chosen.game) ?? (
              <>
                <button className="k-btn k-btn--primary" onClick={() => navigate(`/stages/${chosen.game}`)}>
                  לשחק
                </button>
                {chosen.best && (
                  <button
                    className="k-btn k-btn--secondary"
                    onClick={() => {
                      const b = chosen.best!;
                      startRace({ game: chosen.game, d: b.d, ms: b.ms, p: b.p ?? [[100, 100]], who: 'השיא שלי', mine: true });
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
      <Sheet open={soon} onClose={() => setSoon(false)} label="המכונות הבאות">
        <Soon onOpen={(g) => navigate(`/stages/${g}`)} />
      </Sheet>
      <TabBar />
    </div>
  );
}

function Thing({ id }: { id: PieceId }) {
  const src = useMemo(() => piece(id).toDataURL(), [id]), { w, h } = PIECE[id], k = Math.min(1.5, 46 / h, 60 / w);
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
