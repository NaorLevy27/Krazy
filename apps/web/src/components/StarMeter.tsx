import { IconStar } from '@krazy/ui';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';

interface Props {
  /** Balance before this game's stars, and after. */
  from: number;
  to: number;
  /** Where the stars take off from (the "+N" line). */
  source: RefObject<HTMLElement | null>;
  /** Start once the sheet has settled. */
  start: boolean;
}

interface Flyer {
  id: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
  delay: number;
  arc: number;
}

const FLIGHT_MS = 700;

/**
 * The star balance, with this game's stars flying into it one by one: each landing bumps the
 * meter and counts it up, so the reward is felt, not just read.
 */
export function StarMeter({ from, to, source, start }: Props) {
  const meter = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(from);
  const [flyers, setFlyers] = useState<Flyer[]>([]);
  const [bump, setBump] = useState(0);
  const done = useRef(false);

  useEffect(() => {
    if (!start || done.current) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const t = window.setTimeout(() => {
      done.current = true;
      const a = source.current?.getBoundingClientRect();
      const b = meter.current?.getBoundingClientRect();
      const gain = to - from;
      if (reduce || !a || !b || gain <= 0) return setShown(to);
      const count = Math.min(gain, 10);
      const x = a.left + a.width / 2, y = a.top + a.height / 2;
      const tx = b.left + 18, ty = b.top + b.height / 2;
      setFlyers(
        Array.from({ length: count }, (_, i) => ({
          id: i,
          x: x + (i - count / 2) * 9,
          y,
          dx: tx - x - (i - count / 2) * 9,
          dy: ty - y,
          delay: i * 110,
          arc: -40 - ((i * 37) % 50),
        })),
      );
      // Each landing adds its share; the last one lands exactly on the new total.
      for (let i = 0; i < count; i++) {
        window.setTimeout(() => {
          setShown(from + Math.round(((i + 1) / count) * gain));
          setBump((n) => n + 1);
        }, i * 110 + FLIGHT_MS);
      }
      window.setTimeout(() => setFlyers([]), (count - 1) * 110 + FLIGHT_MS + 60);
    }, 1150);
    return () => window.clearTimeout(t);
  }, [start, from, to, source]);

  return (
    <>
      <span ref={meter} key={bump} className={`star-meter ${bump ? 'is-bump' : ''}`} aria-label={`${to} כוכבים`}>
        <IconStar size={18} filled className="star-meter__icon" />
        <span className="star-meter__amount">{shown.toLocaleString('he-IL')}</span>
      </span>
      {flyers.length > 0 &&
        createPortal(
          flyers.map((f) => (
            <span
              key={f.id}
              className="star-flyer"
              aria-hidden="true"
              style={
                {
                  left: f.x,
                  top: f.y,
                  '--dx': `${f.dx}px`,
                  '--dy': `${f.dy}px`,
                  '--arc': `${f.arc}px`,
                  animationDelay: `${f.delay}ms`,
                  animationDuration: `${FLIGHT_MS}ms`,
                } as React.CSSProperties
              }
            >
              <IconStar size={20} filled />
            </span>
          )),
          document.body,
        )}
    </>
  );
}
