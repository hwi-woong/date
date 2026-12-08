import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { wrap } from "../lib/http.js";
import { requireAuth, requireCouple } from "../lib/auth.js";
import { storage } from "../lib/storage.js";

/**
 * 알림: 연인이 한 활동 (내 게시물 좋아요·댓글, 새 추억, 새 일정).
 * 별도 테이블 없이 기존 데이터에서 모으고, 확인 시각(activitySeenAt) 이후 것을 '새 알림'으로 본다.
 */
const router = Router();
router.use(requireAuth, requireCouple);

const actor = { select: { id: true, nickname: true, avatarUrl: true } };
const thumb = { media: { orderBy: { order: "asc" as const }, take: 1 } };
const LIMIT = 50;

async function collect(userId: string, coupleId: string) {
  const notMe = { not: userId };
  const [likes, comments, posts, events] = await Promise.all([
    prisma.like.findMany({
      where: { userId: notMe, post: { coupleId, authorId: userId } },
      orderBy: { createdAt: "desc" },
      take: LIMIT,
      include: { user: actor, post: { select: { id: true, ...thumb } } },
    }),
    prisma.comment.findMany({
      where: { authorId: notMe, post: { coupleId, authorId: userId } },
      orderBy: { createdAt: "desc" },
      take: LIMIT,
      include: { author: actor, post: { select: { id: true, ...thumb } } },
    }),
    prisma.post.findMany({
      where: { coupleId, authorId: notMe },
      orderBy: { createdAt: "desc" },
      take: LIMIT,
      include: { author: actor, ...thumb },
    }),
    prisma.dateEvent.findMany({
      where: { coupleId, createdById: notMe },
      orderBy: { createdAt: "desc" },
      take: LIMIT,
      include: { createdBy: actor },
    }),
  ]);

  const postThumb = async (media: { key: string; type: string }[]) =>
    media[0] ? { url: await storage.viewUrl(media[0].key), type: media[0].type } : null;

  const items = await Promise.all([
    ...likes.map(async (l) => ({
      type: "like" as const, id: `like-${l.postId}-${l.userId}`, actor: l.user, createdAt: l.createdAt,
      post: { id: l.post.id, thumb: await postThumb(l.post.media) },
    })),
    ...comments.map(async (c) => ({
      type: "comment" as const, id: `comment-${c.id}`, actor: c.author, createdAt: c.createdAt, text: c.content,
      post: { id: c.post.id, thumb: await postThumb(c.post.media) },
    })),
    ...posts.map(async (p) => ({
      type: "post" as const, id: `post-${p.id}`, actor: p.author, createdAt: p.createdAt,
      post: { id: p.id, thumb: await postThumb(p.media) },
    })),
    ...events.map(async (e) => ({
      type: "event" as const, id: `event-${e.id}`, actor: e.createdBy, createdAt: e.createdAt,
      event: { id: e.id, title: e.title, date: e.date },
    })),
  ]);
  return items.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, LIMIT);
}

router.get(
  "/",
  wrap(async (req, res) => {
    const me = await prisma.user.findUniqueOrThrow({ where: { id: req.userId } });
    const items = await collect(req.userId!, req.coupleId!);
    const seen = me.activitySeenAt?.getTime() ?? 0;
    res.json({ items: items.map((i) => ({ ...i, isNew: i.createdAt.getTime() > seen })) });
  }),
);

router.get(
  "/unread-count",
  wrap(async (req, res) => {
    const me = await prisma.user.findUniqueOrThrow({ where: { id: req.userId } });
    const since = me.activitySeenAt ?? new Date(0);
    const items = await collect(req.userId!, req.coupleId!);
    res.json({ count: items.filter((i) => i.createdAt > since).length });
  }),
);

router.post(
  "/seen",
  wrap(async (req, res) => {
    await prisma.user.update({ where: { id: req.userId }, data: { activitySeenAt: new Date() } });
    res.status(204).end();
  }),
);

export default router;
