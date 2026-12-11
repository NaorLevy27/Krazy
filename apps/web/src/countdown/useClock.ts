import { useEffect, useState } from 'react';
import { clockSynced, onClockSync, syncClock } from './clock';

let started = false;

/** Starts the server clock once and re-renders when it is known. */
export function useClockSynced(): boolean {
  const [synced, setSynced] = useState(clockSynced());
  useEffect(() => {
    const off = onClockSync(() => setSynced(true));
    if (!started) {
      started = true;
      void syncClock();
    }
    return off;
  }, []);
  return synced;
}
