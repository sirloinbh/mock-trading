// Managed file. Edit it in sirloinbh/project-standards templates/app/frontend/public/
// Service worker: makes the app installable, and shows an offline notice. Rules in docs/pwa.md (central repository).
// - Pages: always from the network; when offline, offline.html. Pages are not cached, so data is never stale.
// - Everything else, /assets/ included: not touched. The browser's own cache keeps the hashed files (nginx sends them as immutable)
//   and drops old ones; a copy here would grow with every deploy (#1802).
// - Web Push: `push` shows a notification from the JSON payload { title, body, url, tag } (a repeated tag replaces
//   the earlier notification); `notificationclick` focuses a window already on the
//   url or opens it (same origin only, else '/'). Nothing happens unless an app subscribes to push.
// A new version installs on the next visit, takes over at once, and deletes the caches of older versions.
/* global self, caches */ // Service worker globals for ESLint.
const VERSION = 'v2';
const CACHE = `static-${VERSION}`;
const OFFLINE = '/offline.html';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.add(OFFLINE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

async function networkOrOffline(request) {
  try {
    return await fetch(request);
  } catch {
    return (await caches.match(OFFLINE)) ?? Response.error();
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  if (request.mode === 'navigate') event.respondWith(networkOrOffline(request));
});

// Web Push. The payload is JSON { title, body, url, tag }; a missing or broken payload still shows a plain notification.
function readPayload(event) {
  try {
    const data = event.data ? event.data.json() : {};
    return data && typeof data === 'object' ? data : {};
  } catch {
    return {};
  }
}

// Only a URL on this app's origin is opened; anything else (or an invalid URL) goes to the start page.
function sameOriginUrl(value) {
  try {
    const url = new URL(typeof value === 'string' ? value : '/', self.location.origin);
    return url.origin === self.location.origin ? url.href : new URL('/', self.location.origin).href;
  } catch {
    return new URL('/', self.location.origin).href;
  }
}

self.addEventListener('push', (event) => {
  const payload = readPayload(event);
  const title = typeof payload.title === 'string' && payload.title ? payload.title : 'Notification';
  const options = { data: { url: sameOriginUrl(payload.url) }, icon: '/icons/icon-192.png' };
  if (typeof payload.body === 'string') options.body = payload.body;
  if (typeof payload.tag === 'string') options.tag = payload.tag;
  event.waitUntil(self.registration.showNotification(title, options));
});

// A window already on the url is focused; others are left alone (they may hold unsaved input), and the url opens in a new window.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = sameOriginUrl(event.notification.data && event.notification.data.url);
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      const open = windows.find((client) => client.url === target);
      return open ? open.focus() : self.clients.openWindow(target);
    }),
  );
});
