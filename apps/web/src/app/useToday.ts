import { localDay } from '@krazy/game-sdk';
import { useEffect, useState } from 'react';

/** Today's date (YYYY-MM-DD), kept right when midnight passes or the app wakes up tomorrow. */
export function useToday(): string {
  const [day, setDay] = useState(() => localDay());
  useEffect(() => {
    const check = () => setDay(localDay());
    const midnight = new Date();
    midnight.setHours(24, 0, 1, 0);
    const t = window.setTimeout(check, midnight.getTime() - Date.now());
    document.addEventListener('visibilitychange', check);
    window.addEventListener('focus', check);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('focus', check);
    };
  }, [day]);
  return day;
}

/** Noon of a YYYY-MM-DD day, for functions that take a Date. */
export const dateOf = (day: string) => new Date(`${day}T12:00:00`);
