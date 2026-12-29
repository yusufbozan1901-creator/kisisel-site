// Runs on the owner's phone next to the panel: shows notifications, and says so when there is no internet.
// It keeps no copy of anything.

const OFFLINE = `<!doctype html><html lang="tr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Panel</title><body style="margin:0;min-height:100vh;display:grid;place-content:center;gap:16px;text-align:center;padding:24px;background:#121413;color:#eef1ef;font:16px system-ui">
<b style="font-size:22px">İnternet bağlantısı yok</b><span>Bağlanınca yeniden dene.</span>
<button onclick="location.reload()" style="min-height:48px;border:0;border-radius:10px;background:#8fd6ae;color:#0d2418;font:700 16px system-ui">Yeniden dene</button>`;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (event) => {
  if (event.request.mode !== 'navigate' || event.request.method !== 'GET') return;
  event.respondWith(
    fetch(event.request).catch(() => new Response(OFFLINE, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }))
  );
});

self.addEventListener('push', (event) => {
  let news = {};
  try {
    news = event.data.json();
  } catch {
    // Something must always be shown, or the phone takes the permission back
  }
  const shown = self.registration.showNotification(news.title || 'Panelinde yenilik var', {
    body: news.body || '',
    icon: '/panel-192.png',
    badge: '/panel-badge.png',
    tag: news.tag,
    lang: 'tr',
    data: { hash: news.hash || '' },
  });
  const counted =
    typeof news.count === 'number' && self.navigator.setAppBadge
      ? self.navigator.setAppBadge(news.count).catch(() => undefined)
      : undefined;
  event.waitUntil(Promise.all([shown, counted]));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const hash = event.notification.data?.hash || '';
  const open = async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const panel = windows.find(({ url }) => new URL(url).pathname === '/panel');
    if (!panel) return self.clients.openWindow('/panel' + hash);
    // The open panel moves by itself, so nothing half written is lost
    panel.postMessage({ hash });
    return panel.focus();
  };
  event.waitUntil(open());
});
