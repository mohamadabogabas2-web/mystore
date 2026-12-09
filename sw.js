// Service Worker لمتجر ماركت أبو جبس
// "الشبكة أولاً" مع تجاوز كاش GitHub لطلبات الصفحة عبر رابط فريد،
// حتى يحصل التطبيق دائماً على أحدث نسخة فوراً (يحل مشكلة ظهور نسخة قديمة).
const CACHE = "aj-store-shell-v2";

self.addEventListener("install", (e) => {
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })()
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;

  let url;
  try { url = new URL(req.url); } catch (err) { return; }
  const sameOrigin = url.origin === self.location.origin;

  // طلبات الصفحة (HTML): اجلب نسخة طازجة دائماً متجاوزاً كاش CDN عبر رابط فريد
  const isDoc =
    req.mode === "navigate" ||
    url.pathname === "/" ||
    url.pathname.endsWith("/") ||
    url.pathname.endsWith("index.html");

  if (sameOrigin && isDoc) {
    e.respondWith(
      (async () => {
        try {
          const bust = new URL(req.url);
          bust.searchParams.set("__cb", Date.now());
          const res = await fetch(bust.toString(), { cache: "no-store" });
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        } catch (e2) {
          const cached = await caches.match(req);
          return cached || caches.match("./");
        }
      })()
    );
    return;
  }

  // باقي الطلبات من نفس الموقع: الشبكة أولاً مع خزن احتياطي للعمل دون إنترنت
  if (sameOrigin) {
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req))
    );
  }
});
