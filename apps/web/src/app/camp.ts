import { readKrazyk } from '@krazy/economy';
import { localDay } from '@krazy/game-sdk';
import { useMemo, useSyncExternalStore } from 'react';
import { useBuddy } from '../arcade/Buddy';
import { useForms } from './forms';
import type { RoomCard } from './room';
import { useWallet } from './wallet';

/*
 * Whom friends meet in my garden, what was left in whose garden, and the pictures painted. Kept on
 * the phone with the other krazy.* keys, so it goes up with them; what friends may see of it is on
 * the room's card.
 */
export const AT_CAMP = 4;
export interface CampOne {
  readonly key: string;
  readonly form: 0 | 1 | 2 | 3 | 4;
  readonly shine: boolean;
}
interface Kept {
  readonly who?: readonly string[];
  /** Friend -> the day a snack was left there. */
  readonly left?: Readonly<Record<string, string>>;
  /** Krazyk -> its portrait, a letter a pixel. */
  readonly art?: Readonly<Record<string, string>>;
}
const KEY = 'krazy.camp', heard = new Set<() => void>();
const read = () => {
  try {
    return localStorage.getItem(KEY) ?? '{}';
  } catch {
    return '{}';
  }
};
const parsed = (raw: string): Kept => {
  try {
    return (JSON.parse(raw) as Kept | null) ?? {};
  } catch {
    return {};
  }
};
export function saveCamp(change: Kept): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...parsed(read()), ...change }));
  } catch {
    // It stays as it was.
  }
  heard.forEach((f) => f());
}
export function useCampKept(): Kept {
  const raw = useSyncExternalStore((f) => (heard.add(f), () => void heard.delete(f)), read);
  return useMemo(() => parsed(raw), [raw]);
}
/** Whoever was chosen; otherwise the companion and those closest. */
export function useMyCamp(): readonly CampOne[] {
  const { shelf, points } = useWallet(), buddy = useBuddy(), forms = useForms(), { who } = useCampKept(), pal = buddy ? `${buddy.series}:${buddy.i}` : null;
  return useMemo(() => {
    const mine = [...shelf.count.keys()].filter((k) => readKrazyk(k)), chosen = (who ?? []).filter((k) => mine.includes(k));
    const all = chosen.length ? chosen : [...(pal ? [pal] : []), ...mine.filter((k) => k !== pal).sort((a, b) => (points.get(b) ?? 0) - (points.get(a) ?? 0))];
    return all.slice(0, AT_CAMP).map((key) => ({ key, form: forms(key), shine: shelf.shining.has(key) }));
  }, [shelf, points, pal, forms, who]);
}

/** A snack left in a friend's garden: once a day, and the friend finds it on my card. */
export const leftToday = (kept: Kept, friend: string) => kept.left?.[friend] === localDay();
export const leaveSnack = (kept: Kept, friend: string) => saveCamp({ left: { ...Object.fromEntries(Object.entries(kept.left ?? {}).filter(([, day]) => day >= localDay(new Date(Date.now() - 7 * 86_400_000)))), [friend]: localDay() } });
export const SNACK_COINS = 50;
/** What a friend left for me and was not taken yet, up to two days old. */
export function foundFrom(card: Pick<RoomCard, 'left'> | null | undefined, friend: string, me: string, had: ReadonlySet<string>): string | null {
  const day = card?.left?.[me];
  if (!day || day < localDay(new Date(Date.now() - 2 * 86_400_000)) || day > localDay(new Date(Date.now() + 86_400_000))) return null;
  const id = `campgift:${friend}:${day}`;
  return had.has(id) ? null : id;
}

/* ---------- the paintings: sixteen by sixteen, a letter for each colour ---------- */
export const PAINTS = ['#fff8e8', '#150d3a', '#ff4a5a', '#ff8a3d', '#ffd23f', '#5fd38d', '#5ce1e6', '#5a7fe0', '#b06bff', '#ff5ca8', '#8a5a34'] as const;
export const ART = 16;
export const goodArt = (x: unknown): x is string => typeof x === 'string' && x.length === ART * ART && [...x].every((c) => c >= 'a' && c < String.fromCharCode(97 + PAINTS.length));
