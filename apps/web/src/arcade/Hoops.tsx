import { useEffect, useRef, useState } from 'react';
import { sfx } from '../app/sound';
import { fitCanvas, useLoop } from './useLoop';
import type { ArcadeGameProps } from './types';

const TIME = 30;
const G = 1500; // px/s², a soft gravity that reads well on a phone

interface Ball { x: number; y: number; vx: number; vy: number; flying: boolean; scored: boolean; passedTop: boolean }

/** Basketball: flick the ball up into the hoop. After five baskets the hoop starts to slide. */
export function Hoops({ onEnd }: ArcadeGameProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [score, setScore] = useState(0);
  const [left, setLeft] = useState(TIME);
  const s = useRef({ score: 0, t: 0, over: false, ball: null as Ball | null, hoopX: 0.5, drag: null as null | { x: number; y: number; t: number }, flash: 0 });
  const end = useRef(onEnd);
  end.current = onEnd;

  const reset = (w: number, h: number) => {
    s.current.ball = { x: w / 2, y: h - 70, vx: 0, vy: 0, flying: false, scored: false, passedTop: false };
  };

  useLoop((dt) => {
    const c = canvas.current;
    if (!c) return;
    const { w, h, g } = fitCanvas(c);
    const st = s.current;
    if (!st.ball) reset(w, h);
    const b = st.ball!;
    if (!st.over) {
      st.t += dt;
      const l = Math.max(0, Math.ceil(TIME - st.t));
      if (l !== left) setLeft(l);
      if (st.t >= TIME && !b.flying) {
        st.over = true;
        sfx.over();
        end.current(st.score);
      }
    }
    // The hoop: still at first, then sliding side to side.
    const moving = st.score >= 5;
    const hx = moving ? w * (0.5 + 0.3 * Math.sin(st.t * (1 + st.score * 0.04))) : w * st.hoopX;
    const hy = h * 0.28;
    const rim = Math.min(46, w * 0.12);
    if (b.flying) {
      b.vy += G * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y < hy - 10) b.passedTop = true;
      // Through the hoop: coming down, inside the rim, from above it.
      if (!b.scored && b.passedTop && b.vy > 0 && Math.abs(b.y - hy) < 10 && Math.abs(b.x - hx) < rim - 10) {
        b.scored = true;
        st.score += 1;
        st.flash = 0.6;
        setScore(st.score);
        sfx.coin();
      }
      // Off the rim's ends.
      for (const ex of [hx - rim, hx + rim]) {
        const dx = b.x - ex, dy = b.y - hy;
        if (dx * dx + dy * dy < 16 * 16) {
          b.vx = dx * 8;
          b.vy = Math.abs(b.vy) * 0.4;
          sfx.tap();
        }
      }
      if (b.y > h + 40 || b.x < -40 || b.x > w + 40) reset(w, h);
    }
    st.flash = Math.max(0, st.flash - dt);

    // Draw: court floor, backboard, rim and net, ball.
    g.clearRect(0, 0, w, h);
    const floor = g.createLinearGradient(0, 0, 0, h);
    floor.addColorStop(0, '#FBEFEA');
    floor.addColorStop(1, '#F3DCD2');
    g.fillStyle = floor;
    g.fillRect(0, 0, w, h);
    g.fillStyle = st.flash ? '#FFF6D8' : '#FFFFFF';
    g.strokeStyle = '#76564E';
    g.lineWidth = 2;
    g.beginPath();
    g.roundRect(hx - rim * 1.5, hy - rim * 1.7, rim * 3, rim * 1.6, 8);
    g.fill();
    g.stroke();
    g.strokeStyle = '#E6967A';
    g.strokeRect(hx - rim * 0.6, hy - rim * 1.1, rim * 1.2, rim * 0.9);
    g.strokeStyle = 'rgba(118,86,78,0.45)';
    g.lineWidth = 1.2;
    for (let i = 0; i <= 6; i++) {
      const x0 = hx - rim + (i * 2 * rim) / 6;
      g.beginPath();
      g.moveTo(x0, hy);
      g.lineTo(hx - rim * 0.6 + (i * 1.2 * rim) / 6, hy + rim * 0.9);
      g.stroke();
    }
    g.strokeStyle = '#D9533F';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(hx - rim, hy);
    g.lineTo(hx + rim, hy);
    g.stroke();
    g.fillStyle = '#E6967A';
    g.strokeStyle = '#76564E';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(b.x, b.y, 18, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.beginPath();
    g.moveTo(b.x - 18, b.y);
    g.lineTo(b.x + 18, b.y);
    g.moveTo(b.x, b.y - 18);
    g.quadraticCurveTo(b.x + 10, b.y, b.x, b.y + 18);
    g.stroke();
    if (!b.flying && !st.over) {
      g.fillStyle = 'rgba(118,86,78,0.55)';
      g.font = '600 14px system-ui';
      g.textAlign = 'center';
      g.fillText('מחליקים למעלה ↑', w / 2, h - 18);
    }
  }, true);

  const down = (e: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    s.current.drag = { x: e.clientX - r.left, y: e.clientY - r.top, t: performance.now() };
  };
  const up = (e: React.PointerEvent) => {
    const st = s.current;
    const d = st.drag;
    st.drag = null;
    if (!d || !st.ball || st.ball.flying || st.over) return;
    const r = canvas.current!.getBoundingClientRect();
    const dx = e.clientX - r.left - d.x, dy = e.clientY - r.top - d.y;
    const dt = Math.max(0.06, (performance.now() - d.t) / 1000);
    if (dy > -20) return;
    // The flick's speed, tamed into a throw that can reach the hoop.
    const vy = Math.max(-1500, Math.min(-650, (dy / dt) * 0.9));
    const vx = Math.max(-500, Math.min(500, (dx / dt) * 0.6));
    Object.assign(st.ball, { vx, vy, flying: true, scored: false, passedTop: false });
    sfx.tap();
  };

  useEffect(() => () => void (s.current.over = true), []);

  return (
    <div className="ag">
      <div className="ag__hud">
        <b>{score}</b>
        <span className="ag__time" style={{ ['--t' as string]: left / TIME }}>
          {left} שנ׳
        </span>
      </div>
      <canvas ref={canvas} className="ag__canvas" onPointerDown={down} onPointerUp={up} onPointerCancel={() => (s.current.drag = null)} />
    </div>
  );
}
