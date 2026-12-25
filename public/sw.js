const version = "krik-1";
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(version)
      .then((c) =>
        c.addAll([
          "/",
          "/app.js",
          "/style.css",
          "/ground.svg",
          "/manifest.json",
          "/icon.svg",
        ]),
      ),
  ),
);
self.addEventListener("fetch", (e) => {
  if (
    e.request.method === "GET" &&
    !new URL(e.request.url).pathname.startsWith("/api")
  )
    e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
});
