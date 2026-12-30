// Notifications: an invitation to a match, or a friend waiting in the room. A tap opens Krazy right there.
self.addEventListener('push', (e) => {
  let m = {};
  try {
    m = e.data.json();
  } catch {
    // Shown without details.
  }
  const base = self.registration.scope;
  e.waitUntil(
    Promise.all([
      self.registration.showNotification(m.title || 'Krazy', {
        body: m.body || 'מחכים לך במשחק',
        icon: new URL('icons/icon-192.png', base).href,
        badge: new URL('icons/icon-192.png', base).href,
        lang: 'he',
        dir: 'rtl',
        tag: m.tag || 'krazy',
        renotify: true,
        data: { url: m.url || '' },
      }),
      // An app that is open shows it at once, without waiting for its next look.
      self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((pages) => pages.forEach((p) => p.postMessage({ krazy: 'ring' }))),
    ]),
  );
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  // Only a place inside the app.
  const hash = /^#\//.test(e.notification.data?.url || '') ? e.notification.data.url : '';
  // Also written down: an iPhone may open the app at its front door, or wake it without the message.
  const kept = hash ? caches.open('krazy-tap').then((c) => c.put('tap', new Response(JSON.stringify({ hash, at: Date.now() })))).catch(() => undefined) : undefined;
  e.waitUntil(kept);
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (pages) => {
      const page = pages[0];
      if (!page) return self.clients.openWindow(self.registration.scope + hash);
      page.postMessage({ krazy: 'open', hash });
      return page.focus().catch(() => undefined);
    }),
  );
});
