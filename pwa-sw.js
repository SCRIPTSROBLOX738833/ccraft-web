/* pwa-sw.js — Service Worker خفيف لتثبيت الموقع كتطبيق.
   - الصفحات (navigation): الشبكة أولًا دايمًا (فمفيش خطر تشوف نسخة قديمة)، ولو مفيش نت بيرجّع صفحة بديلة.
   - باقي الطلبات (صور/سكربتات/API): بتروح للشبكة زي ما هي، من غير أي كاش.
   كروم بيتأكد إن الموقع بيرد 200 حتى أوفلاين قبل ما يسمح بالتثبيت، ودي وظيفة الصفحة البديلة. */
var CACHE = 'ccraft-pwa-v1';
var OFFLINE = '/offline.html';

self.addEventListener('install', function (e) {
    e.waitUntil(
        caches.open(CACHE).then(function (c) {
            return c.add(new Request(OFFLINE, { cache: 'reload' })).then(function () {
                return c.add(new Request('/', { cache: 'reload' })).catch(function () {});
            });
        }).then(function () { return self.skipWaiting(); })
    );
});
self.addEventListener('activate', function (e) {
    e.waitUntil(
        caches.keys().then(function (keys) {
            return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
        }).then(function () { return self.clients.claim(); })
    );
});
self.addEventListener('fetch', function (e) {
    var req = e.request;
    if (req.mode !== 'navigate') return; // غير الصفحات: pass-through
    e.respondWith(
        fetch(req).catch(function () {
            return caches.match(req, { ignoreSearch: true }).then(function (r) {
                return (r && !r.redirected && r.status === 200) ? r : caches.match(OFFLINE);
            });
        })
    );
});
