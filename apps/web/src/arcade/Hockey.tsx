import { useRef, useState } from 'react';
import { sfx } from '../app/sound';
import { fitCanvas, useLoop } from './useLoop';
import type { ArcadeGameProps } from './types';

const TO_WIN = 5;
const TIME = 90;

/**
 * Air hockey against the house: drag your mallet in the bottom half, hit the puck into the
 * goal at the top. First to five, or the better score when the minute and a half is up.
 * Score reported: your goals; a win when you are ahead at the end.
 */
export function Hockey({ onEnd }: ArcadeGameProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [me, setMe] = useState(0);
  const [cpu, setCpu] = useState(0);
  const [left, setLeft] = useState(TIME);
  const s = useRef({
    ready: false,
    w: 0,
    h: 0,
    puck: { x: 0, y: 0, vx: 0, vy: 0 },
    you: { x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0 },
    ai: { x: 0, y: 0, vx: 0, vy: 0 },
    target: null as { x: number; y: number } | null,
    me: 0,
    cpu: 0,
    t: TIME,
    pause: 0,
    over: false,
    flash: 0,
  });
  const end = useRef(onEnd);
  end.current = onEnd;

  const serve = (toward: 1 | -1) => {
    const st = s.current;
    st.puck = { x: st.w / 2, y: st.h / 2, vx: (Math.random() - 0.5) * 80, vy: toward * 60 };
    st.pause = 0.7;
  };

  useLoop((dt) => {
    const c = canvas.current;
    if (!c) return;
    const { w, h, g } = fitCanvas(c);
    const st = s.current;
    const R = Math.max(12, w * 0.04); // puck
    const M = Math.max(22, w * 0.075); // mallets
    const goal = w * 0.36;
    if (!st.ready || st.w !== w || st.h !== h) {
      st.w = w;
      st.h = h;
      if (!st.ready) {
        st.you = { x: w / 2, y: h - 70, px: w / 2, py: h - 70, vx: 0, vy: 0 };
        st.ai = { x: w / 2, y: 70, vx: 0, vy: 0 };
        serve(-1);
        st.ready = true;
      }
    }

    if (!st.over) {
      st.t -= dt;
      if (Math.ceil(st.t) !== Math.ceil(st.t + dt)) setLeft(Math.max(0, Math.ceil(st.t)));
      if (st.t <= 0) {
        st.over = true;
        sfx.over();
        end.current(st.me, st.me > st.cpu);
      }
    }
    st.flash = Math.max(0, st.flash - dt);

    // Your mallet follows your finger, but only in your half and only so fast.
    const you = st.you;
    if (st.target) {
      const tx = Math.min(w - M, Math.max(M, st.target.x));
      const ty = Math.min(h - M, Math.max(h / 2 + M, st.target.y));
      const k = Math.min(1, dt * 28);
      you.x += (tx - you.x) * k;
      you.y += (ty - you.y) * k;
    }
    you.vx = (you.x - you.px) / Math.max(dt, 0.001);
    you.vy = (you.y - you.py) / Math.max(dt, 0.001);
    you.px = you.x;
    you.py = you.y;

    // The house: guards its goal, and goes for the puck when it is on its side. Gets a little sharper as it falls behind.
    const ai = st.ai;
    const p = st.puck;
    const skill = 0.55 + Math.min(0.3, (st.me - st.cpu) * 0.07);
    const onItsSide = p.y < h / 2;
    const ax = onItsSide ? p.x : w / 2 + (p.x - w / 2) * 0.4;
    const ay = onItsSide && p.vy < 60 ? Math.max(M, p.y - R * 0.5) : M + 24;
    const sp = 260 * skill + (onItsSide ? 120 : 0);
    const dx = ax - ai.x, dy = ay - ai.y;
    const d = Math.hypot(dx, dy) || 1;
    const step = Math.min(d, sp * dt);
    ai.vx = (dx / d) * step / Math.max(dt, 0.001);
    ai.vy = (dy / d) * step / Math.max(dt, 0.001);
    ai.x = Math.min(w - M, Math.max(M, ai.x + (dx / d) * step));
    ai.y = Math.min(h / 2 - M, Math.max(M, ai.y + (dy / d) * step));

    // The puck.
    if (st.pause > 0) st.pause -= dt;
    else if (!st.over) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const fr = Math.pow(0.55, dt);
      p.vx *= fr;
      p.vy *= fr;
      const max = 1100;
      const v = Math.hypot(p.vx, p.vy);
      if (v > max) (p.vx *= max / v), (p.vy *= max / v);
      if (p.x < R) (p.x = R), (p.vx = Math.abs(p.vx)), sfx.tap();
      if (p.x > w - R) (p.x = w - R), (p.vx = -Math.abs(p.vx)), sfx.tap();
      const inMouth = Math.abs(p.x - w / 2) < goal / 2;
      if (p.y < R) {
        if (inMouth && p.y < -R) {
          st.me++;
          setMe(st.me);
          st.flash = 0.6;
          sfx.win();
          if (st.me >= TO_WIN) (st.over = true), end.current(st.me, true);
          else serve(-1);
        } else if (!inMouth) (p.y = R), (p.vy = Math.abs(p.vy)), sfx.tap();
      }
      if (p.y > h - R) {
        if (inMouth && p.y > h + R) {
          st.cpu++;
          setCpu(st.cpu);
          sfx.miss();
          if (st.cpu >= TO_WIN) (st.over = true), sfx.over(), end.current(st.me, false);
          else serve(1);
        } else if (!inMouth) (p.y = h - R), (p.vy = -Math.abs(p.vy)), sfx.tap();
      }
      // Hits off the mallets: bounce, plus the mallet's own push.
      for (const m of [you, ai]) {
        const hx = p.x - m.x, hy = p.y - m.y;
        const dist = Math.hypot(hx, hy);
        if (dist < R + M && dist > 0) {
          const nx = hx / dist, ny = hy / dist;
          p.x = m.x + nx * (R + M + 0.5);
          p.y = m.y + ny * (R + M + 0.5);
          const rel = (p.vx - m.vx) * nx + (p.vy - m.vy) * ny;
          if (rel < 0) {
            p.vx -= 1.9 * rel * nx;
            p.vy -= 1.9 * rel * ny;
            p.vx += m.vx * 0.35;
            p.vy += m.vy * 0.35;
          }
          sfx.hit();
        }
      }
    }

    // Draw the table.
    g.clearRect(0, 0, w, h);
    const rink = g.createLinearGradient(0, 0, 0, h);
    rink.addColorStop(0, '#EAF2F6');
    rink.addColorStop(1, '#DCE8EF');
    g.fillStyle = rink;
    g.beginPath();
    g.roundRect(0, 0, w, h, 18);
    g.fill();
    g.strokeStyle = '#B9A3D6';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(0, h / 2);
    g.lineTo(w, h / 2);
    g.stroke();
    g.beginPath();
    g.arc(w / 2, h / 2, w * 0.16, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = '#3B2A25';
    g.fillRect(w / 2 - goal / 2, 0, goal, 6);
    g.fillRect(w / 2 - goal / 2, h - 6, goal, 6);
    if (st.flash) {
      g.fillStyle = `rgba(240,207,142,${st.flash})`;
      g.fillRect(0, 0, w, h);
    }
    const mallet = (x: number, y: number, col: string) => {
      g.fillStyle = col;
      g.beginPath();
      g.arc(x, y, M, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.35)';
      g.beginPath();
      g.arc(x, y, M * 0.45, 0, Math.PI * 2);
      g.fill();
    };
    mallet(ai.x, ai.y, '#7FA0C4');
    mallet(you.x, you.y, '#E6967A');
    g.fillStyle = '#3B2A25';
    g.beginPath();
    g.arc(p.x, p.y, R, 0, Math.PI * 2);
    g.fill();
  }, true);

  const point = (e: React.PointerEvent) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    s.current.target = { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  return (
    <div className="ag">
      <div className="ag__hud">
        <b>
          {me} : {cpu}
        </b>
        <span className="ag__time">{left} שנ׳</span>
      </div>
      <canvas
        ref={canvas}
        className="ag__canvas is-tall"
        style={{ touchAction: 'none' }}
        onPointerDown={(e) => {
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          point(e);
        }}
        onPointerMove={point}
      />
    </div>
  );
}
