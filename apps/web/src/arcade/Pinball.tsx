import { useRef, useState } from 'react';
import { sfx } from '../app/sound';
import { fitCanvas, useLoop } from './useLoop';
import type { ArcadeGameProps } from './types';

const BALLS = 3;
const G = 950;
const FLIP_SPEED = 20; // rad/s
const REST = (25 * Math.PI) / 180;

interface Seg { ax: number; ay: number; bx: number; by: number }

/**
 * Pinball: a tap (or hold) on the left or right half lifts that flipper. Bumpers are worth
 * 100, the four lights on top 50 each, and all four lit at once 500 more. Three balls.
 */
export function Pinball({ onEnd }: ArcadeGameProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [score, setScore] = useState(0);
  const [balls, setBalls] = useState(BALLS);
  const s = useRef({
    ready: false,
    w: 0,
    h: 0,
    ball: { x: 0, y: 0, vx: 0, vy: 0 },
    wait: 0.8,
    left: { a: REST, up: false },
    right: { a: Math.PI - REST, up: false },
    lights: [false, false, false, false],
    hits: [0, 0, 0],
    score: 0,
    balls: BALLS,
    over: false,
    banner: 0,
  });
  const end = useRef(onEnd);
  end.current = onEnd;

  const layout = (w: number, h: number) => {
    const m = 10;
    const r = Math.max(7, w * 0.024);
    const L = w * 0.17;
    const lp = { x: w * 0.3, y: h * 0.88 }, rp = { x: w * 0.7, y: h * 0.88 };
    const walls: Seg[] = [
      { ax: m, ay: h * 0.2, bx: m, by: h * 0.66 },
      { ax: w - m, ay: h * 0.2, bx: w - m, by: h * 0.66 },
      { ax: m, ay: h * 0.2, bx: w * 0.22, by: m },
      { ax: w * 0.22, ay: m, bx: w * 0.78, by: m },
      { ax: w * 0.78, ay: m, bx: w - m, by: h * 0.2 },
      // the guides that lead down to the flippers
      { ax: m, ay: h * 0.66, bx: lp.x, by: lp.y },
      { ax: w - m, ay: h * 0.66, bx: rp.x, by: rp.y },
    ];
    const bumpers = [
      { x: w * 0.32, y: h * 0.3, R: w * 0.065 },
      { x: w * 0.68, y: h * 0.3, R: w * 0.065 },
      { x: w * 0.5, y: h * 0.44, R: w * 0.07 },
    ];
    const lights = [0.3, 0.43, 0.57, 0.7].map((f) => ({ x: w * f, y: h * 0.12 }));
    return { m, r, L, lp, rp, walls, bumpers, lights };
  };

  const serve = (w: number, h: number) => {
    const st = s.current;
    st.ball = { x: w * 0.82, y: h * 0.6, vx: -60 - Math.random() * 80, vy: -1250 };
    st.wait = 0.8;
  };

  const collideSeg = (b: { x: number; y: number; vx: number; vy: number }, sg: Seg, r: number, e: number, surf?: (px: number, py: number) => [number, number]) => {
    const dx = sg.bx - sg.ax, dy = sg.by - sg.ay;
    const len2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((b.x - sg.ax) * dx + (b.y - sg.ay) * dy) / len2));
    const px = sg.ax + dx * t, py = sg.ay + dy * t;
    const ox = b.x - px, oy = b.y - py;
    const d = Math.hypot(ox, oy);
    if (d >= r || d === 0) return false;
    const nx = ox / d, ny = oy / d;
    b.x = px + nx * r;
    b.y = py + ny * r;
    const [svx, svy] = surf ? surf(px, py) : [0, 0];
    const rel = (b.vx - svx) * nx + (b.vy - svy) * ny;
    if (rel < 0) {
      b.vx -= (1 + e) * rel * nx;
      b.vy -= (1 + e) * rel * ny;
    }
    return true;
  };

  useLoop((dt) => {
    const c = canvas.current;
    if (!c) return;
    const { w, h, g } = fitCanvas(c);
    const st = s.current;
    const L = layout(w, h);
    if (!st.ready) {
      st.w = w;
      st.h = h;
      serve(w, h);
      st.ready = true;
    }
    st.banner = Math.max(0, st.banner - dt);
    st.hits = st.hits.map((x) => Math.max(0, x - dt));

    const add = (n: number) => {
      st.score += n;
      setScore(st.score);
    };

    // Flippers swing toward up or rest.
    const lTarget = st.left.up ? -REST : REST;
    const rTarget = st.right.up ? Math.PI + REST : Math.PI - REST;
    const lPrev = st.left.a, rPrev = st.right.a;
    const step = FLIP_SPEED * dt;
    st.left.a += Math.max(-step, Math.min(step, lTarget - st.left.a));
    st.right.a += Math.max(-step, Math.min(step, rTarget - st.right.a));
    const lw = (st.left.a - lPrev) / Math.max(dt, 0.001), rw = (st.right.a - rPrev) / Math.max(dt, 0.001);
    const tipL = { x: L.lp.x + Math.cos(st.left.a) * L.L, y: L.lp.y + Math.sin(st.left.a) * L.L };
    const tipR = { x: L.rp.x + Math.cos(st.right.a) * L.L, y: L.rp.y + Math.sin(st.right.a) * L.L };

    if (!st.over) {
      if (st.wait > 0) st.wait -= dt;
      const b = st.ball;
      const sub = 5;
      for (let k = 0; k < sub && st.wait <= 0; k++) {
        const h2 = dt / sub;
        b.vy += G * h2;
        b.x += b.vx * h2;
        b.y += b.vy * h2;
        for (const sg of L.walls) collideSeg(b, sg, L.r, 0.45);
        // Flippers: a moving surface adds its own speed to the bounce.
        collideSeg(b, { ax: L.lp.x, ay: L.lp.y, bx: tipL.x, by: tipL.y }, L.r + 3, 0.3, (px, py) => [-lw * (py - L.lp.y), lw * (px - L.lp.x)]);
        collideSeg(b, { ax: L.rp.x, ay: L.rp.y, bx: tipR.x, by: tipR.y }, L.r + 3, 0.3, (px, py) => [-rw * (py - L.rp.y), rw * (px - L.rp.x)]);
        L.bumpers.forEach((bp, i) => {
          const dx = b.x - bp.x, dy = b.y - bp.y;
          const d = Math.hypot(dx, dy);
          if (d < bp.R + L.r && d > 0) {
            const nx = dx / d, ny = dy / d;
            b.x = bp.x + nx * (bp.R + L.r);
            b.y = bp.y + ny * (bp.R + L.r);
            const rel = b.vx * nx + b.vy * ny;
            b.vx -= 2 * rel * nx;
            b.vy -= 2 * rel * ny;
            b.vx += nx * 420;
            b.vy += ny * 420;
            if (st.hits[i]! < 0.08) {
              add(100);
              sfx.hit();
            }
            st.hits[i] = 0.18;
          }
        });
        L.lights.forEach((lt, i) => {
          if (!st.lights[i] && Math.hypot(b.x - lt.x, b.y - lt.y) < L.r * 2.2) {
            st.lights[i] = true;
            add(50);
            sfx.tap();
            if (st.lights.every(Boolean)) {
              add(500);
              st.banner = 1.4;
              sfx.win();
              st.lights = [false, false, false, false];
            }
          }
        });
        const v = Math.hypot(b.vx, b.vy);
        if (v > 1900) (b.vx *= 1900 / v), (b.vy *= 1900 / v);
      }
      // Drained.
      if (b.y > h + L.r * 2) {
        st.balls--;
        setBalls(st.balls);
        sfx.miss();
        if (st.balls <= 0) {
          st.over = true;
          sfx.over();
          end.current(st.score);
        } else serve(w, h);
      }
    }

    // Draw the table.
    g.clearRect(0, 0, w, h);
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#2F3B4A');
    bg.addColorStop(1, '#3B2A25');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#D8C9C3';
    g.lineWidth = 3;
    g.lineCap = 'round';
    for (const sg of L.walls) {
      g.beginPath();
      g.moveTo(sg.ax, sg.ay);
      g.lineTo(sg.bx, sg.by);
      g.stroke();
    }
    L.lights.forEach((lt, i) => {
      g.fillStyle = st.lights[i] ? '#F0CF8E' : 'rgba(240,207,142,0.2)';
      g.beginPath();
      g.arc(lt.x, lt.y, L.r * 0.9, 0, Math.PI * 2);
      g.fill();
    });
    const colors = ['#7FC4C0', '#E9A3AE', '#B9A3D6'];
    L.bumpers.forEach((bp, i) => {
      const lit = st.hits[i]! > 0;
      g.fillStyle = lit ? '#FFFFFF' : colors[i]!;
      g.beginPath();
      g.arc(bp.x, bp.y, bp.R * (lit ? 1.08 : 1), 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.35)';
      g.beginPath();
      g.arc(bp.x, bp.y, bp.R * 0.45, 0, Math.PI * 2);
      g.fill();
    });
    g.strokeStyle = '#E6967A';
    g.lineWidth = 9;
    for (const [p, t] of [[L.lp, tipL], [L.rp, tipR]] as const) {
      g.beginPath();
      g.moveTo(p.x, p.y);
      g.lineTo(t.x, t.y);
      g.stroke();
    }
    if (!st.over) {
      g.fillStyle = '#F6EBE6';
      g.beginPath();
      g.arc(st.ball.x, st.ball.y, L.r, 0, Math.PI * 2);
      g.fill();
    }
    if (st.banner) {
      g.globalAlpha = Math.min(1, st.banner);
      g.fillStyle = '#F0CF8E';
      g.font = `900 ${Math.round(w * 0.08)}px Rubik Variable, sans-serif`;
      g.textAlign = 'center';
      g.fillText('+500!', w / 2, h * 0.2);
      g.globalAlpha = 1;
    }
  }, true);

  // Each finger holds its own flipper, so both can be up at once.
  const fingers = useRef(new Map<number, 'left' | 'right'>());
  const press = (e: React.PointerEvent, up: boolean) => {
    const st = s.current;
    if (up) {
      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
      const side = e.clientX - rect.left < rect.width / 2 ? 'left' : 'right';
      fingers.current.set(e.pointerId, side);
    } else fingers.current.delete(e.pointerId);
    const held = new Set(fingers.current.values());
    st.left.up = held.has('left');
    st.right.up = held.has('right');
  };

  return (
    <div className="ag">
      <div className="ag__hud">
        <b>{score}</b>
        <span className="ag__time">{'●'.repeat(balls)} כדורים</span>
      </div>
      <canvas
        ref={canvas}
        className="ag__canvas is-tall"
        style={{ touchAction: 'none' }}
        onPointerDown={(e) => press(e, true)}
        onPointerUp={(e) => press(e, false)}
        onPointerCancel={(e) => press(e, false)}
        onPointerLeave={(e) => press(e, false)}
      />
    </div>
  );
}
