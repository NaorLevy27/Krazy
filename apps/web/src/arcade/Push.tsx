import { BUNDLE_FALL, COIN_FALL, DROPS } from '@krazy/economy';
import { useEffect, useRef, useState } from 'react';
import { buzz } from '../app/haptics';
import { sfx } from '../app/sound';
import { FunFrame, useFun } from './FunFrame';
import { COIN_R, EDGE, LAND_Y, PH, Pusher, PW, WALL_Y } from './pusher';

/** Drop a coin at the right place and the right moment, and see what goes over. */
export function Push() {
  const fun = useFun('push');
  const { stage, end } = fun;
  const canvas = useRef<HTMLCanvasElement>(null);
  const game = useRef<{ p: Pusher | null; left: number; got: number; quiet: number; on: boolean; aim: number; pops: { x: number; t: number; n: number }[] }>({ p: null, left: DROPS, got: 0, quiet: 0, on: false, aim: PW / 2, pops: [] });
  const [live, setLive] = useState<{ left: number; got: number; lost?: number }>({ left: DROPS, got: 0 });
  useEffect(() => {
    const el = canvas.current!, ctx = el.getContext('2d')!, ratio = Math.min(3, window.devicePixelRatio || 1);
    (el.width = PW * ratio), (el.height = PH * ratio);
    ctx.direction = 'ltr';
    const g = game.current;
    g.p ??= new Pusher(Math.random, (d) => {
      if (!g.on) return;
      const n = d.bundle ? BUNDLE_FALL : COIN_FALL;
      (g.got += n), (g.quiet = 0);
      g.pops.push({ x: d.x, t: performance.now(), n });
      setLive({ left: g.left, got: g.got });
      if (d.bundle) sfx.reveal('rare');
      else sfx.coin();
      buzz(d.bundle ? [20, 20, 30] : 10);
    }, () => (sfx.bump(), setLive((l) => ({ ...l, lost: performance.now() }))));
    if (stage === 'on') {
      Object.assign(g, { left: DROPS, got: 0, quiet: 0, on: true, pops: [] });
      setLive({ left: DROPS, got: 0 });
      // Bundles that fell last time are put back at the far end.
      for (let have = g.p.discs.filter((d) => d.bundle).length; have < 5; have++) g.p.put(50 + Math.random() * (PW - 100), WALL_Y + 90, true, 0);
    }
    let raf = 0, last = performance.now();
    const coin = (x: number, y: number, r: number, bundle: boolean) => {
      (ctx.fillStyle = '#150d3a'), ctx.beginPath(), ctx.ellipse(x, y + 3, r + 1.5, r + 1, 0, 0, 7), ctx.fill();
      (ctx.fillStyle = bundle ? '#c01f78' : '#a86400'), ctx.beginPath(), ctx.arc(x, y + 1.5, r, 0, 7), ctx.fill();
      (ctx.fillStyle = bundle ? '#ff5ca8' : '#ffd23f'), ctx.beginPath(), ctx.arc(x, y - 1, r, 0, 7), ctx.fill();
      (ctx.fillStyle = bundle ? '#ffd0e6' : '#fff3a6'), ctx.beginPath(), ctx.arc(x, y - 1, r * 0.72, 0, 7), ctx.fill();
      (ctx.fillStyle = bundle ? '#ff5ca8' : '#ffc928'), ctx.beginPath(), ctx.arc(x, y - 1, r * 0.6, 0, 7), ctx.fill();
      if (bundle) (ctx.fillStyle = '#fff'), (ctx.font = '700 17px "Rubik Variable", sans-serif'), (ctx.textAlign = 'center'), ctx.fillText('5', x, y + 5);
      else (ctx.fillStyle = '#d1268b'), ctx.fillRect(x - 2, y - 6, 4, 9);
    };
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000), p = g.p!;
      last = now;
      p.step(dt);
      if (g.on && g.left === 0) {
        g.quiet += dt;
        // The last coin gets two full pushes.
        if (g.quiet > 4.2) (g.on = false), end(g.got);
      }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      (ctx.fillStyle = '#2a1a70'), ctx.fillRect(0, 0, PW, PH);
      for (let y = WALL_Y; y < EDGE; y += 18) (ctx.fillStyle = '#ffffff0a'), ctx.fillRect(0, y, PW, 2);
      const w = p.wall();
      (ctx.fillStyle = '#120a38'), ctx.fillRect(0, EDGE, PW, PH - EDGE);
      for (let x = 0; x < PW; x += 20) (ctx.fillStyle = (Math.floor(now / 160) + x / 20) % 3 ? '#4a34ab' : '#35e08a'), ctx.fillRect(x + 6, EDGE + 3, 8, 4);
      for (const d of [...p.discs].sort((a, b) => a.y - b.y)) {
        if (d.air > 0 || d.lost) continue;
        ctx.globalAlpha = d.gone ? 1 - d.gone : 1;
        coin(d.x, d.y + d.gone * 40, d.r * (d.gone ? 1 - d.gone * 0.4 : 1), d.bundle);
      }
      ctx.globalAlpha = 1;
      // The moving wall, over whatever it covers.
      (ctx.fillStyle = '#7b3cff'), ctx.fillRect(0, 34, PW, w - 34);
      (ctx.fillStyle = '#a06bff'), ctx.fillRect(0, w - 10, PW, 4);
      (ctx.fillStyle = '#4b2e9e'), ctx.fillRect(0, w - 5, PW, 5);
      for (let x = 14; x < PW; x += 34) (ctx.fillStyle = '#8f5cff'), ctx.fillRect(x, 44, 6, Math.max(0, w - 62));
      (ctx.fillStyle = '#0d0730'), ctx.fillRect(0, 0, PW, 36);
      for (const d of p.discs) if (d.air > 0) coin(d.x, 20 + (1 - d.air) * (LAND_Y - 6), COIN_R, false);
      for (const d of p.discs) if (d.lost) (ctx.globalAlpha = 1 - d.gone), coin(d.x, d.y, COIN_R, false), (ctx.globalAlpha = 1);
      // The line coins come down on: green while it is clear.
      if (g.on && g.left) (ctx.fillStyle = w < LAND_Y - 4 ? '#35e08a' : '#ff6b7d'), ctx.fillRect(g.aim - 20, LAND_Y - 1, 40, 4);
      if (g.on && g.left) (ctx.globalAlpha = 0.85), coin(g.aim, 18, COIN_R, false), (ctx.globalAlpha = 0.3), (ctx.fillStyle = '#fff'), ctx.fillRect(g.aim - 1, 36, 2, LAND_Y - 36), (ctx.globalAlpha = 1);
      g.pops = g.pops.filter((x) => now - x.t < 900);
      for (const x of g.pops) {
        const a = (now - x.t) / 900;
        (ctx.globalAlpha = 1 - a), (ctx.fillStyle = '#ffd23f'), (ctx.font = `700 ${x.n > 1 ? 26 : 19}px "Rubik Variable", sans-serif`), (ctx.textAlign = 'center'), ctx.fillText(`+${x.n}`, x.x, EDGE - 4 - a * 34);
        ctx.globalAlpha = 1;
      }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [stage, end]);
  const place = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    game.current.aim = Math.max(COIN_R, Math.min(PW - COIN_R, ((e.clientX - box.left) / box.width) * PW));
  };
  const last = useRef(0);
  const drop = () => {
    const g = game.current;
    if (!g.on || !g.left || performance.now() - last.current < 260) return;
    last.current = performance.now();
    g.left--;
    g.quiet = 0;
    g.p!.drop(g.aim);
    setLive({ left: g.left, got: g.got });
    sfx.fall();
    buzz(8);
  };
  return (
    <FunFrame
      id="push"
      stage={stage}
      got={fun.got}
      onStart={() => void fun.start()}
      note={<>מפילים כשהקיר הסגול אחורה. ורוד שווה 5</>}
      live={
        <>
          <b>{live.got} 🎟️</b> · {live.lost && performance.now() - live.lost < 900 ? 'נחת על הקיר!' : live.left ? `${live.left} מטבעות` : 'עוד דחיפה…'}
        </>
      }
    >
      <div className="mach__glass">
        <canvas ref={canvas} onPointerMove={place} onPointerDown={(e) => (e.currentTarget.setPointerCapture(e.pointerId), place(e))} onPointerUp={drop} role="img" aria-label="מכונת מטבעות. מכוונים באצבע, ומרימים כדי להפיל מטבע" />
      </div>
    </FunFrame>
  );
}
