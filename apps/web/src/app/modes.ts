import { useSyncExternalStore } from 'react';

/** The ways to play. Every place that offers them reads this one list. A bot is always named before one goes in. */
export type ModeId = 'match' | 'ranked' | 'party' | 'free' | 'story' | 'train' | 'together';
export interface Mode {
  readonly id: ModeId;
  readonly icon: string;
  readonly name: string;
  readonly line: string;
  readonly time: string;
  readonly gain: string;
  readonly to: string;
}
/** Two halves: with nobody else, or with others. */
export type Side = 'solo' | 'online';
export const MODES: readonly (Mode & { readonly side: Side })[] = [
  { id: 'story', side: 'solo', icon: '🗺️', name: 'המסע', line: 'סיפור, תחנה אחרי תחנה', time: 'כ־3 דק׳', gain: '🎁 פרסים', to: '/story' },
  { id: 'free', side: 'solo', icon: '🎮', name: 'פריסטייל', line: 'כל המשחקים, גם הארוכים', time: '1–10 דק׳', gain: '⭐ + שיא', to: '/games/free' },
  { id: 'train', side: 'solo', icon: '🤖', name: 'אימון מול בוט', line: 'יריב ממוחשב, גם בלי רשת', time: 'כ־2 דק׳', gain: '🪙', to: '/find/bot' },
  { id: 'ranked', side: 'online', icon: '🔥', name: 'מדורג', line: 'הטוב מחמישה, יריב בדירוג שלך', time: 'כ־8 דק׳', gain: '🔥 דירוג', to: '/find/ranked' },
  { id: 'match', side: 'online', icon: '⚡', name: 'מהיר מול שחקן', line: 'משחק אחד, מול מי שמחפש עכשיו', time: 'כ־2 דק׳', gain: '🪙 + 🌶️', to: '/find/quick' },
  { id: 'together', side: 'online', icon: '🤝', name: 'יחד', line: 'להזמין חבר, או טלפון אחד', time: 'כ־6 דק׳', gain: '🪙 + מאזן', to: '/together' },
  { id: 'party', side: 'online', icon: '👥', name: 'מרובה משתתפים', line: '2–4 שחקנים, גם בקבוצות', time: '6–12 דק׳', gain: '🪙 + 🌶️', to: '/party' },
];
const KEY = 'krazy.mode', listeners = new Set<() => void>();
const read = (): ModeId => {
  try {
    const id = localStorage.getItem(KEY);
    return MODES.some((m) => m.id === id) ? (id as ModeId) : 'story';
  } catch {
    return 'story';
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
    // The first again next time.
  }
  listeners.forEach((l) => l());
}
export const useMode = (): (typeof MODES)[number] => {
  const id = useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), read), up = useRooms(), m = MODES.find((x) => x.id === id)!;
  return offered(m, up) ? m : MODES[0]!;
};
