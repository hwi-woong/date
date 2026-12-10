import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { wrap } from "../lib/http.js";
import { requireAuth, requireCouple } from "../lib/auth.js";
import { mediaPreview, signPreviews, thumbnailSelect } from "../lib/media.js";

/**
 * 알림: 연인이 한 활동 (내 게시물 좋아요·댓글, 새 추억, 새 일정).
 * 별도 테이블 없이 기존 데이터에서 모으고, 확인 시각(activitySeenAt) 이후 것을 '새 알림'으로 본다.
 */
const router = Router();
router.use(requireAuth, requireCouple);

const actor = { select: { id: true, nickname: true, avatarUrl: true } };
const thumb = { media: { orderBy: { order: "asc" as const }, take: 1, select: thumbnailSelect } };
const LIMIT = 50;

function activityWhere(userId: string, coupleId: string) {
  const notMe = { not: userId };
  return {
    likes: { userId: notMe, post: { coupleId, authorId: userId } },
    comments: { authorId: notMe, post: { coupleId, authorId: userId } },
    posts: { coupleId, authorId: notMe },
    events: { coupleId, createdById: notMe },
  };
}

async function collect(userId: string, coupleId: string) {
  const where = activityWhere(userId, coupleId);
  const [likes, comments, posts, events] = await Promise.all([
    prisma.like.findMany({
      where: where.likes,
      orderBy: { createdAt: "desc" },
      take: LIMIT,
      include: { user: actor, post: { select: { id: true, ...thumb } } },
    }),
    prisma.comment.findMany({
      where: where.comments,
      orderBy: { createdAt: "desc" },
      take: LIMIT,
      include: { author: actor, post: { select: { id: true, ...thumb } } },
    }),
    prisma.post.findMany({
      where: where.posts,
      orderBy: { createdAt: "desc" },
      take: LIMIT,
      include: { author: actor, ...thumb },
    }),
    prisma.dateEvent.findMany({
      where: where.events,
      orderBy: { createdAt: "desc" },
      take: LIMIT,
      include: { createdBy: actor },
    }),
  ]);

  const items = [
    ...likes.map((l) => ({
      type: "like" as const, id: `like-${l.postId}-${l.userId}`, actor: l.user, createdAt: l.createdAt,
      post: l.post,
    })),
    ...comments.map((c) => ({
      type: "comment" as const, id: `comment-${c.id}`, actor: c.author, createdAt: c.createdAt, text: c.content,
      post: c.post,
    })),
    ...posts.map((p) => ({
      type: "post" as const, id: `post-${p.id}`, actor: p.author, createdAt: p.createdAt,
      post: { id: p.id, media: p.media },
    })),
    ...events.map((e) => ({
      type: "event" as const, id: `event-${e.id}`, actor: e.createdBy, createdAt: e.createdAt,
      event: { id: e.id, title: e.title, date: e.date },
    })),
  ].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, LIMIT);
  const urls = await signPreviews(items.flatMap((i) => "post" in i ? i.post.media : []));
  return items.map((i) => {
    if (!("post" in i)) return i;
    const medium = i.post.media[0];
    return { ...i, post: { id: i.post.id, thumb: medium ? mediaPreview(medium, urls) : null } };
  });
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
    const me = await prisma.user.findUniqueOrThrow({ where: { id: req.userId }, select: { activitySeenAt: true } });
    const createdAt = { gt: me.activitySeenAt ?? new Date(0) };
    const where = activityWhere(req.userId!, req.coupleId!);
    const counts = await Promise.all([
      prisma.like.count({ where: { ...where.likes, createdAt }, take: LIMIT }),
      prisma.comment.count({ where: { ...where.comments, createdAt }, take: LIMIT }),
      prisma.post.count({ where: { ...where.posts, createdAt }, take: LIMIT }),
      prisma.dateEvent.count({ where: { ...where.events, createdAt }, take: LIMIT }),
    ]);
    res.json({ count: Math.min(counts.reduce((sum, count) => sum + count, 0), LIMIT) });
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
