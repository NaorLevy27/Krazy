import { registerSW } from 'virtual:pwa-register';

/*
 * App updates. A new build installs in the background; the app then shows a card and swaps to
 * it only when she taps refresh. Checks again every half hour and whenever the app comes back
 * to the foreground, so an installed app that stays open still hears about new versions.
 */

type Listener = () => void;
const listeners = new Set<Listener>();
let waiting = false;
let apply: ((reload?: boolean) => Promise<void>) | null = null;

export function startUpdates(): void {
  if (import.meta.env.VITE_PREVIEW || !('serviceWorker' in navigator)) return;
  try {
    apply = registerSW({
      immediate: true,
      onNeedRefresh() {
        // The countdown site takes a new night's build at once: there is no city or long game
        // to interrupt, and a door must not stay hidden behind an old version.
        if (import.meta.env.VITE_COUNTDOWN_ONLY === '1') {
          void apply?.(true);
          return;
        }
        waiting = true;
        listeners.forEach((l) => l());
      },
      onRegisteredSW(_url, registration) {
        if (!registration) return;
        const check = () => void registration.update().catch(() => undefined);
        window.setInterval(check, 30 * 60_000);
        document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && check());
      },
    });
  } catch {
    /* offline cache unavailable; the app still runs */
  }
}

/** Calls back once a new version is ready; returns an unsubscribe. */
export function onUpdateReady(l: Listener): () => void {
  listeners.add(l);
  if (waiting) l();
  return () => listeners.delete(l);
}

export function applyUpdate(): void {
  if (apply) void apply(true);
  else window.location.reload();
}
