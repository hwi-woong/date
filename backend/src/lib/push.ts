import * as webpush from "web-push";
import { prisma } from "./prisma.js";
import { isOnline } from "./realtime.js";

const publicKey = process.env.VAPID_PUBLIC_KEY ?? "";
const privateKey = process.env.VAPID_PRIVATE_KEY ?? "";
export const pushEnabled = Boolean(publicKey && privateKey);
export const vapidPublicKey = publicKey;

if (pushEnabled) {
  // 푸시 서비스가 문제 시 연락할 주소: 앱(프론트) 주소를 사용
  const subject = (process.env.CLIENT_ORIGIN ?? "http://localhost:5173").split(",")[0].trim();
  webpush.setVapidDetails(subject.startsWith("https://") ? subject : "https://hilog.app", publicKey, privateKey);
}

export type PushPayload = { title: string; body: string; url: string; tag?: string };

/**
 * 연인에게 휴대폰 알림 보내기.
 * 연인이 지금 앱을 보고 있으면(실시간 연결 중) 화면에 바로 뜨므로 보내지 않는다.
 */
export async function notifyPartner(coupleId: string, actorId: string, build: (actorName: string) => PushPayload) {
  if (!pushEnabled) return;
  const users = await prisma.user.findMany({ where: { coupleId }, include: { pushSubscriptions: true } });
  const actor = users.find((u) => u.id === actorId);
  const payload = JSON.stringify(build(actor?.nickname ?? "연인"));

  await Promise.all(
    users
      .filter((u) => u.id !== actorId && !isOnline(coupleId, u.id))
      .flatMap((u) => u.pushSubscriptions)
      .map(async (s) => {
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, {
            TTL: 60 * 60 * 24,
          });
        } catch (e) {
          const code = (e as { statusCode?: number }).statusCode;
          // 만료·해지된 구독은 정리
          if (code === 404 || code === 410) await prisma.pushSubscription.delete({ where: { id: s.id } }).catch(() => {});
          else console.warn("push failed", code ?? (e as Error).message);
        }
      }),
  );
}

/** 응답을 늦추지 않도록 백그라운드로 */
export const notifyLater = (...args: Parameters<typeof notifyPartner>) => void notifyPartner(...args).catch(() => {});
