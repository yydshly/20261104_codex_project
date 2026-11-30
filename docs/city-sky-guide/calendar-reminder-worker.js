const guideCache = "xingye-device-reminder-guides-v1";

self.addEventListener("install", (event) => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

function fieldGuide(hash) {
  return typeof hash === "string" && /^#calendar\/geminids-\d{4}\/field\?/.test(hash) &&
    !/[\s<>"'\\]/.test(hash);
}

self.addEventListener("push", (event) => {
  event.waitUntil((async () => {
    const data = event.data?.json();
    if (!fieldGuide(data?.guide)) return;
    let guide = data.guide;
    let cache, key, cachedGuide;
    if (/^geminids\.\d{4}\.device\.\d{4}-\d\d-\d\d(?:\.[a-f0-9]{32})?$/.test(data.slot)) {
      key = new URL(".reminder-guides/" + data.slot, self.registration.scope);
      cache = await caches.open(guideCache);
      const stored = await cache.match(key);
      cachedGuide = stored ? await stored.text() : null;
      if (fieldGuide(cachedGuide)) {
        const [route, localQuery] = cachedGuide.split("?");
        const local = new URLSearchParams(localQuery);
        const remote = new URLSearchParams(guide.split("?")[1]);
        local.set("at", remote.get("at"));
        guide = route + "?" + local;
      }
    }
    await self.registration.showNotification(data.title, { body: data.body, tag: data.tag, lang: "zh-CN",
      icon: new URL("assets/xingye-icon-192.png", self.registration.scope).href, data: { guide } });
    if (cache && cachedGuide === guide && await (await cache.match(key))?.text() === cachedGuide) {
      await cache.delete(key);
    }
  })());
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const hash = event.notification.data?.guide;
  if (!fieldGuide(hash)) return;
  const destination = new URL(hash, self.registration.scope).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const current = windows.find((client) => client.url === destination);
    if (current) return current.focus();
    return self.clients.openWindow(destination);
  })());
});
