// hilog 서비스 워커: 휴대폰 푸시 알림 표시와 알림 탭 처리
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = { title: "hilog", body: "새 소식이 있어요", url: "/" };
  try {
    data = { ...data, ...event.data.json() };
  } catch {}
  event.waitUntil(
    (async () => {
      let shown = "ok";
      try {
        await self.registration.showNotification(data.title, {
          body: data.body,
          icon: "/icon-192.png",
          tag: data.tag,
          data: { url: data.url },
        });
      } catch (e) {
        shown = "error-" + String((e && e.name) || e).slice(0, 40);
        await self.registration.showNotification(data.title, { body: data.body });
      }
      // 서버에 도착 확인 (원인 분석용)
      if (data.ack) await fetch(data.ack + "&shown=" + encodeURIComponent(shown), { method: "POST", mode: "no-cors" }).catch(() => {});
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url ?? "/", self.location.origin).href;
  event.waitUntil(
    (async () => {
      const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const open = all.find((c) => c.url.startsWith(self.location.origin));
      if (open) {
        await open.focus();
        return open.navigate(url);
      }
      return self.clients.openWindow(url);
    })(),
  );
});
