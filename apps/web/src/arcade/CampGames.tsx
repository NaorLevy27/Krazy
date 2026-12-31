import { CAMP_GAMES, krazykAt, PLAY_RIBBONS, readKrazyk, ribbonItem, talentOf, type CampGameId } from '@krazy/economy';
import { bit, IconBack, plant } from '@krazy/ui';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { ART, goodArt, PAINTS, saveCamp, useCampKept, type CampOne } from '../app/camp';
import { buzz } from '../app/haptics';
import { sfx } from '../app/sound';
import { useWallet } from '../app/wallet';
import { Confetti } from '../components/Confetti';
import { backdrop, horizon, picture, Z } from './campScene';
import { KrazykPic } from './KrazykPic';
import { RibbonPic } from './Ribbons';
import { signatureOf } from './signatures';

/*
 * Small games at the camp. A slip costs nothing and stops nothing: every one of them runs to its
 * end, and ends in a ribbon. How it went only picks which.
 */
export type Grade = 0 | 1 | 2;
export const gradeOf = (share: number): Grade => (share >= 0.75 ? 2 : share >= 0.45 ? 1 : 0);
interface GameProps {
  readonly who: CampOne;
  onEnd(grade: Grade, line: string): void;
}
export function CampGame({ id, who, onEarn, onClose }: { id: CampGameId; who: CampOne; onEarn(loved: boolean): void; onClose(): void }) {
  const wallet = useWallet(), game = CAMP_GAMES.find((g) => g.id === id)!, k = readKrazyk(who.key)!, name = krazykAt(k.series, k.i).name, loved = talentOf(who.key) === id;
  const [turn, setTurn] = useState(0), [on, setOn] = useState(false), [end, setEnd] = useState<{ grade: Grade; line: string } | null>(null);
  const over = (grade: Grade, line: string) => {
    if (end) return;
    setOn(false);
    setEnd({ grade, line });
    sfx.win();
    buzz([20, 30, 40]);
    void wallet.buyOnce(ribbonItem(id, who.key, grade), 0);
    onEarn(loved);
  };
  const Play = PLAY[id], ribbon = end && PLAY_RIBBONS[end.grade]!;
  return (
    <div className="page cmp is-game">
      <header className="cmp__top">
        <button className="icon-btn" onClick={onClose} aria-label="למחנה">
          <IconBack />
        </button>
        <h1>
          {game.icon} {game.name}
        </h1>
      </header>
      {on ? (
        <Play key={turn} who={who} onEnd={over} />
      ) : end && ribbon ? (
        <div className="cmp__end">
          <Confetti pieces={24} balloons={0} />
          <div className="cmp__got">
            <KrazykPic machine={k.series} i={k.i} how={who.shine ? 'shine' : ''} form={who.form} face="happy" size={140} className="is-bob" mute />
            <RibbonPic color={ribbon.color} icon={game.icon} size={76} />
          </div>
          <h2>{ribbon.name}!</h2>
          <p>{end.line}</p>
          <p className="cmp__quote">״{signatureOf(who.key).won}״</p>
          <button className="k-btn k-btn--primary" onClick={() => (setEnd(null), setTurn(turn + 1), setOn(true))}>
            עוד פעם
          </button>
          <button className="k-btn k-btn--secondary" onClick={onClose}>
            חזרה למחנה
          </button>
        </div>
      ) : (
        <div className="cmp__end">
          <KrazykPic machine={k.series} i={k.i} how={who.shine ? 'shine' : ''} form={who.form} size={140} className="is-bob" mute />
          <h2>{game.how}</h2>
          <p>{loved ? `זה מה ש${name} הכי אוהב לעשות 💗` : `${name} מוכן!`}</p>
          <p className="cmp__quote">אי אפשר להפסיד כאן. בסוף תמיד מחכה סרט.</p>
          <button className="k-btn k-btn--primary" autoFocus onClick={() => (sfx.coinIn(), setOn(true))}>
            מתחילים!
          </button>
        </div>
      )}
    </div>
  );
}

type Frame = (g: CanvasRenderingContext2D, w: number, h: number, now: number, dt: number) => void;
/** A canvas that fills its box and calls `frame` for every picture; the last `frame` given is the one used. */
function useStage(frame: Frame): { box: RefObject<HTMLDivElement>; cv: RefObject<HTMLCanvasElement> } {
  const box = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement>(null), f = useRef(frame);
  f.current = frame;
  useEffect(() => {
    const el = box.current!, c = cv.current!, g = c.getContext('2d');
    if (!g) return;
    const fit = () => {
      (c.width = Math.ceil(el.clientWidth / Z)), (c.height = Math.ceil(el.clientHeight / Z));
      (c.style.width = `${c.width * Z}px`), (c.style.height = `${c.height * Z}px`), (g.imageSmoothingEnabled = false);
    };
    fit();
    const seen = new ResizeObserver(fit);
    seen.observe(el);
    let raf = 0, was = performance.now();
    const go = (now: number) => {
      raf = requestAnimationFrame(go);
      const dt = Math.min(0.05, (now - was) / 1000);
      was = now;
      if (c.width > 20 && c.height > 20) f.current(g, c.width, c.height, now, dt);
    };
    raf = requestAnimationFrame(go);
    return () => (cancelAnimationFrame(raf), seen.disconnect());
  }, []);
  return { box, cv };
}
const ground = (g: CanvasRenderingContext2D, w: number, h: number) => (g.drawImage(backdrop(w, h, new Date().getHours()), 0, 0), void 0);
const words = (g: CanvasRenderingContext2D, text: string, x: number, y: number, color = '#fff') => ((g.font = "700 11px 'Rubik Variable', sans-serif"), (g.textAlign = 'center'), (g.fillStyle = '#120a34'), g.fillText(text, x + 1, y + 1), (g.fillStyle = color), g.fillText(text, x, y));
const bar = (g: CanvasRenderingContext2D, w: number, share: number, color = '#ff5ca8') => ((g.fillStyle = '#120a34'), g.fillRect(6, 5, w - 12, 5), (g.fillStyle = color), g.fillRect(7, 6, Math.round((w - 14) * Math.max(0, Math.min(1, share))), 3));

/* ---------- the rope ---------- */
const TURNS = 16;
function Rope({ who, onEnd }: GameProps) {
  const s = useRef({ p: 0, n: 0, good: 0, up: 0, v: 0, passed: false, say: '', at: 0, over: false });
  const jump = () => {
    if (s.current.up <= 0) (s.current.v = 92), (s.current.up = 0.01), sfx.tap();
  };
  const { box, cv } = useStage((g, w, h, now, dt) => {
    const q = s.current, period = 1.5 - Math.min(0.6, q.n * 0.045);
    q.p += dt / period;
    if (q.up > 0) (q.up += q.v * dt), (q.v -= 300 * dt), q.up <= 0 && ((q.up = 0), (q.v = 0));
    // At the bottom half way round: over it, or a tickle on the feet.
    if (q.p > 0.5 && !q.passed) {
      q.passed = true;
      q.n++;
      const ok = q.up > 2;
      if (ok) q.good++, sfx.pad(q.good % 9), buzz(6);
      else sfx.slip();
      (q.say = ok ? ['יופי!', 'הופ!', 'עוד!'][q.good % 3]! : 'אופס, ממשיכים'), (q.at = now);
    }
    if (q.p >= 1) (q.p -= 1), (q.passed = false);
    if (q.n >= TURNS && !q.over && q.p > 0.8) return (q.over = true), onEnd(gradeOf(q.good / TURNS), `${q.good} קפיצות יחד`);
    ground(g, w, h);
    const x = Math.round(w / 2), y = Math.round(h * 0.7), a = q.p * Math.PI * 2, swing = -Math.cos(a), front = Math.sin(a) < 0;
    const rope = () => {
      for (let i = 0; i <= 40; i++) {
        const t = i / 40, X = 14 + (w - 28) * t, Y = y - 24 + Math.sin(t * Math.PI) * swing * 32;
        (g.fillStyle = i % 4 < 2 ? '#ffd23f' : '#ff5ca8'), g.fillRect(Math.round(X), Math.round(Y), 3, 3);
      }
    };
    g.drawImage(plant('bush'), 2, y - 24), g.drawImage(plant('bush'), w - 20, y - 24);
    if (!front) rope();
    (g.fillStyle = 'rgba(8,3,30,.3)'), g.fillRect(x - 10, y + 7, 20, 4);
    g.drawImage(picture(who, now - q.at < 350 ? (q.say.startsWith('א') ? 'wow' : 'happy') : ''), x - 14, Math.round(y - 18 - q.up));
    if (front) rope();
    if (now - q.at < 600) words(g, q.say, x, y - 62);
    bar(g, w, q.n / TURNS);
  });
  return (
    <div ref={box} className="cmp__view" onPointerDown={jump}>
      <canvas ref={cv} aria-hidden="true" />
      <button className="cmp__tap" onPointerDown={(e) => (e.stopPropagation(), jump())} onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && jump()}>
        לקפוץ!
      </button>
    </div>
  );
}

/* ---------- fruit ---------- */
const FRUIT = 26;
function Catch({ who, onEnd }: GameProps) {
  const s = useRef({ x: -1, to: -1, next: 0, made: 0, gone: 0, got: 0, glad: 0, over: false, all: [] as { id: 'berry' | 'melon' | 'cookie' | 'heart'; x: number; y: number; v: number }[] });
  const { box, cv } = useStage((g, w, h, now, dt) => {
    const q = s.current, floor = h - 16;
    if (q.x < 0) (q.x = w / 2), (q.to = w / 2);
    q.x += Math.max(-150 * dt, Math.min(150 * dt, q.to - q.x));
    q.next -= dt;
    if (q.next <= 0 && q.made < FRUIT) {
      q.made++;
      q.next = 0.95 - q.made * 0.015;
      const from = q.all.at(-1)?.x ?? w / 2;
      // Never further than can be reached.
      q.all.push({ id: q.made % 9 === 0 ? 'heart' : (['berry', 'melon', 'cookie'] as const)[q.made % 3]!, x: Math.max(10, Math.min(w - 10, from + (Math.random() - 0.5) * w * 0.9)), y: -8, v: 46 + q.made * 1.3 });
    }
    for (const f of [...q.all]) {
      f.y += f.v * dt;
      const got = f.y > floor - 26 && f.y < floor && Math.abs(f.x - q.x) < 17;
      if (!got && f.y < h + 8) continue;
      q.all.splice(q.all.indexOf(f), 1);
      q.gone++;
      if (got) q.got++, (q.glad = now + 380), sfx.pad(q.got % 9), buzz(6);
    }
    if (q.gone >= FRUIT && !q.over) return (q.over = true), onEnd(gradeOf(q.got / FRUIT), `תפסתם ${q.got} דברים טעימים`);
    ground(g, w, h);
    for (const x of [4, w - 40]) g.drawImage(plant('tree'), x, horizon(h) - 30);
    (g.fillStyle = 'rgba(8,3,30,.3)'), g.fillRect(Math.round(q.x) - 10, floor - 1, 20, 4);
    g.drawImage(picture(who, now < q.glad ? 'wow' : 'happy'), Math.round(q.x) - 14, floor - 27);
    for (const f of q.all) g.drawImage(bit(f.id), Math.round(f.x) - 5, Math.round(f.y) - 5);
    words(g, String(q.got), 16, 26, '#ffd23f');
    bar(g, w, q.gone / FRUIT, '#5fd38d');
  });
  const move = (e: React.PointerEvent) => (s.current.to = Math.max(10, Math.min(cv.current!.width - 10, (e.clientX - box.current!.getBoundingClientRect().left) / Z)));
  return (
    <div ref={box} className="cmp__view" onPointerDown={move} onPointerMove={move}>
      <canvas ref={cv} aria-hidden="true" />
    </div>
  );
}

/* ---------- the dance ---------- */
/** Columns by the beat: a dot is a rest. */
const STEPS = '0.1.2.1.0.0.2.1.01.12.10.21.0.2.1.0.01212.10.2.1.0.1.012.';
const BEAT = 0.42, FALL = 1.9, HIT = 0.19, PAD = ['#ff5ca8', '#ffd23f', '#5ce1e6'] as const, STEP = ['right', 'hop', 'left'] as const;
function Dance({ who, onEnd }: GameProps) {
  const notes = useRef([...STEPS].flatMap((c, i) => (c === '.' ? [] : [{ col: Number(c), t: 2 + i * BEAT * 0.62, hit: false, missed: false }])));
  const s = useRef({ t: 0, beat: -1, good: 0, move: '' as '' | (typeof STEP)[number], at: 0, lit: [0, 0, 0], over: false });
  const press = (col: number) => {
    const q = s.current, n = notes.current.find((x) => x.col === col && !x.hit && !x.missed && Math.abs(x.t - q.t) < HIT);
    q.lit[col] = performance.now();
    if (!n) return;
    (n.hit = true), q.good++, (q.move = STEP[col]!), (q.at = performance.now());
    sfx.pad([0, 2, 4][col]! + (q.good % 3));
    buzz(8);
  };
  const { box, cv } = useStage((g, w, h, now, dt) => {
    const q = s.current, all = notes.current, line = h - 20, end = all.at(-1)!.t;
    q.t += dt;
    const beat = Math.floor(q.t / (BEAT * 1.24));
    if (beat !== q.beat) (q.beat = beat), beat % 2 ? sfx.tick() : sfx.thud();
    for (const n of all) if (!n.hit && !n.missed && q.t - n.t > HIT) n.missed = true;
    if (q.t > end + 0.9 && !q.over) return (q.over = true), onEnd(gradeOf(q.good / all.length), `${q.good} צעדים בדיוק על הקצב`);
    ground(g, w, h);
    // A floor of lights.
    const top = Math.round(h * 0.4);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 6; x++) (g.fillStyle = ['#d1268b', '#2a1a78', '#1479b8', '#5a42c8'][(x + y + beat) % 4]!), g.fillRect(Math.round(w / 2 - 36 + x * 12), top - 14 + y * 6, 11, 5);
    const since = now - q.at, on = since < 260;
    g.drawImage(picture(who, on ? 'happy' : ''), Math.round(w / 2 - 14 + (on ? (q.move === 'left' ? -9 : q.move === 'right' ? 9 : 0) : 0)), Math.round(top - 28 - (on ? Math.sin((since / 260) * Math.PI) * 9 : beat % 2)));
    const lane = Math.min(34, (w - 20) / 3), x0 = w / 2 - lane * 1.5;
    PAD.forEach((c, i) => {
      const x = Math.round(w / 2 + (1 - i) * lane - lane / 2);
      (g.globalAlpha = now - q.lit[i]! < 140 ? 0.6 : 0.22), (g.fillStyle = c), g.fillRect(x + 1, top + 14, lane - 2, h - top - 14), (g.globalAlpha = 1);
    });
    (g.fillStyle = '#fff'), g.fillRect(Math.round(x0), line, Math.round(lane * 3), 2);
    for (const n of all) {
      const k = 1 - (n.t - q.t) / FALL;
      if (n.hit || k < 0 || k > 1.12) continue;
      const x = Math.round(w / 2 + (1 - n.col) * lane), y = Math.round(top + 14 + (line - top - 14) * k);
      (g.fillStyle = '#120a34'), g.fillRect(x - 9, y - 4, 18, 8), (g.fillStyle = n.missed ? '#6b5bb5' : PAD[n.col]!), g.fillRect(x - 8, y - 3, 16, 6);
    }
    bar(g, w, q.t / end, '#5ce1e6');
  });
  return (
    <>
      <div ref={box} className="cmp__view">
        <canvas ref={cv} aria-hidden="true" />
      </div>
      <div className="cmp__pads">
        {['ימינה', 'קפיצה', 'שמאלה'].map((n, i) => (
          <button key={n} style={{ '--c': PAD[i] } as React.CSSProperties} onPointerDown={() => press(i)} onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && press(i)}>
            {['▶', '▲', '◀'][i]}
            <span className="sr-only">{n}</span>
          </button>
        ))}
      </div>
    </>
  );
}

/* ---------- the race ---------- */
const FAR = 150;
/** Two from the garden run along. They are never far, and all three arrive. */
const PALS: readonly CampOne[] = [{ key: 's9:0', form: 0, shine: false }, { key: 's4:3', form: 0, shine: false }, { key: 's1:1', form: 0, shine: false }];
export const runs = (energy: number, hold: boolean, tired: number) => (tired > 0 ? 3.4 : hold && energy > 0 ? 11.5 : 5.6);
function Race({ who, onEnd }: GameProps) {
  const pals = useRef(PALS.filter((p) => p.key !== who.key).slice(0, 2));
  const s = useRef({ t: -1.6, d: 0, e: 1, tired: 0, hold: false, pals: [0, 0], over: 0, last: 3 });
  const hold = (on: boolean) => () => void (s.current.hold = on);
  const { box, cv } = useStage((g, w, h, now, dt) => {
    const q = s.current;
    q.t += dt;
    const count = Math.ceil(-q.t);
    if (q.t < 0 && count !== q.last) (q.last = count), sfx.tick();
    if (q.t >= 0 && !q.over) {
      q.d += runs(q.e, q.hold, q.tired) * dt;
      q.tired = Math.max(0, q.tired - dt);
      q.e = Math.max(0, Math.min(1, q.e + (q.hold && !q.tired ? -0.33 : 0.46) * dt));
      if (q.e === 0 && !q.tired) (q.tired = 1.3), sfx.slip();
      q.pals = q.pals.map((d, i) => Math.min(FAR, d + (8.1 + Math.sin(q.t * (0.7 + i * 0.4) + i * 2) * 2.4) * dt));
      if (q.d >= FAR) (q.over = now), sfx.win();
    }
    if (q.over && now - q.over > 900) return (q.over = Infinity), onEnd(q.t < 18.6 ? 2 : q.t < 23 ? 1 : 0, 'שלושתם הגיעו, והתחבקו על הקו');
    ground(g, w, h);
    const y0 = Math.round(h * 0.56), cam = q.d * 7 - w * 0.62, X = (d: number) => Math.round(w - (d * 7 - cam) - 12);
    (g.fillStyle = '#c79a62'), g.fillRect(0, y0 - 6, w, 74), (g.fillStyle = '#a87a48');
    for (let i = 0; i < 3; i++) g.fillRect(0, y0 + 16 + i * 24, w, 1);
    for (let i = 0; i < 30; i++) {
      const x = Math.round(w - ((i * 47 - cam) % (30 * 47)));
      if (x > -40 && x < w + 40) g.drawImage(plant(i % 3 ? 'bush' : 'tree'), x, y0 - (i % 3 ? 22 : 54));
    }
    const line = X(FAR) - 6;
    for (let y = 0; y < 18; y++) for (let i = 0; i < 2; i++) (g.fillStyle = (y + i) % 2 ? '#fff' : '#120a34'), g.fillRect(line + i * 4, y0 - 4 + y * 4, 4, 4);
    const run = (one: CampOne, d: number, lane: number, face: '' | 'happy' | 'sad' | 'blink') => {
      const y = y0 + 14 + lane * 24, x = X(d);
      (g.fillStyle = 'rgba(8,3,30,.3)'), g.fillRect(x - 10, y - 1, 20, 4);
      g.save(), g.translate(x, 0), g.scale(-1, 1), g.drawImage(picture(one, face), -14, Math.round(y - 26 - (q.t > 0 && !q.over ? Math.abs(Math.sin(now / 80 + lane)) * 5 : q.over ? Math.abs(Math.sin(now / 120 + lane)) * 7 : 0))), g.restore();
    };
    run(pals.current[0]!, q.pals[0]!, 0, q.over ? 'happy' : ''), run(who, q.d, 1, q.over ? 'happy' : q.tired ? 'blink' : q.hold ? 'happy' : ''), run(pals.current[1]!, q.pals[1]!, 2, q.over ? 'happy' : '');
    if (q.t < 0) words(g, String(count), w / 2, h * 0.3, '#ffd23f');
    if (q.tired > 0) words(g, 'רגע… נושמים', w / 2, h * 0.3);
    bar(g, w, q.d / FAR);
    (g.fillStyle = '#120a34'), g.fillRect(6, h - 12, w - 12, 7), (g.fillStyle = q.tired ? '#8f9bd9' : q.e < 0.3 ? '#ff8a3d' : '#5fd38d'), g.fillRect(7, h - 11, Math.round((w - 14) * q.e), 5);
  });
  return (
    <div ref={box} className="cmp__view" onPointerDown={hold(true)} onPointerUp={hold(false)} onPointerLeave={hold(false)} onPointerCancel={hold(false)}>
      <canvas ref={cv} aria-hidden="true" />
      <button className="cmp__tap" onKeyDown={(e) => e.key === ' ' && hold(true)()} onKeyUp={hold(false)}>
        להחזיק ולרוץ
      </button>
    </div>
  );
}

/* ---------- the painting ---------- */
export const gradeArt = (art: string): Grade => {
  const used = [...art].filter((c) => c !== 'a'), colors = new Set(used).size;
  return used.length >= 60 && colors >= 3 ? 2 : used.length >= 25 ? 1 : 0;
};
function Paint({ who, onEnd }: GameProps) {
  const kept = useCampKept(), k = readKrazyk(who.key)!, name = krazykAt(k.series, k.i).name;
  const [art, setArt] = useState(() => 'a'.repeat(ART * ART)), [ink, setInk] = useState(1), pad = useRef<HTMLDivElement>(null), drawing = useRef(false);
  const dab = (e: React.PointerEvent) => {
    if (!drawing.current) return;
    const r = pad.current!.getBoundingClientRect(), x = Math.floor(((e.clientX - r.left) / r.width) * ART), y = Math.floor(((e.clientY - r.top) / r.height) * ART), at = y * ART + x;
    if (x < 0 || y < 0 || x >= ART || y >= ART) return;
    const c = String.fromCharCode(97 + ink);
    setArt((a) => (a[at] === c ? a : a.slice(0, at) + c + a.slice(at + 1)));
  };
  const done = () => {
    if (goodArt(art)) saveCamp({ art: { ...Object.fromEntries(Object.entries(kept.art ?? {}).slice(-11)), [who.key]: art } });
    onEnd(gradeArt(art), 'הציור תלוי עכשיו על הכן במחנה');
  };
  return (
    <div className="cmp__art">
      <KrazykPic machine={k.series} i={k.i} how={who.shine ? 'shine' : ''} form={who.form} size={104} className="is-bob" mute />
      <div
        ref={pad}
        className="cmp__pad"
        role="img"
        aria-label={`הציור של ${name}`}
        onPointerDown={(e) => ((drawing.current = true), e.currentTarget.setPointerCapture(e.pointerId), dab(e))}
        onPointerMove={dab}
        onPointerUp={() => (drawing.current = false)}
        onPointerCancel={() => (drawing.current = false)}
      >
        {[...art].map((c, i) => (
          <i key={i} style={{ background: PAINTS[c.charCodeAt(0) - 97] }} />
        ))}
      </div>
      <div className="cmp__inks" role="radiogroup" aria-label="צבע">
        {PAINTS.map((c, i) => (
          <button key={c} role="radio" aria-checked={ink === i} style={{ background: c }} onClick={() => setInk(i)} aria-label={i ? `צבע ${i}` : 'מחק'}>
            {i === 0 && '⌫'}
          </button>
        ))}
      </div>
      <button className="k-btn k-btn--primary" disabled={![...art].some((c) => c !== 'a')} onClick={done}>
        סיימתי, לתלות
      </button>
    </div>
  );
}
const PLAY: Readonly<Record<CampGameId, (p: GameProps) => JSX.Element>> = { rope: Rope, catch: Catch, dance: Dance, race: Race, draw: Paint };
