const CACHE_NAME = 'leitor-qr-v5';
const ASSETS_TO_CACHE = [
    '/app-qrcode/',
    '/app-qrcode/index.html',
    '/app-qrcode/manifest.json?v=5',
    '/app-qrcode/jsqr.min.js',
    '/app-qrcode/icon-192.png?v=5',
    '/app-qrcode/icon-512.png?v=5',
    '/app-qrcode/apple-touch-icon.png?v=5',
    '/app-qrcode/favicon.png?v=5'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS_TO_CACHE).catch(() => {})).then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((keys) => Promise.all(
            keys.map((key) => ((key.startsWith('qr-scanner-') || key.startsWith('leitor-qr-')) && key !== CACHE_NAME) ? caches.delete(key) : Promise.resolve())
        )).then(() => clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    if (event.request.method !== 'GET') return;
    const reqUrl = new URL(event.request.url);
    if (!reqUrl.pathname.startsWith('/app-qrcode')) return;
    event.respondWith(
        fetch(event.request).catch(() => caches.match(event.request).then((cached) => {
            if (cached) return cached;
            if (event.request.headers.get('accept')?.includes('text/html')) {
                return caches.match('/app-qrcode/index.html');
            }
        }))
    );
});
