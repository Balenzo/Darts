const CACHE = 'balenzo-darts-v7.5';
const FILES = [
  './','./index.html','./style.css','./app.js','./auth.js','./manifest.json','./hero.jpg',
  './logo.png','./clubpagina.jpg','./icon-192.png','./icon-512.png','./apple-touch-icon.png',
  './admin.html','./admin.js','./admin.css','./tablet.html','./tablet.js','./club-darts.js',
  './kiosk-guard.js','./notifications.js','./push-config.js'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith('balenzo-darts-') && key !== CACHE)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  if (event.request.method === 'GET' && new URL(event.request.url).origin === self.location.origin) {
    event.respondWith(fetch(event.request).catch(async () => await caches.match(event.request) || Response.error()));
  }
});

self.addEventListener('push', event => {
  let payload = {};
  try { payload = event.data?.json() || {}; } catch {}
  const route = ['#challenge','#score','#live','#statistieken'].includes(payload.route) ? payload.route : '#home';
  event.waitUntil(self.registration.showNotification(payload.title || 'Bal Enzo Darts', {
    body:payload.body || 'Open de app voor de laatste clubupdates.',
    icon:'./icon-192.png',tag:payload.tag,data:{route}
  }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const route = event.notification.data?.route || '#home';
  const base = new URL('./index.html',self.registration.scope);
  const target = new URL(route,base);
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({type:'window',includeUncontrolled:true});
    const client = windows.find(window => {
      const current = new URL(window.url);
      return current.origin === base.origin &&
        [base.pathname,new URL('./',base).pathname].includes(current.pathname);
    });
    if (!client) return self.clients.openWindow(target.href);
    const opened = await client.navigate(target.href);
    return opened?.focus();
  })());
});
