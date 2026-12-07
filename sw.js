// Bloom service worker: keeps the app shell available so it opens fast and works offline.
// Pages and code use network-first, so updates show up straight away when online.
// Calls to the Supabase server are never cached.
const CACHE = "bloom-v4";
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
  // app pages and code: network first, cached copy when offline.
  // Opening the app (any address without a file name) is stored as "/"; other pages, like privacy.html, under their own name.
  const isApp = req.mode === "navigate" && !/\.[a-z0-9]+$/i.test(url.pathname);
  const key = isApp ? "/" : url.origin + url.pathname;
  e.respondWith(fetch(req).then(res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(key, copy)); } return res; })
    .catch(() => caches.match(key).then(hit => hit || caches.match("/"))));
});

// Push notifications from the bloom-reminders function
self.addEventListener("push", e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || "Bloom", {
    body: d.body || "You have a new reminder 🌸", icon: "/icons/icon-192.png", badge: "/icons/icon-192.png", tag: d.tag || "bloom", data: { url: d.url || "/" },
  }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || "/";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(list => {
    for (const c of list) if ("focus" in c) { c.navigate && c.navigate(url); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
