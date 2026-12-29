const cacheName = "medi-shell-v1";
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(cacheName)
      .then((c) => c.addAll(["/", "/family.png", "/manifest.webmanifest"])),
  ),
);
self.addEventListener("fetch", (e) => {
  let u = new URL(e.request.url);
  if (
    u.origin !== location.origin ||
    e.request.method !== "GET" ||
    u.pathname.startsWith("/api")
  )
    return;
  if (e.request.mode === "navigate") {
    e.respondWith(fetch(e.request).catch(() => caches.match("/")));
    return;
  }
  if (u.pathname.startsWith("/assets/") || u.pathname === "/family.png")
    e.respondWith(
      caches.open(cacheName).then(async (c) => {
        let hit = await c.match(e.request);
        if (hit) return hit;
        let r = await fetch(e.request);
        if (r.ok) await c.put(e.request, r.clone());
        return r;
      }),
    );
});
self.addEventListener("push", (e) =>
  e.waitUntil(
    self.registration.showNotification("MediRemind", {
      body: "Open the app to review your updates.",
      icon: "/icon192.png",
    }),
  ),
);
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(clients.openWindow("/login"));
});
