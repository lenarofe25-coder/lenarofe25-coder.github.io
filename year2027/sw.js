/* Service worker MY YEAR 2027 : l'application fonctionne entièrement hors ligne.
   La liste PRECACHE et VERSION sont remplies par scripts/deploy.mjs après le build. */
const VERSION = "mxched6z";
const PRECACHE = ["","404/","404.html","__next.__PAGE__.txt","__next._tree.txt","_next/static/chunks/04ern4fi84kkm.js","_next/static/chunks/09g-ge3wmcw6z.js","_next/static/chunks/0cz1d0mv5g_q7.js","_next/static/chunks/0e4kcnndc9bk6.js","_next/static/chunks/0ekc3crk4h2yg.js","_next/static/chunks/0hy6e8p6p71ud.js","_next/static/chunks/0jo95877qqfgs.js","_next/static/chunks/0nke369ssf32q.js","_next/static/chunks/0xr5amrc41vwq.js","_next/static/chunks/0zqqbise29pig.js","_next/static/chunks/123nn_v7hqore.js","_next/static/chunks/155hojqm1au3l.js","_next/static/chunks/1f0f_wwjgx58_.js","_next/static/chunks/1kpdr1wm98nl3.js","_next/static/chunks/1v-2wv9g0jfhc.js","_next/static/chunks/20o2ax5fthztu.js","_next/static/chunks/22scllbl9uvc1.js","_next/static/chunks/2i5u2s0pf2vfg.js","_next/static/chunks/2jt_b9dib_gkd.js","_next/static/chunks/2pywjoxnjkecz.css","_next/static/chunks/2qusni-xlj18y.js","_next/static/chunks/2zwwcx67vgdyn.js","_next/static/chunks/306601jta8sqv.js","_next/static/chunks/33zc-mpzolt6z.js","_next/static/chunks/37_qg-zcpmryk.js","_next/static/chunks/38s2x_ie9uy_a.js","_next/static/chunks/3b9c40yfxg8nm.js","_next/static/chunks/3f59deov-4q1z.js","_next/static/chunks/3h7ho13m_tp21.js","_next/static/chunks/3kd0gwfm-w7nu.js","_next/static/chunks/3trv-6mkg28rc.js","_next/static/chunks/3u4dyat7y38br.js","_next/static/chunks/3uqnd_3b7quv_.js","_next/static/chunks/3uyxwya4r-_3u.js","_next/static/chunks/3x112u2-_54-e.js","_next/static/chunks/41p7w2xknht-4.js","_next/static/chunks/43xfs10gam47m.js","_next/static/chunks/458f0yd7jj1zr.js","_next/static/chunks/turbopack-22le-94jythjo.js","_next/static/media/cormorant-garamond-cyrillic-400-italic.0px4qoz9egig_.woff2","_next/static/media/cormorant-garamond-cyrillic-400-italic.44q2zfn8guwbv.woff","_next/static/media/cormorant-garamond-cyrillic-400-normal.1j66mrznmjy8v.woff2","_next/static/media/cormorant-garamond-cyrillic-400-normal.3inys_a6icas8.woff","_next/static/media/cormorant-garamond-cyrillic-500-italic.2cjss573vw1hq.woff","_next/static/media/cormorant-garamond-cyrillic-500-italic.3dnlhm7atb4y6.woff2","_next/static/media/cormorant-garamond-cyrillic-500-normal.06sz2tlpbr_n2.woff","_next/static/media/cormorant-garamond-cyrillic-500-normal.3rq5umpzqu1va.woff2","_next/static/media/cormorant-garamond-cyrillic-600-normal.1zkzb5qdusjzm.woff","_next/static/media/cormorant-garamond-cyrillic-600-normal.2fmgmbkm8z7r7.woff2","_next/static/media/cormorant-garamond-cyrillic-ext-400-italic.2hvvmmxcbibnt.woff2","_next/static/media/cormorant-garamond-cyrillic-ext-400-italic.37_stmxg-hbfa.woff","_next/static/media/cormorant-garamond-cyrillic-ext-400-normal.13-qxyt2ndsce.woff","_next/static/media/cormorant-garamond-cyrillic-ext-400-normal.2cm1lmmxgyuzi.woff2","_next/static/media/cormorant-garamond-cyrillic-ext-500-italic.10oib196_9jry.woff2","_next/static/media/cormorant-garamond-cyrillic-ext-500-italic.2h4j6lvqp9-72.woff","_next/static/media/cormorant-garamond-cyrillic-ext-500-normal.03fknytd5rmfr.woff2","_next/static/media/cormorant-garamond-cyrillic-ext-500-normal.3ewkjvxc-jwwe.woff","_next/static/media/cormorant-garamond-cyrillic-ext-600-normal.17rt44mbdjop9.woff2","_next/static/media/cormorant-garamond-cyrillic-ext-600-normal.2s_8-y3ia5w_g.woff","_next/static/media/cormorant-garamond-latin-400-italic.1zhb_kb4w2oq1.woff2","_next/static/media/cormorant-garamond-latin-400-italic.3qhckdzyyfe93.woff","_next/static/media/cormorant-garamond-latin-400-normal.1fm7t8dmldrtt.woff2","_next/static/media/cormorant-garamond-latin-400-normal.38f0-_0_stt74.woff","_next/static/media/cormorant-garamond-latin-500-italic.02zy1irvpwwx9.woff","_next/static/media/cormorant-garamond-latin-500-italic.0p-d800d619j9.woff2","_next/static/media/cormorant-garamond-latin-500-normal.1ua6lqq3rsqyo.woff2","_next/static/media/cormorant-garamond-latin-500-normal.410p0bora3wvy.woff","_next/static/media/cormorant-garamond-latin-600-normal.0ya_yl54k7n41.woff","_next/static/media/cormorant-garamond-latin-600-normal.2k7r9iymu8ux8.woff2","_next/static/media/cormorant-garamond-latin-ext-400-italic.179asuki6ytsv.woff","_next/static/media/cormorant-garamond-latin-ext-400-italic.1cpj25_nc9h0x.woff2","_next/static/media/cormorant-garamond-latin-ext-400-normal.3e1hzg9uz-984.woff","_next/static/media/cormorant-garamond-latin-ext-400-normal.3l9zym-e3q4nf.woff2","_next/static/media/cormorant-garamond-latin-ext-500-italic.2ezsvhb8iy_b_.woff2","_next/static/media/cormorant-garamond-latin-ext-500-italic.34botu4vp2bv7.woff","_next/static/media/cormorant-garamond-latin-ext-500-normal.2hnzb7c8ecx8y.woff2","_next/static/media/cormorant-garamond-latin-ext-500-normal.2ygaswqemalq8.woff","_next/static/media/cormorant-garamond-latin-ext-600-normal.17ydyk694bdhw.woff2","_next/static/media/cormorant-garamond-latin-ext-600-normal.3xa3r62iod_40.woff","_next/static/media/cormorant-garamond-vietnamese-400-italic.0p0t1-ufjc6gk.woff","_next/static/media/cormorant-garamond-vietnamese-400-italic.31b_eihkav8qt.woff2","_next/static/media/cormorant-garamond-vietnamese-400-normal.2nfyw9kszoq2g.woff","_next/static/media/cormorant-garamond-vietnamese-400-normal.3jk2oynaxz96y.woff2","_next/static/media/cormorant-garamond-vietnamese-500-italic.0xcaeqznsyvit.woff","_next/static/media/cormorant-garamond-vietnamese-500-italic.24nssqggppi6e.woff2","_next/static/media/cormorant-garamond-vietnamese-500-normal.1i0m26ht5i4lh.woff2","_next/static/media/cormorant-garamond-vietnamese-500-normal.3ksi3r8s137fv.woff","_next/static/media/cormorant-garamond-vietnamese-600-normal.0zks6pg0392kd.woff","_next/static/media/cormorant-garamond-vietnamese-600-normal.2qj53-v7i4ih5.woff2","_next/static/media/plus-jakarta-sans-cyrillic-ext-wght-normal.1p5eg27ho_atv.woff2","_next/static/media/plus-jakarta-sans-latin-ext-wght-normal.362mv560wxbnh.woff2","_next/static/media/plus-jakarta-sans-latin-wght-normal.1nsast9qgxif8.woff2","_next/static/media/plus-jakarta-sans-vietnamese-wght-normal.2gl4mcd5dm2h_.woff2","_next/static/pkdyQfVtPWH9depgzIN1n/_buildManifest.js","_next/static/pkdyQfVtPWH9depgzIN1n/_clientMiddlewareManifest.js","_next/static/pkdyQfVtPWH9depgzIN1n/_ssgManifest.js","_not-found/__next._not-found.__PAGE__.txt","_not-found/__next._tree.txt","_not-found/","_not-found/index.txt","activities/__next._tree.txt","activities/__next.activities.__PAGE__.txt","activities/english/__next._tree.txt","activities/english/__next.activities.english.__PAGE__.txt","activities/english/","activities/english/index.txt","activities/","activities/index.txt","activities/knitting/__next._tree.txt","activities/knitting/__next.activities.knitting.__PAGE__.txt","activities/knitting/","activities/knitting/index.txt","activities/knitting/project/__next._tree.txt","activities/knitting/project/__next.activities.knitting.project.__PAGE__.txt","activities/knitting/project/","activities/knitting/project/index.txt","activities/reading/__next._tree.txt","activities/reading/__next.activities.reading.__PAGE__.txt","activities/reading/book/__next._tree.txt","activities/reading/book/__next.activities.reading.book.__PAGE__.txt","activities/reading/book/","activities/reading/book/index.txt","activities/reading/","activities/reading/index.txt","activities/study/__next._tree.txt","activities/study/__next.activities.study.__PAGE__.txt","activities/study/","activities/study/index.txt","activities/study/subject/__next._tree.txt","activities/study/subject/__next.activities.study.subject.__PAGE__.txt","activities/study/subject/","activities/study/subject/index.txt","calendar/__next._tree.txt","calendar/__next.calendar.__PAGE__.txt","calendar/","calendar/index.txt","habits/__next._tree.txt","habits/__next.habits.__PAGE__.txt","habits/","habits/index.txt","icons/apple-touch-icon.png","icons/favicon-64.png","icons/icon-192.png","icons/icon-512.png","icons/icon-maskable-192.png","icons/icon-maskable-512.png","icons/icon.svg","index.txt","journal/__next._tree.txt","journal/__next.journal.__PAGE__.txt","journal/","journal/index.txt","manifest.webmanifest","profile/__next._tree.txt","profile/__next.profile.__PAGE__.txt","profile/","profile/index.txt","profile/schedule/__next._tree.txt","profile/schedule/__next.profile.schedule.__PAGE__.txt","profile/schedule/","profile/schedule/index.txt","reviews/__next._tree.txt","reviews/__next.reviews.__PAGE__.txt","reviews/","reviews/index.txt","stats/__next._tree.txt","stats/__next.stats.__PAGE__.txt","stats/","stats/index.txt","time/__next._tree.txt","time/__next.time.__PAGE__.txt","time/","time/index.txt"];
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
