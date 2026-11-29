import { useRef, useState } from 'react';
import { sfx } from '../app/sound';
import { fitCanvas, useLoop } from './useLoop';
import type { ArcadeGameProps } from './types';

const COINS = 10;

interface Coin { x: number; y: number; r: number; fall: number; gold: boolean }

/**
 * Coin pusher, seen from above: a shelf slides forward and back at the top of a tray packed
 * with coins. Drop a coin in front of the shelf; the shelf shoves the pile, and every coin
 * pushed over the bottom edge is yours. Score: coins won (a gold one counts three).
 */
export function Pusher({ onEnd }: ArcadeGameProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [won, setWon] = useState(0);
  const [left, setLeft] = useState(COINS);
  const s = useRef({ ready: false, w: 0, h: 0, coins: [] as Coin[], t: 0, hand: COINS, won: 0, lastDrop: -1, over: false, flash: 0 });
  const end = useRef(onEnd);
  end.current = onEnd;

  const geometry = (w: number, h: number) => {
    const r = Math.max(11, w * 0.052);
    const barH = h * 0.16;
    const reach = h * 0.17;
    return { r, barH, reach };
  };

  const setup = (w: number, h: number) => {
    const st = s.current;
    const { r, barH, reach } = geometry(w, h);
    const coins: Coin[] = [];
    // A packed pile, row by row from the front edge back to where the shelf reaches, with a
    // little jitter and a few gaps, so a push travels through it but not all at once.
    const dx = 2 * r * 1.02, dy = Math.sqrt(3) * r * 1.02;
    let row = 0;
    for (let y = h - r * 1.15; y > barH + reach + r; y -= dy, row++) {
      for (let x = r + (row % 2 ? dx / 2 : 0); x < w - r; x += dx) {
        if (Math.random() < 0.16) continue;
        coins.push({ x: x + (Math.random() - 0.5) * r * 0.2, y: y + (Math.random() - 0.5) * r * 0.2, r, fall: 0, gold: Math.random() < 0.09 });
      }
    }
    st.coins = coins;
    st.w = w;
    st.h = h;
    st.ready = true;
  };

  useLoop((dt) => {
    const c = canvas.current;
    if (!c) return;
    const { w, h, g } = fitCanvas(c);
    const st = s.current;
    if (!st.ready) setup(w, h);
    st.t += dt;
    st.flash = Math.max(0, st.flash - dt);
    const { r, barH, reach } = geometry(w, h);
    // The shelf: slides forward by `reach` and back, about every 2.4 seconds.
    const front = barH + (reach * (1 - Math.cos(st.t * 2.6))) / 2;

    // The shelf pushes whatever is in front of it; coins push one another.
    for (const k of st.coins) if (!k.fall && k.y - k.r < front) k.y = front + k.r;
    for (let it = 0; it < 4; it++) {
      for (let i = 0; i < st.coins.length; i++) {
        const a = st.coins[i]!;
        if (a.fall) continue;
        for (let j = i + 1; j < st.coins.length; j++) {
          const b = st.coins[j]!;
          if (b.fall) continue;
          const dx = b.x - a.x, dy = b.y - a.y;
          const d = Math.hypot(dx, dy);
          const min = a.r + b.r;
          if (d > 0 && d < min) {
            const over = min - d;
            const nx = dx / d, ny = dy / d;
            // Friction on the tray: pressure travels forward, away from the shelf. The coin
            // nearer the shelf barely gives way; the one in front takes most of the shove.
            const aBack = a.y < b.y;
            const aStuck = a.y - a.r <= front + 0.5, bStuck = b.y - b.r <= front + 0.5;
            const shareA = aStuck ? 0 : bStuck ? 1 : aBack ? 0.12 : 0.88;
            a.x -= nx * over * shareA * 0.8;
            a.y -= ny * over * shareA;
            b.x += nx * over * (1 - shareA) * 0.8;
            b.y += ny * over * (1 - shareA);
          }
        }
      }
      for (const k of st.coins) {
        if (k.fall) continue;
        k.x = Math.min(w - k.r, Math.max(k.r, k.x));
        if (k.y - k.r < front) k.y = front + k.r;
      }
    }
    // Over the edge: it falls, and it's hers.
    for (const k of st.coins) {
      if (!k.fall && k.y > h - k.r * 0.35) {
        k.fall = 0.001;
        st.won += k.gold ? 3 : 1;
        setWon(st.won);
        st.flash = 0.35;
        k.gold ? sfx.win() : sfx.coin();
      }
      if (k.fall) k.fall += dt;
    }
    st.coins = st.coins.filter((k) => k.fall < 0.5);

    if (!st.over && st.hand === 0 && st.t - st.lastDrop > 4) {
      st.over = true;
      sfx.over();
      end.current(st.won);
    }

    // Draw: the tray, the shelf, the coins.
    g.clearRect(0, 0, w, h);
    const tray = g.createLinearGradient(0, 0, 0, h);
    tray.addColorStop(0, '#4B3631');
    tray.addColorStop(1, '#3B2A25');
    g.fillStyle = tray;
    g.fillRect(0, 0, w, h);
    g.fillStyle = st.flash ? `rgba(240,207,142,${0.25 + st.flash})` : 'rgba(240,207,142,0.25)';
    g.fillRect(0, h - 6, w, 6);
    g.fillStyle = '#7FA0C4';
    g.fillRect(0, 0, w, front);
    g.fillStyle = 'rgba(255,255,255,0.18)';
    g.fillRect(0, front - 6, w, 6);
    g.fillStyle = 'rgba(255,255,255,0.55)';
    g.font = `700 ${Math.round(w * 0.04)}px Rubik Variable, sans-serif`;
    g.textAlign = 'center';
    g.fillText(st.hand ? 'נוגעים כאן כדי להפיל מטבע' : 'אין עוד מטבעות', w / 2, front / 2 + 5);
    for (const k of st.coins) {
      g.globalAlpha = k.fall ? Math.max(0, 1 - k.fall * 2) : 1;
      const yy = k.y + (k.fall ? k.fall * 60 : 0);
      g.fillStyle = k.gold ? '#E8B74E' : '#C9C3BE';
      g.beginPath();
      g.arc(k.x, yy, k.r, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = k.gold ? '#B98A2E' : '#8E8782';
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(k.x, yy, k.r * 0.7, 0, Math.PI * 2);
      g.stroke();
      g.globalAlpha = 1;
    }
    void r;
  }, true);

  const drop = (e: React.PointerEvent) => {
    const st = s.current;
    if (st.over || st.hand <= 0 || !st.ready) return;
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const { r, barH } = geometry(st.w, st.h);
    const x = Math.min(st.w - r, Math.max(r, e.clientX - rect.left));
    st.coins.push({ x, y: barH + r + 2, r, fall: 0, gold: false });
    st.hand--;
    st.lastDrop = st.t;
    setLeft(st.hand);
    sfx.tap();
  };

  return (
    <div className="ag">
      <div className="ag__hud">
        <b>{won}</b>
        <span className="ag__time">🪙 {left} ביד</span>
      </div>
      <canvas ref={canvas} className="ag__canvas is-tall" style={{ touchAction: 'none' }} onPointerDown={drop} />
    </div>
  );
}
