// Service Worker لمتجر ماركت أبو جبس
// الشبكة أولاً دائماً لصفحات HTML (مع كسر كاش CDN)، ونسخة احتياطية واحدة لكل صفحة
// للعمل دون إنترنت — بدون تراكم نسخ قديمة. (يحل مشكلة ظهور نسخة قديمة.)
const CACHE = "aj-store-shell-v3";

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    (async () => {
      // امسح كل الكاشات القديمة (بما فيها v2 اللي كانت تخزّن نسخ قديمة)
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

  // صفحات HTML: اجلب نسخة طازجة دائماً، وخزّن نسخة واحدة فقط لكل مسار (بدون باراميترات)
  const isDoc =
    req.mode === "navigate" ||
    url.pathname === "/" ||
    url.pathname.endsWith("/") ||
    url.pathname.endsWith(".html");

  if (sameOrigin && isDoc) {
    const cacheKey = url.origin + url.pathname; // بدون query → إدخال واحد فقط لكل صفحة
    e.respondWith(
      (async () => {
        try {
          const bust = new URL(req.url);
          bust.searchParams.set("__cb", Date.now());
          const res = await fetch(bust.toString(), { cache: "no-store" });
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(cacheKey, copy)).catch(() => {});
          }
          return res;
        } catch (e2) {
          const cached = await caches.match(cacheKey);
          return cached || Response.error();
        }
      })()
    );
    return;
  }

  // باقي الملفات من نفس الموقع: الشبكة أولاً مع خزن احتياطي للعمل دون إنترنت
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
