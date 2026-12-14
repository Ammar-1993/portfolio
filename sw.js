/* /portfolio/sw.js */
const BASE = "./";
const VERSION = "v1.6.62"; // bump version for cache updates
const STATIC_CACHE = `static-${VERSION}`;
const RUNTIME_CACHE = `runtime-${VERSION}`;
const PRECACHE_URLS = [
  `${BASE}`,
  `${BASE}index.html`,
  `${BASE}index-en.html`,
  `${BASE}css/style.min.css`,
  `${BASE}js/main.js`,
  `${BASE}js/portfolio-render.js`,
  `${BASE}favicon.ico`,
  `${BASE}assets/icons/favicon-32x32.png`,
  `${BASE}assets/icons/icon-192.png`,
  `${BASE}assets/icons/icon-512.png`,
  `${BASE}assets/icons/apple-touch-icon-180.png`,
  `${BASE}assets/fonts/cairo/Cairo-Regular.woff2`,
  `${BASE}assets/fonts/cairo/Cairo-SemiBold.woff2`,
  `${BASE}assets/fonts/cairo/Cairo-Bold.woff2`,
  `${BASE}assets/fonts/cairo/Cairo-ExtraBold.woff2`,
  `${BASE}images/hero4.webp`,
  `${BASE}images/about_hero.webp`,
  `${BASE}offline.html`,
];

// 1. Install Phase: Pre-cache essential static assets
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting()),
  );
});

// 2. Activate Phase: Cache Management (Delete old/outdated caches)
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== STATIC_CACHE && key !== RUNTIME_CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

// 3. Fetch Phase: Network-First for HTML navigation, Stale-While-Revalidate for static assets
self.addEventListener("fetch", (event) => {
  const req = event.request;

  // Only handle HTTP/HTTPS GET requests
  if (req.method !== "GET" || !req.url.startsWith("http")) return;

  // Never intercept cross-origin requests (e.g. Google Fonts) or admin/API/Vercel Edge analytics routes
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/_vercel/") ||
    url.pathname.includes("/js/admin/") ||
    url.pathname.endsWith("/admin.html") ||
    url.pathname.endsWith("/css/admin.css") ||
    url.pathname.endsWith("/js/admin.js") ||
    url.pathname.endsWith("/js/theme-init.js")
  ) {
    return;
  }

  // 3a. HTML Navigation Requests -> Network-First with Cache & offline.html Fallback
  if (req.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const networkResponse = await fetch(req);
          if (
            networkResponse &&
            networkResponse.status === 200 &&
            networkResponse.type === "basic"
          ) {
            const cache = await caches.open(RUNTIME_CACHE);
            cache.put(req, networkResponse.clone());
          }
          return networkResponse;
        } catch (_) {
          const cachedPage = await caches.match(req);
          if (cachedPage) return cachedPage;
          const staticCache = await caches.open(STATIC_CACHE);
          const offlinePage = await staticCache.match(`${BASE}offline.html`);
          return offlinePage || Response.error();
        }
      })(),
    );
    return;
  }

  // 3b. Static Assets (CSS, JS, Fonts, Images) -> Stale-While-Revalidate
  event.respondWith(
    (async () => {
      const cachedResponse = await caches.match(req);

      const networkPromise = fetch(req)
        .then(async (networkResponse) => {
          if (
            networkResponse &&
            networkResponse.status === 200 &&
            networkResponse.type === "basic"
          ) {
            const cache = await caches.open(RUNTIME_CACHE);
            cache.put(req, networkResponse.clone());
          }
          return networkResponse;
        })
        .catch(() => cachedResponse || Response.error());

      return cachedResponse || networkPromise;
    })(),
  );
});
