/* Chess Academy – service worker.
   Goals: make the site installable, keep it usable offline, never get in the way of live data or updates.
   - Only same-origin GET requests are handled. Everything else (Firebase Auth, Firestore, Google Fonts, analytics …) goes straight to the network, untouched.
   - Pages (navigations): NETWORK FIRST → a new index.html on GitHub/Netlify shows up on the next visit; the cache is only the offline fallback.
   - Static files (icons, manifest): cache first, refreshed in the background.
   - Bump VERSION only if you change the list below; old caches are deleted automatically. */
const VERSION = "v1";
const CACHE = "chess-academy-" + VERSION;
const SHELL = ["./", "./index.html", "./manifest.json", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/maskable-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.allSettled(SHELL.map(u => c.add(new Request(u, { cache: "reload" }))))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("chess-academy-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;       // Firebase / Firestore / fonts: not our business
  if (req.mode === "navigate") {                                                   // the page itself
    e.respondWith(fetch(req).then(res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put("./index.html", copy)); } return res; })
      .catch(() => caches.match("./index.html").then(r => r || caches.match("./"))));
    return;
  }
  if (url.pathname.indexOf("/puzzles/") !== -1) {                                  // tactic puzzle files: network first (new puzzles show up at once), cache only when offline
    e.respondWith(fetch(req).then(res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return res; }).catch(() => caches.match(req)));
    return;
  }
  e.respondWith(caches.match(req).then(hit => {                                    // icons, manifest …
    const net = fetch(req).then(res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return res; }).catch(() => hit);
    return hit || net;
  }));
});
