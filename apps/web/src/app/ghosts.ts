/*
 * Racing a ghost: the best time at one level of one game, with how far along it was at each
 * moment. The board is another one, so it is a race of pace. Nothing is paid for it.
 */
/** Moments and progress, both 0 to 100. */
export type Track = readonly (readonly [number, number])[];
export interface Ghost {
  readonly ms: number;
  readonly p: Track;
}
const KEY = 'krazy.ghosts', POINTS = 14;
type All = Record<string, Ghost>;
const read = (): All => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as All;
  } catch {
    return {};
  }
};
export const ghostOf = (game: string, d: number): Ghost | null => read()[`${game}:${d}`] ?? null;
/** From what was seen during a game: never backwards, and no more than a few points. */
export function trackOf(seen: readonly (readonly [ms: number, progress: number])[], ms: number): Track {
  let top = 0;
  const up = seen.flatMap(([t, x]): [number, number][] => (x > top && t <= ms ? [[Math.round((t / ms) * 100), Math.round((top = x) * 100)]] : []));
  const step = Math.max(1, Math.ceil(up.length / POINTS));
  return [...up.filter((_, i) => i % step === step - 1 && i < up.length - 1), [100, 100]];
}
export function keepGhost(game: string, d: number, ms: number, seen: readonly (readonly [number, number])[]): void {
  const all = read(), key = `${game}:${d}`;
  if (!(ms > 0) || (all[key] && all[key].ms <= ms)) return;
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...all, [key]: { ms, p: trackOf(seen, ms) } }));
  } catch {
    // The one before stays.
  }
}
/** How far along the ghost is by now, 0 to 1. */
export function ghostAt({ ms, p }: Ghost, now: number): number {
  const t = Math.min(100, (now / ms) * 100);
  let [t0, x0] = [0, 0];
  for (const [t1, x1] of p) {
    if (t <= t1) return (x0 + ((x1 - x0) * (t - t0)) / Math.max(1, t1 - t0)) / 100;
    [t0, x0] = [t1, x1];
  }
  return 1;
}

export interface Race extends Ghost {
  readonly game: string;
  readonly d: number;
  /** "השיא שלך", or a friend's name. */
  readonly who: string;
  readonly mine: boolean;
}
let race: Race | null = null;
export const startRace = (r: Race) => void (race = r);
export const endRace = () => void (race = null);
export const raceFor = (game: string, d: number): Race | null => (race && race.game === game && race.d === d ? race : null);
