import { useRef } from 'react';
import { buzz } from '../app/haptics';

/** A stick for the thumb: as far as it is pushed, so fast it goes. Lets go to the middle. */
export function Stick({ onMove }: { onMove(x: number, z: number): void }) {
  const knob = useRef<HTMLSpanElement>(null);
  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!e.buttons) return;
    const b = e.currentTarget.getBoundingClientRect(), r = b.width / 2;
    let x = (e.clientX - b.left - r) / (r * 0.62), y = (e.clientY - b.top - r) / (r * 0.62);
    const d = Math.hypot(x, y);
    if (d > 1) (x /= d), (y /= d);
    if (knob.current) knob.current.style.transform = `translate(${x * r * 0.5}px, ${y * r * 0.5}px)`;
    // A dead middle, and gentle near it: small moves are the ones that count.
    const soft = (v: number) => (d < 0.12 ? 0 : v * Math.min(1, 0.35 + d * 0.65));
    onMove(soft(x), soft(y));
  };
  const rest = () => {
    if (knob.current) knob.current.style.transform = '';
    onMove(0, 0);
  };
  return (
    <div className="stick" role="application" aria-label="ג׳ויסטיק. במקלדת: חצים" onPointerDown={(e) => (e.currentTarget.setPointerCapture(e.pointerId), buzz(6), move(e))} onPointerMove={move} onPointerUp={rest} onPointerCancel={rest} onContextMenu={(e) => e.preventDefault()}>
      <i>▲</i>
      <i>▼</i>
      <i>◀</i>
      <i>▶</i>
      <span ref={knob} />
    </div>
  );
}
