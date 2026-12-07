/* CSAPSUITE service worker.
 *
 * - App shell (pages, Next.js chunks, icons, fonts) is cached so the app opens instantly and offline.
 * - /backend/* (the Django API: salary, attendance, personal data) is NEVER cached or touched.
 * - Pages: network first, fall back to the last copy, then to /offline.html.
 * - Hashed /_next/static files: cache first (they never change).
 * Bump VERSION to drop old caches; the page shows "Update available" when a new worker is waiting.
 */
const VERSION = "v1";
const SHELL = `csap-shell-${VERSION}`;
const PAGES = `csap-pages-${VERSION}`;
const ASSETS = `csap-assets-${VERSION}`;
const PRECACHE = ["/offline.html", "/icons/icon-192.png", "/icons/icon-512.png", "/icons/badge-96.png", "/manifest.webmanifest"];
const MAX_PAGES = 30;
const MAX_ASSETS = 150;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(SHELL).then((c) => c.addAll(PRECACHE)));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([SHELL, PAGES, ASSETS]);
      for (const key of await caches.keys()) if (!keep.has(key)) await caches.delete(key);
      if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
      await self.clients.claim();
    })(),
  );
});

// The page asks the waiting worker to take over after the user accepts the update.
self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
  if (event.data === "CLEAR_PAGES") caches.delete(PAGES);
});

async function trim(cacheName, max) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
}

const cacheable = (res) => res && res.ok && res.type === "basic" && !res.redirected;

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // Private API data and Next.js internals stay network-only.
  if (url.pathname.startsWith("/backend/") || url.pathname.startsWith("/_next/webpack-hmr") || url.pathname.startsWith("/__nextjs")) return;

  // Page navigations: fresh when online, last copy or offline page when not.
  if (req.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const preload = await event.preloadResponse;
          const res = preload || (await fetch(req));
          if (cacheable(res)) {
            const copy = res.clone();
            event.waitUntil(caches.open(PAGES).then((c) => c.put(url.pathname, copy)).then(() => trim(PAGES, MAX_PAGES)));
          }
          return res;
        } catch {
          return (await caches.match(url.pathname, { cacheName: PAGES })) || (await caches.match("/offline.html")) || Response.error();
        }
      })(),
    );
    return;
  }

  // Content-hashed build output: cache first.
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (cacheable(res)) {
              const copy = res.clone();
              event.waitUntil(caches.open(ASSETS).then((c) => c.put(req, copy)).then(() => trim(ASSETS, MAX_ASSETS)));
            }
            return res;
          }),
      ),
    );
    return;
  }

  // Icons, brand images, optimised images, fonts, manifest: stale-while-revalidate.
  if (/^\/(icons|brand|screenshots)\//.test(url.pathname) || url.pathname.startsWith("/_next/image") || /\.(png|webp|jpg|jpeg|svg|ico|woff2?)$/.test(url.pathname) || url.pathname === "/manifest.webmanifest") {
    event.respondWith(
      caches.open(ASSETS).then(async (cache) => {
        const hit = await cache.match(req);
        const refresh = fetch(req)
          .then((res) => {
            if (cacheable(res)) cache.put(req, res.clone());
            return res;
          })
          .catch(() => hit);
        if (hit) {
          event.waitUntil(refresh);
          return hit;
        }
        return refresh;
      }),
    );
  }
});

/* Web push (ready for when the backend sends push messages). */
self.addEventListener("push", (event) => {
  if (!event.data) return;
  let data = {};
  try { data = event.data.json(); } catch { data = { title: "CSAPSUITE", body: event.data.text() }; }
  event.waitUntil(
    self.registration.showNotification(data.title || "CSAPSUITE", {
      body: data.body || "",
      icon: "/icons/icon-192.png",
      badge: "/icons/badge-96.png",
      tag: data.tag,
      data: { url: data.url || "/notifications" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/notifications", self.location.origin).href;
  event.waitUntil(
    (async () => {
      const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const open = all.find((c) => c.url.startsWith(self.location.origin));
      if (open) {
        await open.focus();
        return open.navigate(target);
      }
      return self.clients.openWindow(target);
    })(),
  );
});
