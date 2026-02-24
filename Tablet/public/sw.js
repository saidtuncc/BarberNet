// Service Worker — minimal cache-first for offline PWA shell
const CACHE_NAME = 'kiosk-v1';
const SHELL_URLS = ['/', '/setup/'];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_URLS))
    );
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((keys) =>
            Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
        )
    );
    self.clients.claim();
});

self.addEventListener('fetch', (event) => {
    const { request } = event;

    // Only cache GET requests for app shell
    if (request.method !== 'GET') return;

    // Don't cache Supabase API or Edge Function calls
    if (request.url.includes('supabase.co') || request.url.includes('/functions/')) return;

    event.respondWith(
        caches.match(request).then((cached) => {
            const fetchPromise = fetch(request)
                .then((response) => {
                    // Update cache with fresh version
                    if (response.ok && request.url.startsWith(self.location.origin)) {
                        const clone = response.clone();
                        caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
                    }
                    return response;
                })
                .catch(() => cached); // Offline fallback

            return cached || fetchPromise;
        })
    );
});
