/* Service worker MY YEAR 2027 : l'application fonctionne entièrement hors ligne.
   La liste PRECACHE et VERSION sont remplies par scripts/deploy.mjs après le build. */
const VERSION = "dev";
const PRECACHE = [];
const CACHE = `my-year-${VERSION}`;
const scope = self.registration.scope;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => Promise.all(PRECACHE.map((u) => c.add(new Request(scope + u, { cache: "reload" })).catch(() => null))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith("my-year-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || !req.url.startsWith(scope)) return;
  const url = new URL(req.url);
  const isPage = req.mode === "navigate" || url.searchParams.has("_rsc") || url.pathname.endsWith(".txt");
  if (isPage) {
    // réseau d'abord (pour les mises à jour), cache sinon
    event.respondWith(
      fetch(req).then((res) => {
        if (res.ok) caches.open(CACHE).then((c) => c.put(stripSearch(req), res.clone()));
        return res;
      }).catch(async () => (await caches.match(stripSearch(req), { ignoreSearch: true })) || (await caches.match(scope, { ignoreSearch: true })) || Response.error()),
    );
    return;
  }
  // fichiers statiques : cache d'abord
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok && url.pathname.includes("/_next/static/")) caches.open(CACHE).then((c) => c.put(req, res.clone()));
      return res;
    })),
  );
});

function stripSearch(req) {
  const u = new URL(req.url);
  if (req.mode === "navigate") u.search = "";
  return u.href;
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(self.clients.matchAll({ type: "window" }).then((list) => (list[0] ? list[0].focus() : self.clients.openWindow(scope))));
});
