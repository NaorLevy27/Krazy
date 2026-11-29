import { useCallback, useEffect, useState } from 'react';
import { store } from './store';

/** Open state for a screen's tour. With `auto`, it opens by itself the first time the screen is seen. */
export function useTour(key: string, auto = false) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!auto) return;
    let live = true;
    const id = `tour:${key}`;
    void store.seen(id).then((seen) => {
      if (!live || seen) return;
      // A beat, so the screen is drawn before it is dimmed.
      window.setTimeout(() => live && setOpen(true), 600);
      void store.markSeen(id);
    });
    return () => {
      live = false;
    };
  }, [key, auto]);
  return { open, start: useCallback(() => setOpen(true), []), close: useCallback(() => setOpen(false), []) };
}
