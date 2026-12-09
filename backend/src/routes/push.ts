import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { HttpError, wrap } from "../lib/http.js";
import { requireAuth } from "../lib/auth.js";
import { notifySelfTest, pushEnabled, vapidPublicKey } from "../lib/push.js";

const router = Router();

// POST /api/push/ack?id=… — 휴대폰(서비스 워커)이 알림을 받았다는 신호 (로그 확인용, 로그인 불필요)
router.post("/ack", (req, res) => {
  const id = String(req.query.id ?? "").slice(0, 16).replace(/[^a-f0-9]/g, "");
  const shown = String(req.query.shown ?? "");
  console.log("push received on device", "id", id, shown ? `shown=${shown}` : "");
  res.status(204).end();
});

router.use(requireAuth);

router.get("/key", (_req, res) => res.json({ enabled: pushEnabled, publicKey: vapidPublicKey || null }));

const subSchema = z.object({
  endpoint: z.string().url().max(1000),
  keys: z.object({ p256dh: z.string().max(200), auth: z.string().max(100) }),
});

router.post(
  "/subscribe",
  wrap(async (req, res) => {
    if (!pushEnabled) throw new HttpError(503, "알림 기능이 아직 설정되지 않았어요");
    const s = subSchema.parse(req.body);
    console.log("push subscribed", new URL(s.endpoint).host);
    await prisma.pushSubscription.upsert({
      where: { endpoint: s.endpoint },
      update: { userId: req.userId!, p256dh: s.keys.p256dh, auth: s.keys.auth },
      create: { userId: req.userId!, endpoint: s.endpoint, p256dh: s.keys.p256dh, auth: s.keys.auth },
    });
    res.status(201).json({ ok: true });
  }),
);

router.post(
  "/unsubscribe",
  wrap(async (req, res) => {
    const { endpoint } = z.object({ endpoint: z.string() }).parse(req.body);
    await prisma.pushSubscription.deleteMany({ where: { endpoint, userId: req.userId! } });
    res.status(204).end();
  }),
);

// POST /api/push/test — 내 기기로 테스트 알림 보내고 결과 확인
router.post(
  "/test",
  wrap(async (req, res) => {
    if (!pushEnabled) throw new HttpError(503, "알림 기능이 아직 설정되지 않았어요");
    res.json({ results: await notifySelfTest(req.userId!) });
  }),
);

export default router;
