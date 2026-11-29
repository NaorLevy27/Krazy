import { useEffect, useRef, useState } from 'react';
import { sfx } from '../app/sound';
import type { ArcadeGameProps } from './types';

const LAMPS = 24;
const ROUNDS = 10;

/** Stop the light: a light runs round a ring; tap as it reaches the marked lamp. Ten rounds, faster each time. */
export function Reaction({ onEnd }: ArcadeGameProps) {
  const [round, setRound] = useState(0);
  const [at, setAt] = useState(0);
  const [target, setTarget] = useState(() => 6 + Math.floor(Math.random() * 12));
  const [score, setScore] = useState(0);
  const [flash, setFlash] = useState<string | null>(null);
  const [paused, setPaused] = useState(false);
  const end = useRef(onEnd);
  end.current = onEnd;

  useEffect(() => {
    if (paused || round >= ROUNDS) return;
    const step = Math.max(32, 90 - round * 6);
    const t = window.setInterval(() => setAt((a) => (a + 1) % LAMPS), step);
    return () => window.clearInterval(t);
  }, [round, paused]);

  const stop = () => {
    if (paused || round >= ROUNDS) return;
    const d = Math.min(Math.abs(at - target), LAMPS - Math.abs(at - target));
    const pts = d === 0 ? 10 : d === 1 ? 5 : d === 2 ? 2 : 0;
    if (pts === 10) sfx.coin();
    else if (pts) sfx.hit();
    else sfx.miss();
    const total = score + pts;
    setScore(total);
    setFlash(pts === 10 ? 'בול! +10' : pts ? `קרוב +${pts}` : 'פספוס');
    setPaused(true);
    window.setTimeout(() => {
      setFlash(null);
      const next = round + 1;
      setRound(next);
      if (next >= ROUNDS) {
        sfx.over();
        end.current(total);
        return;
      }
      setTarget(Math.floor(Math.random() * LAMPS));
      setPaused(false);
    }, 700);
  };

  return (
    <div className="ag">
      <div className="ag__hud">
        <b>{score}</b>
        <span>
          סיבוב {Math.min(round + 1, ROUNDS)} מתוך {ROUNDS}
        </span>
      </div>
      <button className="react__ring" onPointerDown={stop} aria-label="לעצור">
        <svg viewBox="-110 -110 220 220">
          <circle r={100} fill="#3B2A25" />
          <circle r={84} fill="#4B3631" />
          {Array.from({ length: LAMPS }, (_, i) => {
            const a = (i / LAMPS) * Math.PI * 2 - Math.PI / 2;
            const on = i === at;
            return (
              <g key={i}>
                {i === target && <circle cx={Math.cos(a) * 92} cy={Math.sin(a) * 92} r={11} fill="none" stroke="#F0CF8E" strokeWidth={2.5} />}
                <circle cx={Math.cos(a) * 92} cy={Math.sin(a) * 92} r={6.5} fill={on ? '#FFE9A8' : i === target ? '#8A6F3A' : '#6B5450'} style={on ? { filter: 'drop-shadow(0 0 6px #FFD66B)' } : undefined} />
              </g>
            );
          })}
          <text y={8} textAnchor="middle" fontSize={22} fontWeight={800} fill="#FFFFFF">
            {flash ?? 'עצור!'}
          </text>
        </svg>
      </button>
    </div>
  );
}
