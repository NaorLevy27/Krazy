/*
 * A tap on a notification leaves where it leads in a small box of the service worker's (see
 * public/push-sw.js). It is read here on every start and return, since an iPhone does not always
 * open the app at that place, or tell it when it only wakes up.
 */
const FRESH = 170_000;
export async function takeTap(): Promise<string | null> {
  try {
    if (!('caches' in window) || !(await caches.has('krazy-tap'))) return null;
    const box = await caches.open('krazy-tap'), left = await box.match('tap');
    if (!left) return null;
    await box.delete('tap');
    const { hash, at } = (await left.json()) as { hash?: unknown; at?: unknown };
    return typeof hash === 'string' && hash.startsWith('#/') && typeof at === 'number' && Date.now() - at < FRESH ? hash : null;
  } catch {
    return null;
  }
}
