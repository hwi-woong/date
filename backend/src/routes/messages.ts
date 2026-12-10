import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { HttpError, wrap } from "../lib/http.js";
import { requireAuth, requireCouple } from "../lib/auth.js";
import { storage } from "../lib/storage.js";
import { mediaPreview, signPreviews, thumbnailSelect } from "../lib/media.js";
import { publish, subscribe } from "../lib/realtime.js";
import { notifyLater } from "../lib/push.js";

const router = Router();
router.use(requireAuth, requireCouple);

const include = {
  post: { select: { id: true, caption: true, date: true, media: { orderBy: { order: "asc" as const }, take: 1, select: thumbnailSelect } } },
};
type Row = Awaited<ReturnType<typeof prisma.message.findFirstOrThrow<{ include: typeof include }>>>;

async function toView(m: Row) {
  const thumb = m.post?.media[0];
  return {
    id: m.id,
    senderId: m.senderId,
    text: m.text,
    media: m.mediaKey ? { url: await storage.viewUrl(m.mediaKey), type: m.mediaType } : null,
    post: m.post
      ? {
          id: m.post.id,
          caption: m.post.caption,
          date: m.post.date,
          thumb: thumb ? mediaPreview(thumb, await signPreviews([thumb])) : null,
        }
      : null,
    hearted: m.hearted,
    readAt: m.readAt,
    createdAt: m.createdAt,
  };
}

// 실시간 이벤트: message | read | heart | unsend
router.get("/stream", (req, res) => subscribe(req.coupleId!, req.userId!, res));

// GET /api/messages?before=<id>&limit=30 → 최신순 페이지
router.get(
  "/",
  wrap(async (req, res) => {
    const q = z
      .object({ before: z.string().optional(), limit: z.coerce.number().int().min(1).max(100).default(30) })
      .parse(req.query);
    const rows = await prisma.message.findMany({
      where: { coupleId: req.coupleId! },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: q.limit + 1,
      ...(q.before ? { cursor: { id: q.before }, skip: 1 } : {}),
      include,
    });
    const hasMore = rows.length > q.limit;
    const items = await Promise.all(rows.slice(0, q.limit).map(toView));
    res.json({ items, hasMore });
  }),
);

router.get(
  "/unread-count",
  wrap(async (req, res) => {
    const count = await prisma.message.count({
      where: { coupleId: req.coupleId!, senderId: { not: req.userId! }, readAt: null },
    });
    res.json({ count });
  }),
);

router.post(
  "/",
  wrap(async (req, res) => {
    const body = z
      .object({
        text: z.string().trim().max(2000).optional(),
        media: z.object({ key: z.string().max(300), type: z.enum(["image", "video"]) }).optional(),
        postId: z.string().optional(),
      })
      .parse(req.body);
    if (!body.text && !body.media && !body.postId) throw new HttpError(400, "보낼 내용이 없어요");
    if (body.media && (!body.media.key.startsWith(`couples/${req.coupleId}/`) || body.media.key.includes("..")))
      throw new HttpError(400, "잘못된 파일입니다");
    if (body.postId) {
      const post = await prisma.post.findFirst({ where: { id: body.postId, coupleId: req.coupleId! } });
      if (!post) throw new HttpError(404, "게시물을 찾을 수 없습니다");
    }

    const row = await prisma.message.create({
      data: {
        coupleId: req.coupleId!,
        senderId: req.userId!,
        text: body.text || null,
        mediaKey: body.media?.key ?? null,
        mediaType: body.media?.type ?? null,
        postId: body.postId ?? null,
      },
      include,
    });
    const view = await toView(row);
    publish(req.coupleId!, "message", view);
    notifyLater(req.coupleId!, req.userId!, (name) => ({
      title: name,
      body: body.text ?? (body.media ? (body.media.type === "video" ? "동영상을 보냈어요" : "사진을 보냈어요") : "추억을 공유했어요"),
      url: "/dm",
      tag: "dm",
    }));
    res.status(201).json(view);
  }),
);

// 상대가 보낸 메시지를 모두 읽음 처리
router.post(
  "/read",
  wrap(async (req, res) => {
    const at = new Date();
    const r = await prisma.message.updateMany({
      where: { coupleId: req.coupleId!, senderId: { not: req.userId! }, readAt: null },
      data: { readAt: at },
    });
    if (r.count > 0) publish(req.coupleId!, "read", { readerId: req.userId, at });
    res.json({ updated: r.count });
  }),
);

async function findOwned(id: string, coupleId: string) {
  const m = await prisma.message.findFirst({ where: { id, coupleId } });
  if (!m) throw new HttpError(404, "메시지를 찾을 수 없습니다");
  return m;
}

// 하트 반응 토글 (상대가 보낸 메시지에만)
router.post(
  "/:id/heart",
  wrap(async (req, res) => {
    const m = await findOwned(String(req.params.id), req.coupleId!);
    if (m.senderId === req.userId) throw new HttpError(400, "내 메시지에는 하트를 누를 수 없어요");
    const updated = await prisma.message.update({ where: { id: m.id }, data: { hearted: !m.hearted } });
    publish(req.coupleId!, "heart", { id: m.id, hearted: updated.hearted });
    res.json({ id: m.id, hearted: updated.hearted });
  }),
);

// 보내기 취소
router.delete(
  "/:id",
  wrap(async (req, res) => {
    const m = await findOwned(String(req.params.id), req.coupleId!);
    if (m.senderId !== req.userId) throw new HttpError(403, "내가 보낸 메시지만 취소할 수 있어요");
    await prisma.message.delete({ where: { id: m.id } });
    if (m.mediaKey) await storage.remove(m.mediaKey).catch(() => {});
    publish(req.coupleId!, "unsend", { id: m.id });
    res.status(204).end();
  }),
);

export default router;
