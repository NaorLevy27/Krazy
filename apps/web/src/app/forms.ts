import { bondAt, formAt } from '@krazy/economy';
import type { KrazykForm } from '@krazy/ui';
import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { useWallet } from './wallet';

/*
 * How each Krazyk looks by now: what it grew into with the player, unless its first look is
 * preferred. That choice is kept by the names of those who stay as they were caught.
 */
const KEY = 'krazy.plain', heard = new Set<() => void>();
const read = () => {
  try {
    return localStorage.getItem(KEY) ?? '[]';
  } catch {
    return '[]';
  }
};
const parsed = (raw: string): readonly string[] => {
  try {
    const all = JSON.parse(raw) as unknown;
    return Array.isArray(all) ? all.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
};
export function usePlain(): ReadonlySet<string> {
  const raw = useSyncExternalStore((f) => (heard.add(f), () => void heard.delete(f)), read);
  return useMemo(() => new Set(parsed(raw)), [raw]);
}
export function setPlain(key: string, on: boolean): void {
  const all = parsed(read()).filter((k) => k !== key);
  try {
    localStorage.setItem(KEY, JSON.stringify(on ? [...all, key] : all));
  } catch {
    // It keeps the look it has.
  }
  heard.forEach((f) => f());
}
/** The form of one's own Krazyks. */
export function useForms(): (key: string) => KrazykForm {
  const { points } = useWallet(), plain = usePlain();
  return useCallback((key) => (plain.has(key) ? 0 : formAt(bondAt(points.get(key) ?? 0).rank)), [points, plain]);
}
