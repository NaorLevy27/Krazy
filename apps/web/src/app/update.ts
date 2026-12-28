import { registerSW } from 'virtual:pwa-register';

/*
 * App updates. The card shows as soon as the site has a newer build than the one running, and the
 * app swaps to it only on a tap, so a puzzle is never cut short.
 *
 * Two things can tell: the service worker, once it has a new build ready, and build.json, asked
 * straight from the network. The second is there because the first can lag well behind a release,
 * and on iPhones sometimes stays silent.
 */



/** What a version is called and what changed in it, in words for the player. */
export interface News {
  readonly version: string | null;
  readonly notes: readonly string[];
}
let news: News = { version: null, notes: [] };
export const latest = () => news;

type Listener = () => void;
const listeners = new Set<Listener>();
/** The newest build known of, when it is newer than this one. */
let found: string | null = null;
let apply: ((reload?: boolean) => Promise<void>) | null = null;
let worker: ServiceWorkerRegistration | undefined;

const COUNTDOWN = import.meta.env.VITE_COUNTDOWN_ONLY === '1';

function announce(build: string) {
  if (found === build) return;
  found = build;
  listeners.forEach((l) => l());
}

/** Asks the site which build is live. Quiet when offline. */
async function askSite(): Promise<'new' | 'current' | 'offline'> {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}build.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return 'offline';
    const { builtAt, version, notes } = (await res.json()) as { builtAt?: unknown; version?: unknown; notes?: unknown };
    if (typeof builtAt === 'string' && Date.parse(builtAt) > Date.parse(__BUILT_AT__)) {
      news = { version: typeof version === 'string' ? version : null, notes: Array.isArray(notes) ? notes.filter((n): n is string => typeof n === 'string').slice(0, 8) : [] };
      announce(builtAt);
      void worker?.update().catch(() => undefined);
      return 'new';
    }
    return 'current';
  } catch {
    // No connection: asked again later.
    return 'offline';
  }
}

/** Asked for by hand, from the settings. Opens the window again when there is something. */
export async function checkNow(): Promise<'new' | 'current' | 'offline'> {
  const r = await askSite();
  if (r === 'new') listeners.forEach((l) => l());
  return r;
}

export function startUpdates(): void {
  if (import.meta.env.VITE_PREVIEW || import.meta.env.DEV) return;
  let last = 0;
  const check = () => {
    if (document.visibilityState !== 'visible' || Date.now() - last < 20_000) return;
    last = Date.now();
    void worker?.update().catch(() => undefined);
    if (!COUNTDOWN) void askSite();
  };
  if ('serviceWorker' in navigator) {
    try {
      apply = registerSW({
        immediate: true,
        onNeedRefresh() {
          // The countdown site takes a new night's build at once: there is no city or long game
          // to interrupt, and a door must not stay hidden behind an old version.
          if (COUNTDOWN) void apply?.(true);
          // The site says what is in it; without an answer the window opens all the same.
          else void askSite().then((r) => r !== 'new' && announce(found ?? 'ready'));
        },
        onRegisteredSW(_url, registration) {
          worker = registration;
        },
      });
    } catch {
      /* offline cache unavailable; the app still runs */
    }
  }
  check();
  // Coming back to the app, by whichever of these the phone reports.
  document.addEventListener('visibilitychange', check);
  window.addEventListener('focus', check);
  window.addEventListener('pageshow', check);
  window.addEventListener('online', check);
  window.setInterval(check, 3 * 60_000);
}

/** Calls back whenever a newer version turns up; returns an unsubscribe. */
export function onUpdateReady(l: Listener): () => void {
  listeners.add(l);
  if (found) l();
  return () => listeners.delete(l);
}

const wait = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));
/** Whether it came through in time. An iPhone may leave any of the calls below without an answer, for good. */
const within = (p: Promise<unknown> | undefined, ms: number): Promise<boolean> =>
  Promise.race([Promise.resolve(p).then(() => true, () => false), wait(ms).then(() => false)]);

/**
 * Goes to the new version, whatever state the offline copy is in. No step may hang: each has its
 * time, and past it there is another way. Says 'slow' when the site itself can't be reached, and
 * then nothing was touched. `stopped`: the player chose to go on playing meanwhile.
 */
export async function applyUpdate(stopped: () => boolean = () => false): Promise<'slow' | 'done'> {
  try {
    await within(worker?.update(), 5000);
    // Usually it is ready already, or a few seconds away; longer on a weak line.
    for (let i = 0; i < 50 && worker?.installing && !stopped(); i++) await wait(500);
    if (stopped()) return 'done';
    if (worker?.waiting) {
      const taken = new Promise<void>((r) => navigator.serviceWorker.addEventListener('controllerchange', () => r(), { once: true }));
      worker.waiting.postMessage({ type: 'SKIP_WAITING' });
      await within(taken, 4000);
    } else if (worker) {
      // The offline copy is stuck on the old build. Dropping it makes the reload fetch everything
      // new, so first be sure that the site answers. Progress lives elsewhere and is not touched.
      const stop = new AbortController();
      const reached = await within(fetch(`${import.meta.env.BASE_URL}build.json?t=${Date.now()}`, { cache: 'no-store', signal: stop.signal }).then((r) => (r.ok ? r.text() : Promise.reject(new Error('site')))), 6000);
      stop.abort();
      if (!reached) return 'slow';
      if (stopped()) return 'done';
      await within(worker.unregister(), 3000);
      await within(caches.keys().then((all) => Promise.all(all.map((k) => caches.delete(k)))), 3000);
    }
  } catch {
    // The reload below still does what it can.
  }
  window.location.reload();
  return 'done';
}

const LAST = 'krazy.seen.build';
/** True once after the app moved to a newer build, however it got there. */
export function justUpdated(): boolean {
  try {
    const was = localStorage.getItem(LAST);
    localStorage.setItem(LAST, __BUILT_AT__);
    return was !== null && was !== __BUILT_AT__;
  } catch {
    return false;
  }
}
