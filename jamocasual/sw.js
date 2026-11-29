// Offline support: the lookbook opens even with a weak connection.
// Page and content load fresh when online (falling back to the saved copy offline);
// photos and fonts are kept after the first view so they load instantly.
const VERSION = "jamo-v1";
const CORE = ["./", "./index.html", "./lookbook.json"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith("jamo-") && k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const fonts = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (url.origin !== location.origin && !fonts) return;
  if (url.pathname.endsWith("admin.html") || url.pathname.endsWith("/admin")) return;   // the editor always talks to the server

  const isPhoto = url.pathname.startsWith("/api/photo/") || req.destination === "image" || fonts;
  if (isPhoto) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok || res.type === "opaque") { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
      return res;
    })));
    return;
  }
  e.respondWith(fetch(req)
    .then((res) => { if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); } return res; })
    .catch(() => caches.match(req, {ignoreSearch: true}).then((hit) => hit || (req.mode === "navigate" ? caches.match("./index.html") : Response.error()))));
});
