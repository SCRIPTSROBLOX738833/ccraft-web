/* chat-push-sw.js — بيستقبل إشعارات الشات (منشن/رد) ويعرضها حتى لو الموقع مقفول.
 * بيتسجّل على scope خاص (/chat-push/) عشان ما يتعارضش مع أي service worker تاني على الموقع.
 */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('push', e => {
    let d = {};
    try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data ? e.data.text() : '' }; }
    const url = typeof d.url === 'string' && d.url.startsWith('/') ? d.url : '/chat.html';

    e.waitUntil((async () => {
        // لو الشات مفتوح قدامه، مش محتاج إشعار
        const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
        if (wins.some(c => c.visibilityState === 'visible' && c.focused && new URL(c.url).pathname.startsWith('/chat'))) return;
        await self.registration.showNotification(String(d.title || 'CCRAFT SPACE').slice(0, 100), {
            body: String(d.body || '').slice(0, 200),
            icon: '/favicon-192.png',
            badge: '/favicon-48.png',
            tag: typeof d.tag === 'string' ? d.tag.slice(0, 80) : 'chat',
            renotify: true,
            dir: 'rtl',
            lang: 'ar',
            data: { url },
        });
    })());
});

self.addEventListener('notificationclick', e => {
    e.notification.close();
    const url = (e.notification.data && e.notification.data.url) || '/chat.html';
    e.waitUntil((async () => {
        const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
        const open = wins.find(c => new URL(c.url).pathname.startsWith('/chat'));
        if (open) { await open.focus(); return; }
        await self.clients.openWindow(url);
    })());
});
