import { secretId } from '@krazy/economy';
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { useMyRoom, useWhole } from '../app/room';
import { useWallet } from '../app/wallet';
import { rpc, useOnline } from './account';

/*
 * The number on a rare thing: how many had got it, this one included. The server gives it, once.
 * Kept here, so that it is there without a connection too.
 */
const KEY = 'krazy.serials', heard = new Set<() => void>();
type Serials = Readonly<Record<string, number>>;
const read = () => {
  try {
    return localStorage.getItem(KEY) ?? '{}';
  } catch {
    return '{}';
  }
};
const parsed = (raw: string): Serials => {
  try {
    return JSON.parse(raw) as Serials;
  } catch {
    return {};
  }
};
export function useSerials(): Serials {
  const raw = useSyncExternalStore((f) => (heard.add(f), () => heard.delete(f)), read);
  return useMemo(() => parsed(raw), [raw]);
}
/** Said the same everywhere. */
export const serialText = (n: number) => `מס׳ ${n}`;

/** Asks for the numbers that are missing. */
export function SerialKeeper() {
  const { session } = useOnline(), { bonuses, ready } = useWallet(), { machines, dolls } = useMyRoom(), whole = useWhole(), have = useSerials();
  const want = useMemo(
    () => [...machines.filter((m) => m.gold).map((m) => `gold:${m.game}`), ...whole.map((id) => `set:${id}`), ...bonuses.filter((b) => b.id.startsWith(secretId(''))).map((b) => b.id), ...dolls.filter((d) => d.kind === 'league' || d.kind === 'season').map((d) => d.id)].filter((id) => !have[id]).slice(0, 200),
    [machines, whole, bonuses, dolls, have],
  );
  const key = ready && session ? want.join() : '';
  useEffect(() => {
    if (!key) return;
    void rpc<Serials>('kz_serials', { p_items: key.split(',') }).then((got) => {
      if (!Object.keys(got).length) return;
      localStorage.setItem(KEY, JSON.stringify({ ...parsed(read()), ...got }));
      heard.forEach((f) => f());
    }).catch(() => undefined);
  }, [key]);
  return null;
}
