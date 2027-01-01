import { SHOOT_SECONDS, SHOTS, TARGETS } from '@krazy/economy';
import { bit, type BitId } from '@krazy/ui';
import { useEffect, useRef, useState } from 'react';
import { buzz } from '../app/haptics';
import { sfx } from '../app/sound';
import { FunFrame, useFun } from './FunFrame';

const W = 320, H = 360;
type Kind = keyof typeof TARGETS;
interface Target {
  kind: Kind;
  x: number;
  y: number;
  v: number;
  r: number;
  hit: number;
  who: number;
}
const ROWS: Readonly<Record<Kind, { y: number; v: number; r: number; c: string }>> = {
  tiny: { y: 74, v: 205, r: 14, c: '#ffd23f' },
  quick: { y: 164, v: 130, r: 21, c: '#5ce1e6' },
  slow: { y: 262, v: 62, r: 30, c: '#ff5ca8' },
};

/** Three rails of boards with faces on them. The high ones are small, quick and worth more. */
const ON_TARGET: readonly BitId[] = ['berry', 'cookie', 'pizza', 'melon', 'ball', 'coin'];
export function Shoot() {
  const fun = useFun('shoot');
  const { stage, end } = fun;
  const canvas = useRef<HTMLCanvasElement>(null);
  const game = useRef({ targets: [] as Target[], shots: SHOTS, left: SHOOT_SECONDS, got: 0, hits: 0, marks: [] as { x: number; y: number; t: number; n: number }[], on: false });
  const [live, setLive] = useState({ shots: SHOTS, left: SHOOT_SECONDS, got: 0 });
  useEffect(() => {
    const el = canvas.current!, ctx = el.getContext('2d')!, ratio = Math.min(3, window.devicePixelRatio || 1);
    (el.width = W * ratio), (el.height = H * ratio);
    ctx.direction = 'ltr';
    const g = game.current;
    g.targets = (Object.keys(ROWS) as Kind[]).flatMap((kind, k) => [0, 1, 2].map((n) => ({ kind, x: 40 + n * 118, y: ROWS[kind].y, v: ROWS[kind].v * (k % 2 ? -1 : 1), r: ROWS[kind].r, hit: 0, who: (k * 3 + n) % 6 })));
    if (stage === 'on') Object.assign(g, { shots: SHOTS, left: SHOOT_SECONDS, got: 0, hits: 0, marks: [], on: true });
    let raf = 0, last = performance.now(), shown = '';
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000), t = now / 1000;
      last = now;
      for (const x of g.targets) {
        // Every hit makes the rails a little quicker.
        x.x += x.v * dt * (1 + 0.45 * Math.sin(t * 1.3 + x.y)) * (1 + 0.05 * g.hits);
        if (x.x > W + 50) x.x -= W + 100;
        if (x.x < -50) x.x += W + 100;
        if (x.hit > 0) x.hit = Math.max(0, x.hit - dt);
      }
      if (g.on) {
        g.left -= dt;
        const key = `${g.shots}${Math.ceil(g.left)}${g.got}`;
        if (key !== shown) (shown = key), setLive({ shots: g.shots, left: Math.max(0, Math.ceil(g.left)), got: g.got });
        if (g.left <= 0 || g.shots <= 0) (g.on = false), window.setTimeout(() => end(g.got), 420);
      }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.imageSmoothingEnabled = false;
      (ctx.fillStyle = '#1a0f4a'), ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 10; i++) (ctx.fillStyle = i % 2 ? '#d1268b' : '#ffffff'), ctx.fillRect(i * 32, 0, 32, 16);
      (Object.keys(ROWS) as Kind[]).forEach((k) => {
        const row = ROWS[k];
        (ctx.fillStyle = '#0d0730'), ctx.fillRect(0, row.y + row.r + 2, W, 12);
        for (let x = 0; x < W; x += 16) (ctx.fillStyle = (Math.floor(t * 4) + x / 16) % 3 ? '#3a2390' : row.c), ctx.fillRect(x + 4, row.y + row.r + 6, 6, 4);
      });
      for (const x of g.targets) {
        const fall = x.hit > 0 ? Math.max(0.05, 1 - (0.9 - x.hit) * 5) : 1;
        ctx.save();
        ctx.translate(x.x, x.y + x.r);
        ctx.scale(1, x.hit > 0 && x.hit < 0.25 ? 1 - x.hit * 4 : x.hit > 0 ? Math.max(0.04, fall) : 1);
        (ctx.fillStyle = '#150d3a'), ctx.beginPath(), ctx.arc(0, -x.r, x.r + 3, 0, 7), ctx.fill();
        (ctx.fillStyle = ROWS[x.kind].c), ctx.beginPath(), ctx.arc(0, -x.r, x.r, 0, 7), ctx.fill();
        (ctx.fillStyle = '#ffffff'), ctx.beginPath(), ctx.arc(0, -x.r, x.r * 0.78, 0, 7), ctx.fill();
        ctx.drawImage(bit(ON_TARGET[x.who % ON_TARGET.length]!), -x.r * 0.58, -x.r * 1.58, x.r * 1.16, x.r * 1.16);
        ctx.restore();
      }
      g.marks = g.marks.filter((m) => now - m.t < 700);
      for (const m of g.marks) {
        const a = (now - m.t) / 700;
        ctx.globalAlpha = 1 - a;
        ctx.fillStyle = m.n ? '#ffd23f' : '#8f9bd9';
        for (let i = 0; i < 8; i++) ctx.fillRect(m.x + Math.cos(i * 0.785) * a * 34 - 2, m.y + Math.sin(i * 0.785) * a * 34 - 2, 5, 5);
        if (m.n) (ctx.font = '700 24px "Rubik Variable", sans-serif'), (ctx.textAlign = 'center'), ctx.fillText(`+${m.n}`, m.x, m.y - 16 - a * 26);
        ctx.globalAlpha = 1;
      }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [stage, end]);
  const shoot = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const g = game.current;
    if (!g.on || g.shots <= 0) return;
    const box = e.currentTarget.getBoundingClientRect(), x = ((e.clientX - box.left) / box.width) * W, y = ((e.clientY - box.top) / box.height) * H;
    g.shots--;
    const hit = g.targets.find((t) => t.hit <= 0 && Math.hypot(t.x - x, t.y - y) <= t.r + 4);
    const n = hit ? TARGETS[hit.kind] : 0;
    if (hit) (hit.hit = 0.9), (g.got += n), g.hits++;
    g.marks.push({ x, y, t: performance.now(), n });
    if (hit) sfx.coin();
    else sfx.bump();
    buzz(hit ? 16 : 6);
  };
  return (
    <FunFrame
      id="shoot"
      stage={stage}
      got={fun.got}
      onStart={() => void fun.start()}
      note={<>למטה 1, באמצע 2, למעלה 3 🎟️</>}
      live={
        <>
          <b>{live.got} 🎟️</b> · {live.shots} כדורים · {live.left} שנ׳
        </>
      }
    >
      <div className="mach__glass">
        <canvas ref={canvas} onPointerDown={shoot} role="img" aria-label="מטרות נעות. נוגעים במטרה כדי לקלוע" />
      </div>
    </FunFrame>
  );
}
