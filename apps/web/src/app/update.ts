import { registerSW } from 'virtual:pwa-register';

/*
 * App updates. The card shows as soon as the site has a newer build than the one running, and the
 * app swaps to it only on a tap, so a puzzle is never cut short.
 *
 * Two things can tell: the service worker, once it has a new build ready, and build.json, asked
 * straight from the network. The second is there because the first can lag well behind a release,
 * and on iPhones sometimes stays silent.
 */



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
async function askSite(): Promise<void> {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}build.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return;
    const { builtAt } = (await res.json()) as { builtAt?: unknown };
    if (typeof builtAt === 'string' && Date.parse(builtAt) > Date.parse(__BUILT_AT__)) {
      announce(builtAt);
      void worker?.update().catch(() => undefined);
    }
  } catch {
    // No connection: asked again later.
  }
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
          else announce(found ?? 'ready');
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

/** Goes to the new version, whatever state the offline copy is in. */
export async function applyUpdate(): Promise<void> {
  try {
    await worker?.update().catch(() => undefined);
    // Usually it is ready already, or a few seconds away.
    for (let i = 0; i < 24 && worker?.installing; i++) await wait(500);
    if (worker?.waiting) {
      const taken = new Promise<void>((r) => navigator.serviceWorker.addEventListener('controllerchange', () => r(), { once: true }));
      worker.waiting.postMessage({ type: 'SKIP_WAITING' });
      await Promise.race([taken, wait(4000)]);
    } else if (worker && navigator.onLine) {
      // The offline copy is stuck on the old build: drop it, and the reload fetches everything new.
      // Progress lives elsewhere (IndexedDB) and is not touched.
      await worker.unregister();
      await Promise.all((await caches.keys()).map((k) => caches.delete(k)));
    }
  } catch {
    // The reload below still does what it can.
  }
  window.location.reload();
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
