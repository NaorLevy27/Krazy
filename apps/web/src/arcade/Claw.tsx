import { useRef, useState } from 'react';
import { sfx } from '../app/sound';
import { fitCanvas, useLoop } from './useLoop';
import type { ArcadeGameProps } from './types';

/** The toys in the case; `gives` is the plush won (a plush she has already turns into tickets). */
export const CLAW_TOYS = [
  { emoji: '🧸', gives: 'bear' },
  { emoji: '🐰', gives: 'bunny' },
  { emoji: '🐱', gives: 'cat' },
  { emoji: '🦕', gives: 'dino' },
] as const;

type Phase = 'aim' | 'drop' | 'grab' | 'lift' | 'carry' | 'done';

/**
 * The claw machine: hold the button to move the claw, let go to drop it. Right over a toy, it
 * holds on; a little off, it grips and slips on the way up; further off, it closes on nothing.
 * Skill, not luck.
 */
export function Claw({ onEnd, onToy }: ArcadeGameProps & { onToy(gives: string): void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<Phase>('aim');
  const s = useRef({
    x: 40,
    dir: 1,
    y: 0,
    holding: false,
    phase: 'aim' as Phase,
    toys: CLAW_TOYS.flatMap((t) => [t, t]).map((t) => ({ ...t, x: 0, held: false, fall: 0 })),
    placed: false,
    grabbed: -1,
    slip: false,
    t: 0,
  });
  const end = useRef(onEnd);
  end.current = onEnd;
  const toy = useRef(onToy);
  toy.current = onToy;

  const go = (p: Phase) => {
    s.current.phase = p;
    setPhase(p);
  };

  useLoop((dt) => {
    const c = canvas.current;
    if (!c) return;
    const { w, h, g } = fitCanvas(c);
    const st = s.current;
    const floorY = h - 70;
    const chuteX = w - 52;
    if (!st.placed) {
      // Spread the toys along the floor, away from the chute.
      const span = w - 140;
      st.toys = st.toys.sort(() => Math.random() - 0.5).map((t, i) => ({ ...t, x: 40 + (i / (st.toys.length - 1)) * span + (Math.random() - 0.5) * 18 }));
      st.placed = true;
    }
    st.t += dt;
    if (st.phase === 'aim' && st.holding) {
      st.x += st.dir * 120 * dt;
      if (st.x > w - 90) (st.dir = -1);
      if (st.x < 30) (st.dir = 1);
    }
    if (st.phase === 'drop') {
      st.y += 260 * dt;
      if (st.y >= floorY - 70) {
        st.y = floorY - 70;
        // Who is under the claw, and how close.
        let best = -1, bestD = 1e9;
        st.toys.forEach((t, i) => {
          const d = Math.abs(t.x - st.x);
          if (!t.held && d < bestD) (bestD = d), (best = i);
        });
        if (bestD < 30) {
          st.grabbed = best;
          st.slip = bestD > 13;
          st.toys[best]!.held = true;
        } else st.grabbed = -1;
        sfx.tap();
        go('grab');
        st.t = 0;
      }
    }
    if (st.phase === 'grab' && st.t > 0.4) go('lift');
    if (st.phase === 'lift') {
      st.y -= 200 * dt;
      // A loose grip lets go halfway up.
      if (st.grabbed >= 0 && st.slip && st.y < (floorY - 70) / 2) {
        st.toys[st.grabbed]!.held = false;
        st.toys[st.grabbed]!.fall = 1;
        st.grabbed = -1;
        sfx.miss();
      }
      if (st.y <= 0) {
        st.y = 0;
        go(st.grabbed >= 0 ? 'carry' : 'done');
        if (st.grabbed < 0) window.setTimeout(() => end.current(0, false), 700);
      }
    }
    if (st.phase === 'carry') {
      st.x += 160 * dt;
      if (st.x >= chuteX) {
        st.x = chuteX;
        const won = st.toys[st.grabbed]!;
        go('done');
        sfx.win();
        toy.current(won.gives);
        window.setTimeout(() => end.current(1, true), 900);
      }
    }

    // Draw: the glass case, the toys, the claw on its cable, the chute.
    g.clearRect(0, 0, w, h);
    const glass = g.createLinearGradient(0, 0, w, h);
    glass.addColorStop(0, '#FDF3F4');
    glass.addColorStop(1, '#F3E1EA');
    g.fillStyle = glass;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#E9D5C3';
    g.fillRect(0, floorY, w, h - floorY);
    g.fillStyle = '#F6DFE0';
    g.strokeStyle = '#76564E';
    g.lineWidth = 2;
    g.beginPath();
    g.roundRect(chuteX - 30, floorY - 54, 60, 54 + 8, 6);
    g.fill();
    g.stroke();
    g.fillStyle = '#76564E';
    g.font = '700 11px system-ui';
    g.textAlign = 'center';
    g.fillText('פרס', chuteX, floorY - 36);
    g.font = '34px system-ui';
    st.toys.forEach((t, i) => {
      if (t.held) return;
      if (t.fall) t.fall = Math.max(0, t.fall - dt * 2);
      g.fillText(t.emoji, t.x, floorY - 6 - (i % 2) * 8);
    });
    // Cable and claw.
    g.strokeStyle = '#76564E';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(st.x, 0);
    g.lineTo(st.x, st.y + 20);
    g.stroke();
    g.fillStyle = '#C9C2C8';
    g.beginPath();
    g.roundRect(st.x - 14, st.y + 14, 28, 12, 4);
    g.fill();
    g.stroke();
    const open = st.phase === 'aim' || st.phase === 'drop' ? 12 : 4;
    g.lineWidth = 3.5;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(st.x - 8, st.y + 26);
    g.lineTo(st.x - 8 - open, st.y + 46);
    g.lineTo(st.x - 4, st.y + 56);
    g.moveTo(st.x + 8, st.y + 26);
    g.lineTo(st.x + 8 + open, st.y + 46);
    g.lineTo(st.x + 4, st.y + 56);
    g.stroke();
    if (st.grabbed >= 0) {
      g.font = '34px system-ui';
      g.fillText(st.toys[st.grabbed]!.emoji, st.x, st.y + 70);
    }
    // Glass shine.
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.beginPath();
    g.moveTo(w * 0.1, 0);
    g.lineTo(w * 0.22, 0);
    g.lineTo(w * 0.05, h * 0.6);
    g.lineTo(0, h * 0.6);
    g.fill();
  }, true);

  return (
    <div className="ag">
      <div className="ag__hud">
        <span>{phase === 'aim' ? 'מחזיקים כדי לזוז, משחררים כדי לתפוס' : phase === 'done' ? '' : 'המנוף יורד…'}</span>
      </div>
      <canvas ref={canvas} className="ag__canvas" />
      <button
        className="ag__big"
        disabled={phase !== 'aim'}
        onPointerDown={() => {
          if (s.current.phase === 'aim') s.current.holding = true;
        }}
        onPointerUp={() => {
          if (s.current.phase !== 'aim' || !s.current.holding) return;
          s.current.holding = false;
          go('drop');
          sfx.tap();
        }}
        onPointerLeave={() => {
          if (s.current.phase === 'aim' && s.current.holding) {
            s.current.holding = false;
            go('drop');
          }
        }}
      >
        {phase === 'aim' ? 'להחזיק ולשחרר' : '…'}
      </button>
    </div>
  );
}
