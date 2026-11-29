import { useEffect, useRef, useState } from 'react';
import { sfx } from '../app/sound';
import type { ArcadeGameProps } from './types';

const TIME = 30;
type Kind = 'mole' | 'gold' | 'cat';
interface Pop { kind: Kind; until: number; hit?: boolean }

/** Whack-a-mole: nine holes, thirty seconds. Gold is worth three, the cat costs two. */
export function Whack({ onEnd }: ArcadeGameProps) {
  const [holes, setHoles] = useState<(Pop | null)[]>(Array(9).fill(null));
  const [score, setScore] = useState(0);
  const [left, setLeft] = useState(TIME);
  const start = useRef(performance.now());
  const done = useRef(false);
  const scoreRef = useRef(0);
  const end = useRef(onEnd);
  end.current = onEnd;

  useEffect(() => {
    const t = window.setInterval(() => {
      const now = performance.now();
      const elapsed = (now - start.current) / 1000;
      setLeft(Math.max(0, Math.ceil(TIME - elapsed)));
      if (elapsed >= TIME && !done.current) {
        done.current = true;
        sfx.over();
        end.current(scoreRef.current);
        return;
      }
      const pace = 1 - Math.min(1, elapsed / TIME) * 0.45;
      setHoles((hs) => {
        const next = hs.map((h) => (h && h.until > now ? h : null));
        const free = next.map((h, i) => (h ? -1 : i)).filter((i) => i >= 0);
        if (free.length && Math.random() < 0.5) {
          const i = free[Math.floor(Math.random() * free.length)]!;
          const roll = Math.random();
          next[i] = { kind: roll < 0.1 ? 'gold' : roll < 0.22 ? 'cat' : 'mole', until: now + 950 * pace };
        }
        return next;
      });
    }, 160);
    return () => window.clearInterval(t);
  }, []);

  const whack = (i: number) => {
    const h = holes[i];
    if (!h || h.hit || done.current) return;
    const delta = h.kind === 'gold' ? 3 : h.kind === 'cat' ? -2 : 1;
    if (delta > 0) sfx.hit();
    else sfx.miss();
    scoreRef.current = Math.max(0, scoreRef.current + delta);
    setScore(scoreRef.current);
    setHoles((hs) => hs.map((x, k) => (k === i && x ? { ...x, hit: true, until: performance.now() + 220 } : x)));
  };

  return (
    <div className="ag ag-whack">
      <div className="ag__hud">
        <b>{score}</b>
        <span className="ag__time" style={{ ['--t' as string]: left / TIME }}>
          {left} שנ׳
        </span>
      </div>
      <div className="whack__grid">
        {holes.map((h, i) => (
          <button key={i} className="whack__hole" onPointerDown={() => whack(i)} aria-label={h ? (h.kind === 'cat' ? 'חתול' : 'חפרפרת') : 'גומה ריקה'}>
            <span className={`whack__pop ${h ? 'is-up' : ''} ${h?.hit ? 'is-hit' : ''} is-${h?.kind ?? 'mole'}`}>
              <svg viewBox="-30 -34 60 50" aria-hidden="true">
                {h?.kind === 'cat' ? (
                  <g>
                    <path d="M-20 -14l4 -16 10 10M20 -14l-4 -16 -10 10" fill="#F0B98C" stroke="#76564E" strokeWidth={2} strokeLinejoin="round" />
                    <ellipse cx={0} cy={0} rx={22} ry={20} fill="#F0B98C" stroke="#76564E" strokeWidth={2} />
                    <path d="M-9 -4v2M9 -4v2M-3 5l3 2 3 -2" stroke="#76564E" strokeWidth={2.2} strokeLinecap="round" fill="none" />
                  </g>
                ) : (
                  <g>
                    <ellipse cx={0} cy={2} rx={22} ry={22} fill={h?.kind === 'gold' ? '#F0CF8E' : '#B98F7A'} stroke="#76564E" strokeWidth={2} />
                    <ellipse cx={0} cy={8} rx={10} ry={7} fill={h?.kind === 'gold' ? '#FBEFC9' : '#E2C6B6'} />
                    <circle cx={-8} cy={-5} r={2.6} fill="#3B2A25" />
                    <circle cx={8} cy={-5} r={2.6} fill="#3B2A25" />
                    <ellipse cx={0} cy={3} rx={4} ry={3} fill="#E9A3AE" />
                    {h?.hit && <path d="M-12 -8l6 6M-6 -8l-6 6M6 -8l6 6M12 -8l-6 6" stroke="#3B2A25" strokeWidth={2} />}
                  </g>
                )}
              </svg>
            </span>
            <span className="whack__rim" />
          </button>
        ))}
      </div>
    </div>
  );
}
