import { BALLS, POCKETS } from '@krazy/economy';
import { useEffect, useRef, useState } from 'react';
import { buzz } from '../app/haptics';
import { sfx } from '../app/sound';
import { FunFrame, useFun } from './FunFrame';
import { BALL_R, BOARD, NH, NW, PIN_R, PINS, Pins, POCKET_Y } from './pins';

const CHARGE = 1.1;
/** Press and hold to charge, let go to shoot. */
export function PinsGame() {
  const fun = useFun('pins');
  const { stage, end } = fun;
  const canvas = useRef<HTMLCanvasElement>(null);
  const game = useRef({ left: BALLS, got: 0, on: false, since: null as number | null, last: 0, lit: new Map<number, number>(), pops: [] as { x: number; t: number; n: number }[], idle: 0 });
  const board = useRef<Pins | null>(null);
  const [live, setLive] = useState({ left: BALLS, got: 0 });
  useEffect(() => {
    const el = canvas.current!, ctx = el.getContext('2d')!, ratio = Math.min(3, window.devicePixelRatio || 1);
    (el.width = NW * ratio), (el.height = NH * ratio);
    ctx.direction = 'ltr';
    const g = game.current;
    board.current ??= new Pins(POCKETS, (e, x, n) => {
      if (e === 'pin') return void (g.lit.set(x, performance.now()), sfx.tick());
      if (!g.on) return;
      (g.got += n), g.pops.push({ x, t: performance.now(), n });
      setLive({ left: g.left, got: g.got });
      if (n >= 7) sfx.reveal('epic');
      else if (n) sfx.coin();
      else sfx.bump();
      buzz(n ? 14 : 6);
    });
    if (stage === 'on') Object.assign(g, { left: BALLS, got: 0, on: true, since: null, pops: [], idle: 0 }), setLive({ left: BALLS, got: 0 });
    let raf = 0, last = performance.now();
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000), p = board.current!;
      last = now;
      p.step(dt);
      if (g.on && !g.left && !p.balls.length && (g.idle += dt) > 0.7) (g.on = false), end(g.got);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      const box = (x: number, y: number, w: number, h: number, c: string) => ((ctx.fillStyle = c), ctx.fillRect(x, y, w, h));
      const sky = ctx.createLinearGradient(0, 0, 0, NH);
      sky.addColorStop(0, '#4a1f9e'), sky.addColorStop(1, '#160c45');
      (ctx.fillStyle = sky), ctx.fillRect(0, 0, NW, NH);
      for (let i = 0; i < 14; i++) box(6 + i * 22, 6, 7, 7, (Math.floor(now / 180) + i) % 3 ? '#5a2b9e' : '#fff3a6');
      // The lane and its spring.
      const force = g.since === null ? 0 : Math.min(1, (now - g.since) / 1000 / CHARGE);
      box(BOARD, 46, 3, NH, '#8f6bff');
      box(BOARD + 5, NH - 24 + force * 14, 15, 24, '#e8319f');
      box(BOARD + 5, 60, 4, 210, 'rgba(255,255,255,.12)'), box(BOARD + 5, 60 + 210 * (1 - force), 4, 210 * force, force > 0.85 ? '#ff5a3a' : '#ffd23f');
      for (const [x, y] of PINS) {
        const hot = now - (g.lit.get(x) ?? 0) < 90;
        (ctx.fillStyle = '#150d3a'), ctx.beginPath(), ctx.arc(x, y + 1.5, PIN_R + 1, 0, 7), ctx.fill();
        (ctx.fillStyle = hot ? '#fff' : '#5ce1e6'), ctx.beginPath(), ctx.arc(x, y, PIN_R, 0, 7), ctx.fill();
      }
      const w = BOARD / POCKETS.length, mid = (POCKETS.length - 1) / 2;
      POCKETS.forEach((n, i) => {
        box(i * w, POCKET_Y, w, NH - POCKET_Y, i === mid ? '#0d0730' : n >= 3 ? '#1c5a52' : n ? '#3a2390' : '#241664');
        box(i * w, POCKET_Y - 10, 2, NH, '#cfe0ff');
        if (i !== mid) (ctx.fillStyle = n ? '#fff' : '#6b55d6'), (ctx.font = '700 18px "Nunito Variable", sans-serif'), (ctx.textAlign = 'center'), ctx.fillText(String(n), i * w + w / 2, NH - 11);
      });
      const cup = p.cup();
      box(cup - Pins.CUP, POCKET_Y - 5, Pins.CUP * 2, 27, '#b87900'), box(cup - Pins.CUP + 2, POCKET_Y - 3, Pins.CUP * 2 - 4, 23, '#ffd23f'), box(cup - Pins.CUP - 3, POCKET_Y - 9, 6, 31, '#fff3a6'), box(cup + Pins.CUP - 3, POCKET_Y - 9, 6, 31, '#fff3a6');
      (ctx.fillStyle = '#5a2b00'), (ctx.font = '800 20px "Nunito Variable", sans-serif'), (ctx.textAlign = 'center'), ctx.fillText(String(POCKETS[mid]), cup, POCKET_Y + 16);
      const ball = (x: number, y: number) => {
        (ctx.fillStyle = '#150d3a'), ctx.beginPath(), ctx.arc(x, y + 1, BALL_R + 1.5, 0, 7), ctx.fill();
        (ctx.fillStyle = '#ffffff'), ctx.beginPath(), ctx.arc(x, y, BALL_R, 0, 7), ctx.fill();
        box(x + 1, y + 1, 3, 3, '#9fb0e8');
      };
      for (const b of p.balls) ball(b.x, b.y);
      if (g.on && g.left) ball(BOARD + 12, NH - 32 + force * 14);
      g.pops = g.pops.filter((x) => now - x.t < 900);
      for (const x of g.pops) {
        const a = (now - x.t) / 900;
        (ctx.globalAlpha = 1 - a), (ctx.fillStyle = x.n ? '#ffd23f' : '#cfc6f7'), (ctx.font = `800 ${x.n >= 7 ? 30 : 21}px "Nunito Variable", sans-serif`), ctx.fillText(x.n ? `+${x.n}` : '0', Math.max(20, Math.min(BOARD - 20, x.x)), POCKET_Y - 14 - a * 36);
        ctx.globalAlpha = 1;
      }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [stage, end]);
  const charge = () => {
    const g = game.current;
    if (g.on && g.left && performance.now() - g.last > 350) g.since = performance.now();
  };
  const shoot = () => {
    const g = game.current;
    if (g.since === null) return;
    board.current!.shoot((performance.now() - g.since) / 1000 / CHARGE);
    (g.since = null), g.left--, (g.idle = 0), (g.last = performance.now());
    setLive({ left: g.left, got: g.got });
    sfx.pop();
    buzz(12);
  };
  return (
    <FunFrame
      id="pins"
      stage={stage}
      got={fun.got}
      onStart={() => void fun.start()}
      note={<>מחזיקים ומשחררים. משלמים במטבעות, זוכים ב־🎟️</>}
      live={
        <>
          <b>{live.got} 🎟️</b> · {live.left ? `${live.left} כדורים` : 'כדור אחרון…'}
        </>
      }
    >
      <div className="mach__glass">
        <canvas ref={canvas} onPointerDown={(e) => (e.currentTarget.setPointerCapture(e.pointerId), charge())} onPointerUp={shoot} onPointerCancel={shoot} role="img" aria-label="פצ׳ינקו. לוחצים ומחזיקים כדי לטעון, ומשחררים כדי לשגר כדור" />
      </div>
    </FunFrame>
  );
}
