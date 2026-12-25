const version = "krik-2";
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
          "/welcome.html",
          "/icon192.png",
          "/icon512.png",
        ]),
      ),
  ),
);
self.addEventListener("fetch", (e) => {
  if (
    e.request.method === "GET" &&
    !new URL(e.request.url).pathname.startsWith("/api")
  )
    e.respondWith(
      fetch(e.request).catch(() =>
        caches.open(version).then((c) => c.match(e.request)),
      ),
    );
});
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("push", (e) => {
  const d = e.data.json();
  e.waitUntil(
    self.registration.showNotification("Wicket • Krikbuzz Live", {
      body: d.body,
      tag: "wicket-" + d.seq,
      icon: "/icon192.png",
    }),
  );
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.openWindow("/"));
});
