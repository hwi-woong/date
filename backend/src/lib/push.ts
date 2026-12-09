import crypto from "node:crypto";
import * as webpush from "web-push";
import { prisma } from "./prisma.js";
import { isOnline } from "./realtime.js";

/**
 * 알림 키: VAPID_* 환경변수가 없으면 JWT_SECRET에서 항상 같은 키를 만들어 쓴다
 * (JWT_SECRET을 바꾸면 기존 알림 구독은 다시 켜야 함)
 */
function vapidKeys() {
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY)
    return { publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY };
  const secret = process.env.JWT_SECRET;
  if (!secret) return { publicKey: "", privateKey: "" };
  const ecdh = crypto.createECDH("prime256v1");
  ecdh.setPrivateKey(crypto.createHmac("sha256", secret).update("hilog-vapid").digest());
  return { publicKey: ecdh.getPublicKey().toString("base64url"), privateKey: ecdh.getPrivateKey().toString("base64url") };
}
const { publicKey, privateKey } = vapidKeys();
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
  await sendTo(
    users.filter((u) => u.id !== actorId && !isOnline(coupleId, u.id)).flatMap((u) => u.pushSubscriptions),
    build(actor?.nickname ?? "연인"),
  );
  const skipped = users.filter((u) => u.id !== actorId && isOnline(coupleId, u.id)).length;
  if (skipped) console.log("push skipped: partner has app open");
}

/** 특정 사용자들에게 알림 (앱을 보고 있어도 보냄 — 기념일·생일 축하용) */
export async function notifyUsers(userIds: string[], payload: PushPayload) {
  if (!pushEnabled || !userIds.length) return;
  const subs = await prisma.pushSubscription.findMany({ where: { userId: { in: userIds } } });
  await sendTo(subs, payload);
}

export type PushResult = { service: string; status: number | string; ok: boolean };

/** 휴대폰이 알림을 받으면 이 주소로 "받았어요"를 알려준다 (도착 확인용) */
const ackBase = (process.env.PUBLIC_API_URL ?? process.env.RENDER_EXTERNAL_URL ?? `http://localhost:${process.env.PORT ?? 4000}`).replace(/\/$/, "");

async function sendTo(
  subs: { id: string; endpoint: string; p256dh: string; auth: string; createdAt?: Date }[],
  payload: PushPayload,
) {
  return Promise.all(
    subs.map(async (s): Promise<PushResult> => {
      const service = new URL(s.endpoint).host; // 예: web.push.apple.com (아이폰), fcm.googleapis.com (안드로이드)
      const pid = crypto.randomBytes(4).toString("hex");
      const body = JSON.stringify({ ...payload, ack: `${ackBase}/api/push/ack?id=${pid}` });
      const sub = `sub ${s.id.slice(-6)}${s.createdAt ? ` (등록 ${s.createdAt.toISOString().slice(0, 16)})` : ""}`;
      try {
        const r = await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, body, {
          TTL: 60 * 60 * 24,
          urgency: "high",
        });
        console.log("push sent", service, r.statusCode, sub, "id", pid);
        return { service, status: r.statusCode, ok: true };
      } catch (e) {
        const err = e as { statusCode?: number; body?: string; message?: string };
        console.warn("push failed", service, err.statusCode ?? err.message, err.body?.slice(0, 200) ?? "");
        // 만료·해지된 구독은 정리
        if (err.statusCode === 404 || err.statusCode === 410) await prisma.pushSubscription.delete({ where: { id: s.id } }).catch(() => {});
        return { service, status: err.statusCode ?? err.message ?? "error", ok: false };
      }
    }),
  );
}

/** 내 기기들로 테스트 알림 */
export async function notifySelfTest(userId: string) {
  const subs = await prisma.pushSubscription.findMany({ where: { userId } });
  return sendTo(subs, { title: "hilog 테스트 알림", body: "알림이 잘 오고 있어요 💗", url: "/settings/notifications", tag: "test" });
}

/** 응답을 늦추지 않도록 백그라운드로 */
export const notifyLater = (...args: Parameters<typeof notifyPartner>) => void notifyPartner(...args).catch(() => {});
