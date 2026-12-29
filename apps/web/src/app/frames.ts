import { FRAMES, type Mastered } from '@krazy/economy';
import { useSyncExternalStore } from 'react';

/* The frame a player put on a game's board: 'off', or the best one won. Kept with the other krazy.* keys. */
const KEY = 'krazy.frames';
const heard = new Set<() => void>();
const read = () => {
  try {
    return localStorage.getItem(KEY) ?? '{}';
  } catch {
    return '{}';
  }
};
export function setFrame(game: string, on: boolean): void {
  try {
    const all = JSON.parse(read()) as Record<string, string>;
    if (on) delete all[game];
    else all[game] = 'off';
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    // It stays as it was.
  }
  heard.forEach((f) => f());
}
/** The frame to draw round a game, or null. The best one is on by itself. */
export function useFrame(game: string, m: Mastered | undefined): string | null {
  const raw = useSyncExternalStore((f) => (heard.add(f), () => heard.delete(f)), read);
  if (!m?.step || !FRAMES.includes(m.step.id)) return null;
  return raw.includes(`"${game}":"off"`) ? null : m.step.id;
}
/** Every game's frame has its own colour. */
export const frameHue = (game: string) => [...game].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 360, 7);
