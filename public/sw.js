// Service Worker nur für Push-Benachrichtigungen aus dem Chat. Keine Offline-Kopie, kein Cache.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { text: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.titel || "Exclusive. e.V.", {
    body: d.text || "Neue Nachricht im Chat",
    icon: "icon-192.png",
    tag: d.tag || "chat",
    renotify: true,
    data: { url: d.url || "./?chat=1" },
  }));
});

// Antippen: offenes Fenster nach vorne holen und den Chat öffnen, sonst die Seite neu öffnen
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || "./?chat=1", self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((fenster) => {
    const f = fenster.find((c) => c.url.startsWith(self.registration.scope));
    if (f) { f.postMessage({ chat: true }); return f.focus(); }
    return self.clients.openWindow(url);
  }));
});
