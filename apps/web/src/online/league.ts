import { placesOf } from '@krazy/economy';
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { rpc, useOnline } from './account';

/* The place among friends in each finished week. Kept here, so a doll can still say it later. */
const KEY = 'krazy.places', heard = new Set<() => void>();
type Places = Readonly<Record<string, readonly [number, number]>>;
const read = () => {
  try {
    return localStorage.getItem(KEY) ?? '{}';
  } catch {
    return '{}';
  }
};
export function usePlaces(): Places {
  const raw = useSyncExternalStore((f) => (heard.add(f), () => heard.delete(f)), read);
  return useMemo(() => {
    try {
      return JSON.parse(raw) as Places;
    } catch {
      return {};
    }
  }, [raw]);
}
let asked = 0;
/** Asks once in a while; quiet when there is no connection. */
export function PlacesKeeper() {
  const { session } = useOnline(), me = session?.id;
  useEffect(() => {
    if (!me || Date.now() - asked < 6 * 3_600_000) return;
    asked = Date.now();
    void rpc<{ id: string; week: string; heat: number }[]>('kz_weeks').then(
      (rows) => {
        const all = JSON.stringify({ ...(JSON.parse(read()) as Places), ...placesOf(rows, me, Date.now()) });
        if (all === read()) return;
        localStorage.setItem(KEY, all);
        heard.forEach((f) => f());
      },
    ).catch(() => void (asked = 0));
  }, [me]);
  return null;
}
