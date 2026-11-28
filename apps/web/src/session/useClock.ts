import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Elapsed play time. Runs only while `running` and the app is visible, so switching
 * to WhatsApp mid-puzzle never costs time in a duel.
 */
export function useClock(running: boolean, initialMs: number) {
  const baseRef = useRef(initialMs);
  const startRef = useRef<number | null>(null);
  const [display, setDisplay] = useState(initialMs);

  const read = useCallback(
    () => baseRef.current + (startRef.current === null ? 0 : performance.now() - startRef.current),
    [],
  );

  useEffect(() => {
    baseRef.current = initialMs;
    setDisplay(initialMs);
  }, [initialMs]);

  useEffect(() => {
    const start = () => {
      if (startRef.current === null && document.visibilityState === 'visible') startRef.current = performance.now();
    };
    const stop = () => {
      if (startRef.current !== null) {
        baseRef.current += performance.now() - startRef.current;
        startRef.current = null;
      }
    };
    const onVisibility = () => (document.visibilityState === 'visible' ? start() : stop());

    if (!running) {
      stop();
      setDisplay(baseRef.current);
      return;
    }
    start();
    const tick = window.setInterval(() => setDisplay(read()), 250);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(tick);
      document.removeEventListener('visibilitychange', onVisibility);
      stop();
    };
  }, [running, read]);

  return { ms: display, read };
}
