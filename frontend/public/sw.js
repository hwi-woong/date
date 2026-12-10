// hilog 서비스 워커: 휴대폰 푸시 알림 표시와 알림 탭 처리
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate" || event.request.method !== "GET") return;
  event.respondWith(fetch(event.request).catch(() => new Response(`<!doctype html>
<html lang="ko">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>hilog</title>
<style>
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; font: 16px system-ui, sans-serif; color: #202020; }
  main { padding: 24px; text-align: center; }
  a { display: inline-block; padding: 12px 20px; border-radius: 10px; background: #fbe3ec; color: #8e1b45; font-weight: 600; }
</style>
<main>
  <h1>인터넷에 연결할 수 없어요</h1>
  <p>연결을 확인한 뒤 다시 시도해주세요.</p>
  <a href="">다시 시도</a>
</main>
</html>`, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } })));
});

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
          icon: "/icons/xmas2026/icon-192.png",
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
