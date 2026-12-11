/*
 * The server's time, not the phone's: changing the date on the phone must not open a door, or
 * Krazy, early. On start the app asks the site for build.json (never from cache) and takes the
 * Date header of the answer; from then on serverNow() is the phone's clock corrected by that
 * offset. Offline, the phone's clock is all there is (the site itself holds nothing early).
 */

export interface BuildInfo {
  /** 'countdown': only the calendar and the doors published so far; 'full': all of Krazy. */
  readonly mode: 'countdown' | 'full';
  /** The last door this build carries (YYYY-MM-DD). */
  readonly doorsUntil: string;
}

let offset = 0;
let synced = false;
const listeners = new Set<() => void>();

export const serverNow = () => Date.now() + offset;
export const clockSynced = () => synced;

/** Calls back once the server's time is known; returns an unsubscribe. */
export function onClockSync(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** Offset of the server's clock from the phone's, from a response's Date header. */
export function offsetFrom(dateHeader: string | null, sentAt: number, receivedAt: number): number | undefined {
  const server = dateHeader ? Date.parse(dateHeader) : NaN;
  if (Number.isNaN(server)) return undefined;
  // The header has whole seconds and was stamped somewhere in the round trip: aim at its middle.
  return server + 500 - (sentAt + receivedAt) / 2;
}

export async function syncClock(): Promise<BuildInfo | undefined> {
  try {
    const sentAt = Date.now();
    const res = await fetch(`${import.meta.env.BASE_URL}build.json?t=${sentAt}`, { cache: 'no-store' });
    const o = offsetFrom(res.headers.get('date'), sentAt, Date.now());
    if (o !== undefined) offset = o;
    synced = true;
    listeners.forEach((l) => l());
    return res.ok ? ((await res.json()) as BuildInfo) : undefined;
  } catch {
    return undefined;
  }
}
