import { useEffect, useRef } from 'react';

/** Calls `step(dt in seconds)` every animation frame while `running`. */
export function useLoop(step: (dt: number) => void, running: boolean) {
  const ref = useRef(step);
  ref.current = step;
  useEffect(() => {
    if (!running) return;
    let last = performance.now();
    let id = 0;
    const tick = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      ref.current(dt);
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [running]);
}

/** A canvas sized to its box at device resolution; returns its css width and height. */
export function fitCanvas(c: HTMLCanvasElement): { w: number; h: number; g: CanvasRenderingContext2D } {
  const r = c.getBoundingClientRect();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (c.width !== Math.round(r.width * dpr) || c.height !== Math.round(r.height * dpr)) {
    c.width = Math.round(r.width * dpr);
    c.height = Math.round(r.height * dpr);
  }
  const g = c.getContext('2d')!;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { w: r.width, h: r.height, g };
}
