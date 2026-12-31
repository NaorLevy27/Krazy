import { bondAt, CAMP_GAMES, campItem, favourite, krazykAt, MEAL_PRICE, MEALS, mealsOn, readKrazyk, SHOWS, SNACKS, talentOf, type CampGameId, type ShowId, type SnackId } from '@krazy/economy';
import { localDay } from '@krazy/game-sdk';
import { bitUrl, IconBack, PLANT } from '@krazy/ui';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAvatar } from '../app/avatar';
import { AT_CAMP, foundFrom, leaveSnack, leftToday, saveCamp, SNACK_COINS, useCampKept, useMyCamp, type CampOne } from '../app/camp';
import { useForms } from '../app/forms';
import { buzz } from '../app/haptics';
import { sfx } from '../app/sound';
import { useWallet } from '../app/wallet';
import { Coins } from '../components/Coin';
import { NeedsNet } from '../components/Net';
import { Sheet } from '../components/Sheet';
import { useOnline } from '../online/account';
import { Face } from '../online/faces';
import { iso } from '../online/names';
import { friendRoom, useFriendRoom } from '../online/rooms';
import { lookOf } from '../world/AvatarArt';
import { CampGame } from './CampGames';
import { draw, EATS, FLIES, horizon, nooks, painted, trickFor, Z, type Actor, type Pass, type Spark } from './campScene';
import { YUM } from './gardenLines';
import { KrazykPic } from './KrazykPic';

import { shareCanvas } from './shareCard';
import { Show } from './Show';
import { signatureOf } from './signatures';
import { calm } from './walk';
import '../styles/camp.css';

const nameOf = (key: string) => {
  const k = readKrazyk(key)!;
  return krazykAt(k.series, k.i).name;
};
const one = <X,>(l: readonly X[]) => l[Math.floor(Math.random() * l.length)]!;
/** How far a finger strokes before it is enough, in page pixels. */
const ENOUGH = 260;
const TOGETHER = ['ביחד זה הכי כיף!', 'עוד פעם! עוד פעם!', 'מצאתי חבר!'] as const;

/** The camp by the garden, and /camp/<friend>: theirs, with my Krazyk along. */
export function Camp() {
  const { id } = useParams();
  return useWallet().ready ? id ? <Away id={id} key={id} /> : <Home /> : null;
}
function Home() {
  const mine = useMyCamp(), { social } = useOnline(), avatar = useAvatar(), { shelf } = useWallet();
  // The companions of two friends come by, others each day.
  const guests = useMemo(() => {
    const all = (social?.friends ?? []).flatMap((f) => {
      const key = (f.avatar as { buddy?: string } | null)?.buddy;
      return key && readKrazyk(key) ? [{ key, form: 0 as const, shine: false, of: f.name }] : [];
    }), day = Number(localDay().slice(8));
    return all.length <= 2 ? all : [all[day % all.length]!, all[(day + 1) % all.length]!];
  }, [social]);
  return <CampView key={`${shelf.count.size > 0}`} mine={mine} guests={guests} host={null} people={[avatar]} />;
}
function Away({ id }: { id: string }) {
  const { social } = useOnline(), friend = social?.friends.find((f) => f.id === id), card = useFriendRoom(id), mine = useMyCamp(), avatar = useAvatar(), navigate = useNavigate();
  const name = friend?.name ?? card?.name ?? '';
  const theirs = useMemo(() => {
    const buddy = card?.avatar.buddy ?? (friend?.avatar as { buddy?: string } | null)?.buddy, all: readonly CampOne[] = card?.camp?.length ? card.camp : buddy && readKrazyk(buddy) ? [{ key: buddy, form: 0, shine: false }] : [];
    return all.slice(0, 3).map((c) => ({ ...c, of: name }));
  }, [card, friend, name]);
  if (card === undefined || (!friend && !card))
    return (
      <div className="page cmp">
        <header className="hall__top">
          <h1>
            <span>המחנה של חבר</span>
          </h1>
        </header>
        <NeedsNet what="ביקורים אצל חברים" />
        <p className="fr-empty" role="status">
          {card === undefined ? 'בדרך למחנה…' : 'המחנה הזה לא נמצא.'}
        </p>
        <button className="k-btn k-btn--secondary" onClick={() => navigate('/camp')}>
          למחנה שלי
        </button>
      </div>
    );
  return <CampView mine={mine.slice(0, 1)} guests={theirs} host={{ id, name }} people={[avatar, (card?.avatar ?? avatar) as typeof avatar]} />;
}

type Guest = CampOne & { readonly of: string };
interface ViewProps {
  readonly mine: readonly CampOne[];
  readonly guests: readonly Guest[];
  readonly host: { readonly id: string; readonly name: string } | null;
  readonly people: readonly ReturnType<typeof useAvatar>[];
}
function CampView({ mine, guests, host, people }: ViewProps) {
  const navigate = useNavigate(), wallet = useWallet(), kept = useCampKept(), { social } = useOnline(), forms = useForms();
  const canvas = useRef<HTMLCanvasElement>(null), box = useRef<HTMLDivElement>(null), bubble = useRef<HTMLParagraphElement>(null), tags = useRef(new Map<string, HTMLElement>());
  const actors = useRef(new Map<string, Actor>()), size = useRef({ w: 132, h: 180 });
  const pass = useRef<Pass | null>(null), sparks = useRef<Spark[]>([]), cheer = useRef(0), shaken = useRef<{ i: number; at: number } | null>(null);
  const [chosen, setChosen] = useState<string | null>(mine[0]?.key ?? null), [say, setSay] = useState<{ key: string; line: string } | null>(null);
  const [menu, setMenu] = useState<'food' | 'games' | 'who' | 'friends' | null>(null), [hiding, setHiding] = useState<number | null>(null), [photo, setPhoto] = useState<string | null>(null), [note, setNote] = useState('');
  const [play, setPlay] = useState<{ game?: CampGameId; show?: ShowId } | null>(null);
  const day = localDay();

  const all = useMemo(() => [...mine.map((m) => ({ ...m, of: null as string | null })), ...guests.filter((g) => !mine.some((m) => m.key === g.key))], [mine, guests]);
  // Whoever is new walks in from the side; mine first when it is a visit.
  useEffect(() => {
    const { w, h } = size.current, g = horizon(h);
    for (const key of actors.current.keys()) if (!all.some((a) => a.key === key)) actors.current.delete(key);
    all.forEach((a, i) => {
      const had = actors.current.get(a.key), home = { x: w * [0.24, 0.76, 0.5, 0.3, 0.72, 0.5][i % 6]!, y: g + 30 + (h - g - 38) * [0.45, 0.7, 0.85, 0.95, 0.2, 0.5][i % 6]! };
      if (had) return void Object.assign(had, { form: a.form, shine: a.shine, of: a.of });
      actors.current.set(a.key, { ...a, name: nameOf(a.key), x: host && !a.of ? -14 : home.x, y: home.y, tx: home.x, ty: home.y, rest: 2 + i, glad: 0, act: null, meal: null, hid: null });
    });
    setChosen((c) => (c && all.some((a) => a.key === c) ? c : (all[0]?.key ?? null)));
  }, [all, host]);

  const talk = (key: string, line: string) => setSay({ key, line });
  useEffect(() => {
    if (!say) return;
    const t = window.setTimeout(() => setSay(null), 2_800);
    return () => window.clearTimeout(t);
  }, [say]);
  useEffect(() => {
    if (!note) return;
    const t = window.setTimeout(() => setNote(''), 3_000);
    return () => window.clearTimeout(t);
  }, [note]);
  const isMine = (key: string) => wallet.shelf.count.has(key) && mine.some((m) => m.key === key);
  /** A day at the camp brings it closer, once; and once more for the thing it loves. */
  const earn = (key: string, loved = false) => void (isMine(key) && wallet.buyOnce(campItem(key, day, loved), 0).then((r) => r.ok && setNote(loved ? `${nameOf(key)} עשה מה שהוא הכי אוהב 💗💗` : `${nameOf(key)} קרוב אליך יותר 💗`)));
  const trick = (a: Actor) => {
    a.act = { kind: trickFor(a.key), at: performance.now() };
    a.tx = a.x;
    a.ty = a.y;
    a.rest = 3.5;
  };
  // At a friend's they meet: mine goes to theirs, and both are glad.
  const met = useRef(false);
  useEffect(() => {
    if (!host || met.current || !guests.length || !mine.length) return;
    const t = window.setTimeout(() => {
      const a = actors.current.get(mine[0]!.key), b = actors.current.get(guests[0]!.key);
      if (!a || !b) return;
      met.current = true;
      (a.tx = b.x - 26), (a.ty = b.y), (a.rest = 6), (b.rest = 6);
      window.setTimeout(() => {
        trick(a), trick(b);
        (a.glad = b.glad = performance.now() + 4_000), sfx.voice(a.key), window.setTimeout(() => sfx.voice(b.key), 350);
        talk(b.key, signatureOf(b.key).hi);
        earn(a.key);
      }, 2_200);
    }, 700);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [host, guests, mine]);

  /* ---------- every frame ---------- */
  const looks = useMemo(() => people.map((p) => lookOf(p)), [people]);
  const art = useMemo(() => {
    const p = chosen ? kept.art?.[chosen] : null, any = p ?? Object.values(kept.art ?? {})[0];
    return any && !host ? painted(any) : null;
  }, [kept.art, chosen, host]);
  const live = useRef({ looks, art, chosen, say, hiding });
  live.current = { looks, art, chosen, say, hiding };
  useEffect(() => {
    const cv = canvas.current!, el = box.current!, g = cv.getContext('2d');
    if (!g) return;
    let raf = 0, was = performance.now();
    const still = calm(), fit = () => {
      const w = Math.ceil(el.clientWidth / Z), h = Math.ceil(el.clientHeight / Z);
      (cv.width = w), (cv.height = h), (cv.style.width = `${w * Z}px`), (cv.style.height = `${h * Z}px`);
      size.current = { w, h };
      for (const a of actors.current.values()) (a.x = Math.min(a.x, w - 12)), (a.y = Math.max(horizon(h) + 24, Math.min(a.y, h - 6))), (a.tx = Math.min(a.tx, w - 12)), (a.ty = Math.max(horizon(h) + 24, Math.min(a.ty, h - 6)));
    };
    fit();
    const seen = new ResizeObserver(fit);
    seen.observe(el);
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - was) / 1000), q = live.current, { w, h } = size.current;
      was = now;
      for (const a of actors.current.values()) {
        if (a.meal && now - a.meal.at > EATS) a.meal = null;
        if (a.hid !== null || a.meal) continue;
        const dx = a.tx - a.x, dy = a.ty - a.y, d = Math.hypot(dx, dy);
        if (d > 1) {
          const s = Math.min(d, dt * (a.glad > now ? 46 : 26));
          (a.x += (dx / d) * s), (a.y += (dy / d) * s);
        } else if ((a.rest -= dt) <= 0 && !pass.current && !still) {
          a.rest = 3 + Math.random() * 6;
          const other = [...actors.current.values()].filter((o) => o !== a);
          // Often to one of the others, and then they play a moment.
          if (other.length && Math.random() < 0.28) {
            const o = one(other);
            (a.tx = Math.max(12, Math.min(w - 12, o.x + (a.x < o.x ? -24 : 24)))), (a.ty = o.y), (a.glad = o.glad = now + 3_200), (o.rest = 4);
          } else {
            // Somewhere with room: the whole ground is theirs.
            const spots = Array.from({ length: 8 }, () => ({ x: 16 + Math.random() * (w - 32), y: horizon(h) + 26 + Math.random() * (h - horizon(h) - 34) })), room = (p: { x: number; y: number }) => Math.min(...other.map((o) => Math.hypot((o.tx - p.x) * 0.8, o.ty - p.y)), 60);
            const best = spots.sort((p, q2) => room(q2) - room(p))[0]!;
            (a.tx = best.x), (a.ty = best.y);
          }
        }
      }
      // Nobody stands on anybody.
      const list = [...actors.current.values()].filter((a) => a.hid === null);
      for (const a of list) for (const b of list) {
        if (a === b || Math.abs(a.x - b.x) > 20 || Math.abs(a.y - b.y) > 12 || a.meal) continue;
        const push = (a.x === b.x ? (a.key < b.key ? -1 : 1) : Math.sign(a.x - b.x)) * 22 * dt, still_ = Math.hypot(a.tx - a.x, a.ty - a.y) <= 1;
        a.x = Math.max(12, Math.min(w - 12, a.x + push));
        if (still_) (a.tx = a.x), (a.y = Math.max(horizon(h) + 24, Math.min(h - 5, a.y + Math.sign(a.y - b.y || (a.key < b.key ? -1 : 1)) * 8 * dt))), (a.ty = a.y);
      }
      const p = pass.current, to = p && actors.current.get(p.to);
      if (p && (!to || now - p.at > FLIES)) {
        if (to) (to.act = { kind: 'hop', at: now }), (to.glad = now + 1_600), sfx.pop();
        const next = [...actors.current.values()].filter((a) => a.key !== p.to), from = to ? { x: to.x, y: to.y } : p.from;
        pass.current = p.left > 0 && to ? { from: next.length ? from : { x: 18, y: h * 0.6 }, to: next.length ? one(next).key : p.to, at: now, left: p.left - 1 } : null;
        if (pass.current) sfx.tick();
      }
      sparks.current = sparks.current.filter((s) => now - s.at < 900);
      const g0 = horizon(h);
      draw(g, w, h, now, { actors: [...actors.current.values()], people: q.looks.map((look, i) => ({ look, x: i ? w - 34 : Math.round(w * 0.6), y: g0 + (i ? 30 : 16) })), art: q.art, pass: pass.current, sparks: sparks.current, chosen: q.hiding === null ? q.chosen : null, cheer: cheer.current, shaken: shaken.current }, still);
      for (const [key, el] of tags.current) {
        const a = actors.current.get(key);
        if (a) (el.style.transform = `translate(-50%, 0) translate(${Math.round(a.x * Z)}px, ${Math.round(a.y * Z + 2)}px)`), (el.style.visibility = a.hid !== null ? 'hidden' : '');
      }
      const who = q.say && actors.current.get(q.say.key);
      if (who && bubble.current) bubble.current.style.transform = `translate(-50%, -100%) translate(${Math.max(80, Math.min(w * Z - 80, who.x * Z))}px, ${(who.y - 32) * Z}px)`;
    };
    raf = requestAnimationFrame(frame);
    return () => (cancelAnimationFrame(raf), seen.disconnect());
  }, []);

  /* ---------- what one does ---------- */
  const at = (e: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / Z, y: (e.clientY - r.top) / Z };
  };
  const hit = (p: { x: number; y: number }) => [...actors.current.values()].filter((a) => a.hid === null && Math.abs(a.x - p.x) < 15 && p.y > a.y - 30 && p.y < a.y + 4).sort((a, b) => b.y - a.y)[0];
  const stroke = useRef<{ key: string; gone: number; x: number; y: number; done: boolean } | null>(null);
  const down = (e: React.PointerEvent) => {
    const p = at(e), a = hit(p);
    if (hiding !== null) return seek(p);
    if (a) {
      stroke.current = { key: a.key, gone: 0, x: e.clientX, y: e.clientY, done: false };
      e.currentTarget.setPointerCapture(e.pointerId);
      (a.tx = a.x), (a.ty = a.y), (a.rest = 3);
      return setChosen(a.key);
    }
    const mover = chosen ? actors.current.get(chosen) : null;
    if (mover && p.y > horizon(size.current.h) + 10) (mover.tx = Math.max(12, Math.min(size.current.w - 12, p.x))), (mover.ty = Math.max(horizon(size.current.h) + 24, Math.min(size.current.h - 5, p.y))), (mover.rest = 3), sfx.tick();
  };
  const move = (e: React.PointerEvent) => {
    const s = stroke.current, a = s && actors.current.get(s.key);
    if (!s || !a || hit(at(e))?.key !== s.key) return;
    const d = Math.hypot(e.clientX - s.x, e.clientY - s.y);
    if (d < 9) return;
    (s.x = e.clientX), (s.y = e.clientY), (s.gone += d), (a.glad = performance.now() + 700), (a.rest = 3);
    if (sparks.current.length < 14) sparks.current.push({ ...at(e), at: performance.now() });
    buzz(6);
    if (s.done || s.gone < ENOUGH) return;
    s.done = true;
    a.glad = performance.now() + 3_500;
    sfx.voice(a.key, true, a.form);
    talk(a.key, one(['מממ… פה, כן', 'אפשר עוד קצת?', signatureOf(a.key).tap]));
    earn(a.key);
  };
  const up = () => {
    const s = stroke.current, a = s && actors.current.get(s.key);
    stroke.current = null;
    if (s && a && s.gone < 12) trick(a), sfx.voice(a.key, true, a.form), talk(a.key, signatureOf(a.key).tap);
  };
  const ball = () => {
    const now = performance.now(), list = [...actors.current.values()];
    if (!list.length || pass.current) return;
    for (const a of list) (a.tx = a.x), (a.ty = a.y);
    cheer.current = now + 900;
    pass.current = { from: { x: size.current.w * 0.55, y: horizon(size.current.h) + 16 }, to: (list.find((a) => a.key === chosen) ?? list[0]!).key, at: now, left: 8 };
    sfx.slip();
    window.setTimeout(() => (list.length > 1 && talk(list[1]!.key, one(TOGETHER)), list.forEach((a) => earn(a.key))), 3_600);
  };
  const hide = () => {
    const spots = nooks(size.current.w, size.current.h).map((_, i) => i).sort(() => Math.random() - 0.5), list = [...actors.current.values()].slice(0, 4);
    if (!list.length) return;
    pass.current = null;
    list.forEach((a, i) => ((a.hid = spots[i]!), (a.act = null), (a.meal = null)));
    setSay(null);
    setHiding(list.length);
    sfx.melt();
  };
  const seek = (p: { x: number; y: number }) => {
    const spots = nooks(size.current.w, size.current.h), i = spots.map((n, k) => ({ k, n, in: Math.abs(p.x - n.x) < PLANT[n.id].w / 2 + 6 && p.y < n.y + 5 && p.y > n.y - PLANT[n.id].h - 4 })).filter((x) => x.in).sort((a, b) => b.n.y - a.n.y)[0]?.k;
    if (i === undefined) return;
    shaken.current = { i, at: performance.now() };
    const a = [...actors.current.values()].find((x) => x.hid === i);
    if (!a) return sfx.thud();
    const n = spots[i]!;
    (a.hid = null), (a.x = n.x), (a.y = Math.max(horizon(size.current.h) + 24, n.y + 2)), (a.tx = size.current.w * (0.25 + Math.random() * 0.5)), (a.ty = size.current.h * 0.8), (a.glad = performance.now() + 3_000);
    sfx.voice(a.key);
    buzz(14);
    talk(a.key, 'מצאת אותי!');
    earn(a.key);
    const left = [...actors.current.values()].filter((x) => x.hid !== null).length;
    if (left) return setHiding(left);
    setHiding(null);
    sfx.win();
    cheer.current = performance.now() + 2_000;
  };
  const stopHiding = () => {
    for (const a of actors.current.values()) a.hid = null;
    setHiding(null);
  };
  const feed = async (snack: SnackId) => {
    const a = chosen ? actors.current.get(chosen) : null;
    if (!a || !isMine(a.key) || a.meal) return;
    const how = await wallet.feed(a.key, snack);
    if (!how) return;
    a.act = null;
    a.meal = { snack, at: performance.now() };
    [0, 500, 1_000].forEach((ms) => window.setTimeout(sfx.pop, ms));
    window.setTimeout(() => ((a.glad = performance.now() + 2_500), talk(a.key, how === 'loved' ? 'זה! זה האהוב עליי!' : one(YUM)), how === 'loved' && sfx.win()), EATS);
  };
  const snap = () => {
    const from = canvas.current!, k = 6, el = document.createElement('canvas'), g = el.getContext('2d');
    el.width = from.width * k + 60;
    el.height = from.height * k + 190;
    if (!g) return;
    g.imageSmoothingEnabled = false;
    (g.fillStyle = '#fff8e8'), g.fillRect(0, 0, el.width, el.height), g.drawImage(from, 30, 30, from.width * k, from.height * k);
    (g.fillStyle = '#2a1a78'), (g.textAlign = 'center'), (g.direction = 'rtl'), (g.font = "400 62px 'Krazy Pixel', 'Rubik Variable', sans-serif");
    g.fillText(host ? `אצל ${iso(host.name)} במחנה` : 'במחנה שלנו', el.width / 2, el.height - 92);
    (g.font = "700 34px 'Rubik Variable', sans-serif"), g.fillText(`${[...actors.current.values()].map((a) => a.name).slice(0, 4).join(' · ')} · Krazy`, el.width / 2, el.height - 38, el.width - 60);
    shot.current = el;
    sfx.coinIn();
    buzz(20);
    for (const a of actors.current.values()) a.glad = performance.now() + 1_500;
    setPhoto(el.toDataURL('image/png'));
  };
  const shot = useRef<HTMLCanvasElement | null>(null);

  // What friends left here, looked for once.
  const [found, setFound] = useState<{ id: string; name: string } | null>(null), me = social?.me.id;
  useEffect(() => {
    if (host || !me || !social) return;
    let alive = true;
    void (async () => {
      for (const f of social.friends.slice(0, 8)) {
        const card = await friendRoom(f.id).catch(() => null), id = foundFrom(card, f.id, me, wallet.bonusIds);
        if (id && alive) return setFound({ id, name: f.name });
      }
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [host, me, social?.friends.length, wallet.bonusIds.size]);

  const pick = chosen ? all.find((a) => a.key === chosen) : null, own = pick && !pick.of ? pick : null, bond = own ? bondAt(wallet.points.get(own.key) ?? 0) : null;
  const player = own ?? mine[0] ?? null, meals = own ? MEALS - mealsOn(wallet.purchases, own.key, day) : 0;
  if (play && player) {
    const done = () => setPlay(null);
    return play.game ? (
      <CampGame id={play.game} who={player} onEarn={(loved) => (earn(player.key), loved && earn(player.key, true))} onClose={done} />
    ) : (
      <Show id={play.show!} who={player} others={all.filter((a) => a.key !== player.key)} onEarn={() => earn(player.key)} onClose={done} />
    );
  }
  return (
    <div className="page cmp">
      <header className="cmp__top">
        <button className="icon-btn" onClick={() => navigate(host ? '/camp' : '/shelf')} aria-label={host ? 'למחנה שלי' : 'לגן'}>
          <IconBack />
        </button>
        <h1>{host ? <>המחנה של {iso(host.name)}</> : 'המחנה'}</h1>
        {!host && (
          <button className="cmp__small" onClick={() => setMenu('who')}>
            מי בא?
          </button>
        )}
        <button className="cmp__small" onClick={() => setMenu('friends')}>
          👥 לבקר
        </button>
      </header>

      <div ref={box} className={`cmp__view ${hiding !== null ? 'is-hide' : ''}`}>
        <canvas ref={canvas} role="img" aria-label={`במחנה: ${all.map((a) => nameOf(a.key)).join(', ')}. מעבירים אצבע על קרייזיק כדי ללטף`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => (stroke.current = null)} />
        {all.filter((a) => a.of).map((a) => (
          <small key={a.key} className="cmp__tag" ref={(el) => void (el ? tags.current.set(a.key, el) : tags.current.delete(a.key))}>
            {nameOf(a.key)}
            {!host && <> של {iso(a.of!)}</>}
          </small>
        ))}
        {say && (
          <p ref={bubble} className="cmp__say" role="status">
            {say.line}
          </p>
        )}
        {hiding !== null && (
          <p className="cmp__hint" role="status">
            🙈 מתחבאים {hiding}. איפה משהו זז?
            <button onClick={stopHiding}>די</button>
          </p>
        )}
        {note && hiding === null && <p className="cmp__note" role="status">{note}</p>}
        {found && hiding === null && (
          <button className="cmp__found" onClick={() => (void wallet.present(found.id, SNACK_COINS), sfx.reveal('rare'), setNote(`${iso(found.name)} השאיר לך חטיף: +${SNACK_COINS} 🪙`), setFound(null))}>
            🎁 {iso(found.name)} השאיר לך משהו. לפתוח
          </button>
        )}
        {!all.length && (
          <div className="gdn__empty">
            <b>המדורה דולקת, ואין עדיין מי שישב לידה</b>
            <button className="k-btn k-btn--primary" onClick={() => navigate('/arcade/claw')}>
              למנוף, לתפוס קרייזיק
            </button>
          </div>
        )}
      </div>

      {menu === 'food' && own ? (
        <div className="cmp__food">
          {SNACKS.map((s) => (
            <button key={s.id} disabled={meals <= 0 || wallet.coins < MEAL_PRICE} onClick={() => void feed(s.id)} aria-label={`להאכיל ב${s.name}`}>
              <img className="kzk" src={bitUrl(s.id)} width={33} height={33} alt="" />
              {wallet.purchases.some((p) => p.itemId.startsWith(`meal:${own.key}:`) && p.itemId.endsWith(`:${favourite(own.key)}`)) && s.id === favourite(own.key) && <em>♥</em>}
            </button>
          ))}
          <p>{meals <= 0 ? 'אין מקום בבטן. מחר שוב' : <><Coins n={MEAL_PRICE} size={13} /> לביס<br />עוד {meals} היום</>}</p>
          <button className="cmp__x" onClick={() => setMenu(null)} aria-label="סגירה">
            ✕
          </button>
        </div>
      ) : (
        <p className="cmp__who">
          {pick ? (
            <>
              <b>{nameOf(pick.key)}</b> {pick.of ? <>של {iso(pick.of)}</> : bond?.now ? `${bond.now.icon} ${bond.now.name}` : 'עוד לא מכירים'}
              {bond?.next && (
                <i>
                  <i style={{ width: `${((bond.treats - (bond.now?.at ?? 0)) / (bond.next.at - (bond.now?.at ?? 0))) * 100}%` }} />
                </i>
              )}
              {bond?.next && (
                <bdi dir="ltr">
                  {bond.treats}/{bond.next.at}
                </bdi>
              )}
            </>
          ) : (
            ' '
          )}
        </p>
      )}
      <nav className="cmp__acts" aria-label="מה עושים">
        {host ? (
          <button disabled={leftToday(kept, host.id)} onClick={() => (leaveSnack(kept, host.id), sfx.coinIn(), setNote(`השארת חטיף. ${iso(host.name)} ימצא אותו במחנה`))}>
            <span aria-hidden="true">🎁</span>
            {leftToday(kept, host.id) ? 'השארת היום' : 'להשאיר חטיף'}
          </button>
        ) : (
          <button disabled={!own} aria-pressed={menu === 'food'} onClick={() => setMenu(menu === 'food' ? null : 'food')}>
            <span aria-hidden="true">🍓</span>
            להאכיל
          </button>
        )}
        <button disabled={!all.length || hiding !== null} onClick={ball}>
          <span aria-hidden="true">🎾</span>
          {host ? 'לשחק יחד' : 'כדור'}
        </button>
        <button disabled={!all.length || hiding !== null} onClick={hide}>
          <span aria-hidden="true">🙈</span>
          מחבואים
        </button>
        <button onClick={snap}>
          <span aria-hidden="true">📸</span>
          לצלם
        </button>
      </nav>
      <button className="cmp__fair" disabled={!player || hiding !== null} onClick={() => setMenu('games')}>
        🎪 משחקים ותצוגות{player && <small>עם {nameOf(player.key)}, וסרט למדף</small>}
      </button>

      <Sheet open={menu === 'games'} onClose={() => setMenu(null)} label="משחקים ותצוגות">
        {menu === 'games' && player && (
          <div className="cmp__menu">
            <h2>לשחק עם {nameOf(player.key)}</h2>
            <div>
              {CAMP_GAMES.map((g) => (
                <button key={g.id} onClick={() => (setMenu(null), setPlay({ game: g.id }))}>
                  <span aria-hidden="true">{g.icon}</span>
                  <b>{g.name}</b>
                  {talentOf(player.key) === g.id && <em>הכי אוהב 💗</em>}
                </button>
              ))}
            </div>
            <h2>תצוגות, כולם מקבלים סרט</h2>
            <div className="is-shows">
              {SHOWS.map((s) => (
                <button key={s.id} onClick={() => (setMenu(null), setPlay({ show: s.id }))}>
                  <span aria-hidden="true">{s.icon}</span>
                  <b>{s.name}</b>
                </button>
              ))}
            </div>
          </div>
        )}
      </Sheet>
      <Sheet open={menu === 'who'} onClose={() => setMenu(null)} label="מי במחנה">
        {menu === 'who' && (
          <div className="cmp__menu">
            <h2>
              מי במחנה? <small>עד {AT_CAMP}</small>
            </h2>
            <div className="is-who">
              {[...wallet.shelf.count.keys()].filter((k) => readKrazyk(k)).map((key) => {
                const k = readKrazyk(key)!, on = mine.some((m) => m.key === key);
                return (
                  <button key={key} aria-pressed={on} onClick={() => saveCamp({ who: on ? (mine.length > 1 ? mine.filter((m) => m.key !== key).map((m) => m.key) : [key]) : [...mine.map((m) => m.key), key].slice(-AT_CAMP) })}>
                    <KrazykPic machine={k.series} i={k.i} how={wallet.shelf.shining.has(key) ? 'shine' : ''} form={forms(key)} size={52} mute />
                    <b>{nameOf(key)}</b>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </Sheet>
      <Sheet open={menu === 'friends'} onClose={() => setMenu(null)} label="לבקר במחנה של חבר">
        {menu === 'friends' && (
          <div className="cmp__menu">
            <h2>לבקר במחנה של…</h2>
            <NeedsNet what="ביקורים אצל חברים" />
            {(social?.friends ?? []).filter((f) => f.id !== host?.id).map((f) => (
              <button key={f.id} className="cmp__friend" onClick={() => (setMenu(null), navigate(`/camp/${f.id}`))}>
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
      <Sheet open={photo !== null} onClose={() => setPhoto(null)} label="התמונה">
        {photo && (
          <div className="cmp__photo">
            <img src={photo} alt="התמונה מהמחנה" />
            <button className="k-btn k-btn--primary" onClick={() => void shareCanvas(shot.current!, 'krazy-camp.png', 'מהמחנה שלנו ב-Krazy 🏕️').then((r) => (r === 'saved' || r === 'shared') && setPhoto(null))}>
              לשתף או לשמור
            </button>
          </div>
        )}
      </Sheet>
    </div>
  );
}
