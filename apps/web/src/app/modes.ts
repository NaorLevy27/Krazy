import { useSyncExternalStore } from 'react';

/** The ways to play. Every place that offers them reads this one list. A bot is always named before one goes in. */
export type ModeId = 'quick' | 'match' | 'ranked' | 'party' | 'free' | 'story' | 'together';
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
  { id: 'quick', icon: '⚡', name: 'משחק מהיר', line: 'לבד, מול השיא שלי', time: 'כ־2 דק׳', gain: '⭐ + שיא', to: '/quick' },
  { id: 'free', icon: '🎮', name: 'פריסטייל', line: 'אימון לבד, כל המשחקים', time: '1–10 דק׳', gain: '⭐ + שיא', to: '/games/free' },
  { id: 'story', icon: '🗺️', name: 'המסע', line: 'סיפור, תחנה אחרי תחנה', time: 'כ־3 דק׳', gain: '🎁 פרסים', to: '/story' },
  { id: 'together', icon: '🤝', name: 'יחד', line: 'הזמנה לחבר, או טלפון אחד', time: 'כ־6 דק׳', gain: '🪙 + מאזן', to: '/together' },
  { id: 'match', icon: '🌐', name: 'מול שחקן', line: 'יריב אמיתי. אין מישהו פנוי? בוט 🤖', time: 'כ־2 דק׳', gain: '🪙 + 🌶️', to: '/find/quick' },
  { id: 'ranked', icon: '🔥', name: 'מדורג', line: 'אחד על אחד, שלושה משחקים', time: 'כ־6 דק׳', gain: '🔥 להבות', to: '/find/ranked' },
  { id: 'party', icon: '👥', name: 'מרובה משתתפים', line: '2–4 שחקנים, חדר עם קוד', time: '6–12 דק׳', gain: '🪙 + 🌶️', to: '/party' },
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
const UP = 'kz-rooms';
/** The server has its rooms: matches with others are offered only once it has answered for them. */
let rooms = (() => {
  try {
    return localStorage.getItem(UP) === '1';
  } catch {
    return false;
  }
})();
export function setRooms(up: boolean): void {
  if (up === rooms) return;
  rooms = up;
  try {
    localStorage.setItem(UP, up ? '1' : '0');
  } catch {
    // Asked again next time.
  }
  listeners.forEach((l) => l());
}
export const roomsUp = () => rooms;
export const useRooms = (): boolean => useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), () => rooms);
export const offered = (m: Mode, up: boolean) => up || (m.id !== 'match' && m.id !== 'ranked' && m.id !== 'party');
/** What was played last is marked in the menu. */
export function setMode(id: ModeId): void {
  try {
    localStorage.setItem(KEY, id);
  } catch {
    // Quick again next time.
  }
  listeners.forEach((l) => l());
}
export const useMode = (): Mode => {
  const id = useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), read), up = useRooms(), m = MODES.find((x) => x.id === id)!;
  return offered(m, up) ? m : MODES[0]!;
};
