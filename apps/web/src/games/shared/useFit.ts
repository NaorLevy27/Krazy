import { useLayoutEffect, useRef, useState } from "react";

/**
 * The largest square cell that fits a cols × rows board in the element's actual space.
 * Measuring beats guessing from the viewport: embedded viewers and browser bars eat height.
 */
export function useFit<T extends HTMLElement>(
  cols: number,
  rows: number,
  max: number,
  gap = 0,
) {
  const ref = useRef<T>(null);
  const [u, setU] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const { width, height } = el.getBoundingClientRect();
      const fit = Math.floor(
        Math.min(
          (width - gap * (cols - 1) - 6) / cols,
          (height - gap * (rows - 1) - 6) / rows,
          max,
        ),
      );
      setU(Math.max(14, fit));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [cols, rows, max, gap]);
  return { ref, u };
}
