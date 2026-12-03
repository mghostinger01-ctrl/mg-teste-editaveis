const CACHE_NAME = 'qr-scanner-v1';
const ASSETS_TO_CACHE = [
    './',
    './index.html',
    './manifest.json',
    './jsqr.min.js',
    './icon-192.png?v=1',
    './icon-512.png?v=1',
    './apple-touch-icon.png?v=1',
    './favicon.png?v=1'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS_TO_CACHE).catch(() => {})).then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((keys) => Promise.all(
            keys.map((key) => (key !== CACHE_NAME ? caches.delete(key) : Promise.resolve()))
        )).then(() => clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    if (event.request.method !== 'GET') return;
    event.respondWith(
        fetch(event.request).catch(() => caches.match(event.request).then((cached) => {
            if (cached) return cached;
            if (event.request.headers.get('accept')?.includes('text/html')) {
                return caches.match('./index.html');
            }
        }))
    );
});
