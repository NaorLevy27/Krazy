import { useMemo } from 'react';

const COLORS = ['#e99aa6', '#f3dc95', '#bcd8ab', '#b2c9ea', '#cfb0e3', '#f6b48f'];

/** Paper confetti and a few balloons drifting over the screen. Decorative, and still for reduced motion. */
export function Confetti({ pieces = 36, balloons = 5 }: { pieces?: number; balloons?: number }) {
  const bits = useMemo(
    () =>
      Array.from({ length: pieces }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 5,
        dur: 4 + Math.random() * 4,
        color: COLORS[i % COLORS.length]!,
        tilt: Math.random() * 360,
      })),
    [pieces],
  );
  const ups = useMemo(() => Array.from({ length: balloons }, (_, i) => ({ left: 8 + ((i * 83) % 84), delay: i * 1.3, color: COLORS[(i * 2) % COLORS.length]! })), [balloons]);
  return (
    <div className="confetti" aria-hidden="true">
      {bits.map((b, i) => (
        <span key={i} className="confetti__bit" style={{ left: `${b.left}%`, animationDelay: `${b.delay}s`, animationDuration: `${b.dur}s`, background: b.color, rotate: `${b.tilt}deg` }} />
      ))}
      {ups.map((b, i) => (
        <span key={`b${i}`} className="confetti__balloon" style={{ left: `${b.left}%`, animationDelay: `${b.delay}s`, background: b.color }} />
      ))}
    </div>
  );
}
