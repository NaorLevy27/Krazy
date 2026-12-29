import { useCallback, useEffect, useState } from 'react';
import { store } from './store';

/** Open state for a screen's tour. With `auto`, it opens by itself the first time the screen is seen. */
export function useTour(key: string, auto = false) {
  const [open, setOpen] = useState(false);
  /** It opened by itself: a single card is enough. */
  const [first, setFirst] = useState(false);
  useEffect(() => {
    if (!auto) return;
    let live = true;
    const id = `tour:${key}`;
    void store.seen(id).then((seen) => {
      if (!live || seen) return;
      // A beat, so the screen is drawn before it is dimmed.
      window.setTimeout(() => live && (setFirst(true), setOpen(true)), 600);
      void store.markSeen(id);
    });
    return () => {
      live = false;
    };
  }, [key, auto]);
  return { open, first, start: useCallback(() => (setFirst(false), setOpen(true)), []), close: useCallback(() => setOpen(false), []) };
}
