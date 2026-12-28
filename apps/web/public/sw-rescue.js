// The first-visit screen has no "new version" card, so a phone sitting on it would keep the old
// version for good. It is told apart by its address: a game, and every screen reached by a tap, has
// a "#/" route. Only an app just opened, on the first-visit or the home screen, has none, and only
// then does a new version take over by itself, with one reload. A game is never cut short.
const justOpened = async () => {
  const pages = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  return pages.length > 0 && pages.every((p) => !new URL(p.url).hash) ? pages : null;
};
let rescue = false;
self.addEventListener('install', (e) => {
  e.waitUntil(
    justOpened().then((pages) => {
      if (!pages || !self.registration.active) return undefined;
      rescue = true;
      return self.skipWaiting();
    }),
  );
});
self.addEventListener('activate', (e) => {
  if (!rescue) return;
  e.waitUntil(
    self.clients
      .claim()
      .then(justOpened)
      .then((pages) => {
        // Not awaited: the reload's own request waits for this activation to end, so waiting for
        // it here would hang both.
        for (const p of pages ?? []) p.navigate(p.url).catch(() => undefined);
      }),
  );
});
