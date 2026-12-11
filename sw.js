// MMD Ground Viewer - Service Worker
// Caches the app shell and bundled assets so the viewer starts offline.
// Model/motion data itself lives in IndexedDB, not here.
const CACHE_NAME = "mmd-ground-viewer-v6.7-pwa1";
const APP_SHELL = [
    "./",
    "./index.html",
    "./manifest.webmanifest",
    "./icons/icon.svg",
];

self.addEventListener("install", (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => cache.addAll(APP_SHELL))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener("activate", (event) => {
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
            .then(() => self.clients.claim())
    );
});

self.addEventListener("fetch", (event) => {
    const request = event.request;
    if (request.method !== "GET") return;
    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;
    // Navigations (and the HTML shell) are network-first so a newly
    // published version shows on the next open instead of the cached
    // previous one; the cache is only the offline fallback. Hashed
    // assets stay cache-first since their names change every build.
    const isShell = request.mode === "navigate"
        || url.pathname.endsWith("/")
        || url.pathname.endsWith("/index.html");
    if (isShell) {
        event.respondWith(
            fetch(request.url, { cache: "no-cache" }).then((response) => {
                if (response.ok) {
                    const copy = response.clone();
                    caches.open(CACHE_NAME).then((cache) => cache.put("./index.html", copy));
                }
                return response;
            }).catch(() => caches.match("./index.html"))
        );
        return;
    }
    event.respondWith(
        caches.match(request).then((cached) => {
            if (cached) return cached;
            return fetch(request).then((response) => {
                if (response.ok) {
                    const copy = response.clone();
                    caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
                }
                return response;
            });
        })
    );
});
