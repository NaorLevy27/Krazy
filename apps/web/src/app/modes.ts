import { useSyncExternalStore } from 'react';

/** The six ways to play. Every place that offers them reads this one list. */
export type ModeId = 'quick' | 'ranked' | 'party' | 'free' | 'story' | 'together';
export interface Mode {
  readonly id: ModeId;
  readonly icon: string;
  readonly name: string;
  readonly line: string;
  readonly time: string;
  readonly gain: string;
  readonly to: string;
}
export const MODES: readonly Mode[] = [
  { id: 'quick', icon: '⚡', name: 'משחק מהיר', line: 'סיבוב אחד מול שחקן או בוט', time: 'כ־2 דק׳', gain: '🪙 + 🌶️', to: '/find/quick' },
  { id: 'ranked', icon: '🔥', name: 'מדורג', line: 'אחד על אחד, שלושה משחקים', time: 'כ־6 דק׳', gain: '🔥 להבות', to: '/find/ranked' },
  { id: 'party', icon: '👥', name: 'מרובה משתתפים', line: '2–4 שחקנים, חדר עם קוד', time: '6–12 דק׳', gain: '🪙 + 🌶️', to: '/party' },
  { id: 'free', icon: '🎮', name: 'פריסטייל', line: 'אימון לבד, כל המשחקים', time: '1–10 דק׳', gain: '⭐ + שיא', to: '/games/free' },
  { id: 'story', icon: '🗺️', name: 'המסע', line: 'סיפור, תחנה אחרי תחנה', time: 'כ־3 דק׳', gain: '🎁 פרסים', to: '/story' },
  { id: 'together', icon: '🤝', name: 'יחד', line: 'הזמנה לחבר, או טלפון אחד', time: 'כ־6 דק׳', gain: '🪙 + מאזן', to: '/together' },
];
const KEY = 'krazy.mode', listeners = new Set<() => void>();
const read = (): ModeId => {
  try {
    const id = localStorage.getItem(KEY);
    return MODES.some((m) => m.id === id) ? (id as ModeId) : 'quick';
  } catch {
    return 'quick';
  }
};
/** What was played last is what the big button plays. */
export function setMode(id: ModeId): void {
  try {
    localStorage.setItem(KEY, id);
  } catch {
    // Quick again next time.
  }
  listeners.forEach((l) => l());
}
export const useMode = (): Mode => {
  const id = useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), read);
  return MODES.find((m) => m.id === id)!;
};
