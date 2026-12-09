import { api } from "./api";

export type PushState =
  | "unsupported" // 브라우저 미지원
  | "ios-install" // 아이폰: 홈 화면에 추가해야 사용 가능
  | "server-off" // 서버에 알림 키가 없음
  | "denied" // 사용자가 차단
  | "off"
  | "on";

const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;

const b64ToBytes = (b64: string) => {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

/**
 * 서비스 워커 준비. 등록이 안 돼 있으면 직접 등록하고,
 * 아이폰에서 준비가 늦어져 화면이 멈추지 않도록 시간 제한을 둔다.
 */
async function swReady(timeoutMs = 8000): Promise<ServiceWorkerRegistration> {
  if (!(await navigator.serviceWorker.getRegistration())) await navigator.serviceWorker.register("/sw.js");
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error("알림 준비가 늦어지고 있어요. 앱을 완전히 닫았다가 다시 열어주세요")), timeoutMs)),
  ]);
}

/** 문제 확인용 정보 (알림 설정 화면 아래 작게 표시) */
export async function pushDiagnostics() {
  const ios = /OS (\d+)_(\d+)/.exec(navigator.userAgent);
  const reg = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration().catch(() => undefined) : undefined;
  return [
    ios ? `iOS ${ios[1]}.${ios[2]}` : isIos() ? "iOS" : "기타 기기",
    isStandalone() ? "홈 화면 앱" : "브라우저 탭",
    "Notification" in window ? `권한 ${Notification.permission}` : "알림 API 없음",
    "PushManager" in window ? "푸시 지원" : "푸시 미지원",
    reg ? `SW ${reg.active ? "활성" : reg.installing ? "설치 중" : reg.waiting ? "대기" : "등록"}` : "SW 없음",
  ].join(" · ");
}

export async function getPushState(): Promise<PushState> {
  if (isIos() && !isStandalone()) return "ios-install";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "unsupported";
  const { enabled } = await api.get<{ enabled: boolean }>("/push/key");
  if (!enabled) return "server-off";
  if (Notification.permission === "denied") return "denied";
  const reg = await swReady();
  const sub = await reg.pushManager.getSubscription();
  return sub ? "on" : "off";
}

export async function enablePush(): Promise<PushState> {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return permission === "denied" ? "denied" : "off";
  const { publicKey } = await api.get<{ publicKey: string }>("/push/key");
  const reg = await swReady();
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(publicKey) }));
  await api.post("/push/subscribe", sub.toJSON());
  return "on";
}

export async function disablePush(): Promise<PushState> {
  const reg = await swReady();
  const sub = await reg.pushManager.getSubscription();
  if (sub) {
    await api.post("/push/unsubscribe", { endpoint: sub.endpoint }).catch(() => {});
    await sub.unsubscribe();
  }
  return "off";
}
