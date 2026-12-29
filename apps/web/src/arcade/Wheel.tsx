import { LIGHTS } from '@krazy/economy';
import { useEffect, useRef, useState } from 'react';
import { buzz } from '../app/haptics';
import { sfx } from '../app/sound';
import { FunFrame, useFun } from './FunFrame';

const N = LIGHTS.length;
/** A light that runs round sixteen numbers. The button stops it, and it rolls a little further: always the same way. */
export function LightWheel() {
  const fun = useFun('wheel');
  const [at, setAt] = useState(0);
  const [stopping, setStopping] = useState(false);
  const run = useRef({ pos: 0, v: 0, stop: false });
  const { stage, end } = fun;
  useEffect(() => {
    if (stage !== 'on') return;
    const r = run.current;
    // Every go runs at its own speed, so the eye has to learn it again.
    Object.assign(r, { v: 11 + Math.random() * 5, stop: false });
    setStopping(false);
    let raf = 0, last = performance.now(), told = -1;
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (r.stop) r.v = Math.max(0, r.v - 15 * dt);
      r.pos += r.v * dt;
      const i = Math.floor(r.pos) % N;
      if (i !== told) (told = i), setAt(i), sfx.tick();
      if (r.stop && r.v <= 0.4) return end(LIGHTS[i]!);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [stage, end]);
  return (
    <FunFrame id="wheel" stage={stage} got={fun.got} onStart={() => void fun.start()} note="האור רץ. עוצרים אותו, והוא מתגלגל עוד קצת" live={stopping ? 'מאט…' : 'עכשיו? עכשיו?'}>
      <div className={`lights ${stage === 'over' ? 'is-over' : ''}`}>
        {LIGHTS.map((n, i) => (
          <span key={i} className={`${i === at ? 'is-lit' : ''} ${n >= 20 ? 'is-jack' : n >= 5 ? 'is-good' : ''}`} style={{ '--a': `${(i * 360) / N}deg` } as React.CSSProperties}>
            {n}
          </span>
        ))}
        <button
          className="lights__stop"
          disabled={stage !== 'on' || stopping}
          onPointerDown={() => {
            if (stage !== 'on' || run.current.stop) return;
            run.current.stop = true;
            setStopping(true);
            sfx.clamp();
            buzz(16);
          }}
          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && ((run.current.stop = true), setStopping(true))}
        >
          {stage === 'over' ? `${fun.got} 🎟️` : 'עצור!'}
        </button>
      </div>
    </FunFrame>
  );
}
