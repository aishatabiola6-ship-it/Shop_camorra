// Bloom service worker: keeps the app shell available so it opens fast and works offline.
// Pages and code use network-first, so updates show up straight away when online.
// Calls to the Supabase server are never cached.
const CACHE = "bloom-v2";
const SHELL = ["/", "/app.js", "/styles.css", "/config.js", "/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png",
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.allSettled(SHELL.map(u => c.add(u)))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET") return;
  if (url.hostname.endsWith("supabase.co")) return;               // live data: always the network
  const isFont = url.hostname.includes("fonts.g");
  const isLib = url.hostname === "cdn.jsdelivr.net";
  if (url.origin !== location.origin && !isFont && !isLib) return;
  if (isFont || isLib || url.pathname.startsWith("/icons/")) {   // rarely change: cache first
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); return res; })));
    return;
  }
  // app pages and code: network first, cached copy when offline
  e.respondWith(fetch(req).then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req.mode === "navigate" ? "/" : req, copy)); return res; })
    .catch(() => caches.match(req.mode === "navigate" ? "/" : req).then(hit => hit || caches.match("/"))));
});
