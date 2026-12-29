import { cleanAvatar, wardrobe, type Avatar } from '@krazy/economy';
import { useMemo, useSyncExternalStore } from 'react';
import { useWallet } from './wallet';

/* The player's character, kept on this device (and in the backup file, with the other krazy.* keys). */

/** In the order of HAIR_COLORS and SKIN_TONES. */
export const HAIR_NAMES = ['חום כהה', 'חום', 'חום בהיר', 'בלונד', 'ג׳ינג׳י', 'שחור', 'אפור', 'לבן', 'ורוד', 'סגול', 'כחול', 'טורקיז', 'ירוק', 'כתום'];
export const SKIN_NAMES = ['בהיר מאוד', 'בהיר', 'בינוני', 'כהה', 'כהה מאוד', 'כהה עמוק'];

const KEY = 'krazy.avatar';
const listeners = new Set<() => void>();
let raw: Partial<Avatar> | null = read();

function read(): Partial<Avatar> | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Avatar> | null;
  } catch {
    return null;
  }
}

export function saveAvatar(a: Avatar): void {
  raw = a;
  try {
    localStorage.setItem(KEY, JSON.stringify(a));
  } catch {
    // Storage off: the look lasts this visit.
  }
  listeners.forEach((l) => l());
}

const useSaved = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => raw,
  );
/** Who was picked to come along; the wallet itself asks, so it can't ask the wallet. */
export const useBuddyKey = (): string | null => useSaved()?.buddy ?? null;

/** The avatar as it can be worn: only pieces she owns. */
export function useAvatar(): Avatar {
  const wallet = useWallet();
  const saved = useSaved();
  const owned = useMemo(() => wardrobe(wallet.purchases), [wallet.purchases]);
  return useMemo(() => cleanAvatar(saved, owned), [saved, owned]);
}
