import { statueUrl } from '@krazy/ui';
import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useMyRoom } from '../app/room';
import { shapeOf } from './DollPic';

const COLORS = ['#ff5ca8', '#ffd23f', '#5ce1e6', '#8f7bff', '#5fd38d', '#ff8a3d'];
/** How a win ends: a prize from the counter, over the whole screen for two and a half seconds. */
export function Finish({ kind, onEnd }: { kind: string; onEnd?: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { dolls } = useMyRoom();
  const end = useRef(onEnd);
  end.current = onEnd;
  useEffect(() => {
    const el = ref.current!, ctx = el.getContext('2d')!;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'reduce';
    const w = window.innerWidth, h = window.innerHeight, r = Math.min(2, window.devicePixelRatio || 1);
    (el.width = w * r), (el.height = h * r);
    ctx.scale(r, r);
    ctx.imageSmoothingEnabled = false;
    if (still) return void window.setTimeout(() => end.current?.(), 300);
    // The player's own statues, and three to begin with for whoever has none yet.
    const own = dolls.length ? dolls.slice(0, 14).map((d) => [shapeOf(d), d.tier] as const) : (['zip', 'sudoku', 'crossword'] as const).map((id) => [id, 1] as const);
    const looks = kind === 'parade' ? own.map(([id, tier]) => Object.assign(new Image(), { src: statueUrl(id, tier) })) : [];
    const coins = Array.from({ length: 60 }, () => ({ x: Math.random() * w, y: -40 - Math.random() * h * 0.9, v: 380 + Math.random() * 320, p: Math.random() * 6 }));
    const booms = Array.from({ length: 7 }, (_, i) => ({ t: 0.1 + i * 0.28, x: w * (0.15 + Math.random() * 0.7), y: h * (0.15 + Math.random() * 0.4), c: COLORS[i % COLORS.length]! }));
    const from = performance.now(), LONG = kind === 'parade' ? 3400 : 2500;
    let raf = 0;
    const frame = (now: number) => {
      const t = (now - from) / 1000;
      ctx.clearRect(0, 0, w, h);
      if (kind === 'neon') {
        ctx.save();
        ctx.translate(w / 2, h * 0.42);
        ctx.rotate(t * 0.9);
        ctx.globalAlpha = Math.max(0, 0.55 * Math.sin((Math.PI * t * 1000) / LONG));
        for (let i = 0; i < 12; i++) (ctx.rotate(Math.PI / 6), (ctx.fillStyle = COLORS[i % COLORS.length]!), ctx.beginPath(), ctx.moveTo(0, 0), ctx.lineTo(h, -46), ctx.lineTo(h, 46), ctx.fill());
        ctx.restore();
      } else if (kind === 'gold') {
        for (const c of coins) {
          const y = c.y + c.v * t, flat = Math.abs(Math.cos(t * 7 + c.p));
          const s = Math.max(4, 22 * flat);
          (ctx.fillStyle = '#a86400'), ctx.fillRect(c.x - s / 2 - 2, y - 13, s + 4, 26);
          (ctx.fillStyle = '#ffd23f'), ctx.fillRect(c.x - s / 2, y - 11, s, 22);
          (ctx.fillStyle = '#fff3a6'), ctx.fillRect(c.x - s / 2, y - 11, s, 4);
        }
      } else if (kind === 'fireworks') {
        for (const b of booms) {
          const a = t - b.t;
          if (a < 0 || a > 1) continue;
          ctx.globalAlpha = 1 - a;
          for (let i = 0; i < 34; i++) {
            const ang = (i * Math.PI * 2) / 17, d = (i % 2 ? 130 : 78) * (1 - (1 - a) ** 3);
            (ctx.fillStyle = i % 3 ? b.c : '#ffffff'), ctx.fillRect(Math.round((b.x + Math.cos(ang) * d) / 4) * 4, Math.round((b.y + Math.sin(ang) * d + a * a * 60) / 4) * 4, 6, 6);
          }
        }
        ctx.globalAlpha = 1;
      } else if (kind === 'parade') {
        looks.forEach((k, i) => {
          const x = -90 + t * 300 - i * 62, hop = Math.abs(Math.sin(t * 9 + i)) * 26;
          if (x > -90 && x < w + 90 && k.complete) ctx.drawImage(k, x, h * 0.62 - hop, 72, 96);
        });
      }
      if (t * 1000 < LONG) raf = requestAnimationFrame(frame);
      else (ctx.clearRect(0, 0, w, h), end.current?.());
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
    // One show each time it is put up.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind]);
  return createPortal(<canvas ref={ref} className="finish" aria-hidden="true" />, document.body);
}
