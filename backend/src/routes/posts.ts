import { Router } from "express";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { HttpError, wrap } from "../lib/http.js";
import { requireAuth, requireCouple } from "../lib/auth.js";
import { placeFields } from "../lib/place.js";
import { storage } from "../lib/storage.js";
import { mediaPreview, mediaView, signMedia, signPreviews, thumbnailKey, thumbnailSelect } from "../lib/media.js";
import { publish } from "../lib/realtime.js";
import { notifyLater } from "../lib/push.js";
import { captionTags, cleanTag, normalizeTags } from "../lib/tags.js";

const router = Router();
router.use(requireAuth, requireCouple);

const author = { select: { id: true, nickname: true, avatarUrl: true } };

const postInclude = (userId: string) => ({
  author,
  media: { orderBy: { order: "asc" as const } },
  event: { select: { id: true, title: true } },
  likes: { where: { userId }, select: { userId: true } },
  _count: { select: { likes: true, comments: true } },
});

type PostRow = Awaited<ReturnType<typeof prisma.post.findFirstOrThrow<{ include: ReturnType<typeof postInclude> }>>>;

async function toViews(posts: PostRow[]) {
  const urls = await signMedia(posts.flatMap((p) => p.media));
  return posts.map(({ likes, _count, media, ...p }) => ({
    ...p,
    media: media.map((m) => mediaView(m, urls)),
    likedByMe: likes.length > 0,
    likeCount: _count.likes,
    commentCount: _count.comments,
  }));
}

async function toView(post: PostRow) {
  return (await toViews([post]))[0];
}

const firstMedium = {
  orderBy: { order: "asc" }, take: 1, select: thumbnailSelect,
} as const;
const gridSelect = { id: true, media: firstMedium, _count: { select: { media: true } } } as const;
type GridRow = Prisma.PostGetPayload<{ select: typeof gridSelect }>;

async function toGrid(posts: GridRow[]) {
  const urls = await signPreviews(posts.flatMap((p) => p.media));
  return posts.map(({ id, media, _count }) => {
    const cover = media[0] && mediaPreview(media[0], urls);
    return { id, media: cover ? [cover] : [], mediaCount: _count.media };
  });
}

// GET /api/posts?month=2026-12 | ?date=2026-12-08 | ?eventId=... | ?cursor=...
router.get(
  "/",
  wrap(async (req, res) => {
    const q = z
      .object({
        month: z.string().regex(/^\d{4}-\d{2}$/).optional(),
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
        eventId: z.string().optional(),
        cursor: z.string().optional(),
        limit: z.coerce.number().int().min(1).max(50).default(12),
        view: z.literal("grid").optional(),
      })
      .parse(req.query);

    const args = {
      where: {
        coupleId: req.coupleId!,
        ...(q.date ? { date: q.date } : q.month ? { date: { startsWith: q.month } } : {}),
        ...(q.eventId ? { eventId: q.eventId } : {}),
      },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }, { id: "desc" }],
      take: q.limit + 1,
      ...(q.cursor ? { cursor: { id: q.cursor }, skip: 0 } : {}),
    } satisfies Prisma.PostFindManyArgs;
    if (q.view === "grid") {
      const posts = await prisma.post.findMany({ ...args, select: gridSelect });
      res.json({ items: await toGrid(posts.slice(0, q.limit)), nextCursor: posts[q.limit]?.id ?? null });
      return;
    }
    const posts = await prisma.post.findMany({ ...args, include: postInclude(req.userId!) });
    res.json({ items: await toViews(posts.slice(0, q.limit)), nextCursor: posts[q.limit]?.id ?? null });
  }),
);

// GET /api/posts/suggest — 검색·올리기 화면용: 자주 쓴 해시태그와 갔던 장소
router.get(
  "/suggest",
  wrap(async (req, res) => {
    const tags = await prisma.$queryRaw<{ tag: string; count: bigint }[]>`
      SELECT t AS tag, COUNT(*) AS count FROM "Post", unnest("tags") AS t
      WHERE "coupleId" = ${req.coupleId!} GROUP BY t ORDER BY COUNT(*) DESC, t LIMIT 30`;
    const places = await prisma.post.groupBy({
      by: ["location"],
      where: { coupleId: req.coupleId!, location: { not: null } },
      _count: { _all: true },
      orderBy: { _count: { location: "desc" } },
      take: 20,
    });
    res.json({
      tags: tags.map((t) => ({ tag: t.tag, count: Number(t.count) })),
      places: places.map((p) => ({ place: p.location!, count: p._count._all })),
    });
  }),
);

// GET /api/posts/map — 지도용: 좌표가 있는 추억(장소별)과 데이트 일정
router.get(
  "/map",
  wrap(async (req, res) => {
    const [posts, events] = await Promise.all([
      prisma.post.findMany({
        where: { coupleId: req.coupleId!, lat: { not: null }, lng: { not: null } },
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
        select: { id: true, date: true, location: true, address: true, lat: true, lng: true, placeId: true, media: firstMedium },
      }),
      prisma.dateEvent.findMany({
        where: { coupleId: req.coupleId!, lat: { not: null }, lng: { not: null } },
        orderBy: { date: "desc" },
        select: { id: true, title: true, date: true, location: true, address: true, lat: true, lng: true },
      }),
    ]);
    const urls = await signPreviews(posts.flatMap((p) => p.media));
    res.json({
      posts: posts.map(({ media, ...p }) => ({ ...p, thumb: media[0] ? mediaPreview(media[0], urls) : null })),
      events,
    });
  }),
);

// GET /api/posts/search?q=#카페 | 성수 — 해시태그·장소(이름·주소)·글 내용으로 찾기
router.get(
  "/search",
  wrap(async (req, res) => {
    const { q, view } = z.object({
      q: z.string().trim().min(1).max(50),
      view: z.literal("grid").optional(),
    }).parse(req.query);
    const tagOnly = q.startsWith("#");
    const tag = cleanTag(q);
    const words = q.replace(/^#+/, "").trim();
    const args = {
      where: {
        coupleId: req.coupleId!,
        OR: tagOnly
          ? [{ tags: { has: tag } }, { caption: { contains: `#${words}`, mode: "insensitive" } }]
          : [
              ...(tag ? [{ tags: { has: tag } }] : []),
              { location: { contains: words, mode: "insensitive" } },
              { address: { contains: words, mode: "insensitive" } },
              { caption: { contains: words, mode: "insensitive" } },
            ],
      },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      take: 60,
    } satisfies Prisma.PostFindManyArgs;
    if (view === "grid") {
      const posts = await prisma.post.findMany({ ...args, select: gridSelect });
      res.json({ items: await toGrid(posts) });
      return;
    }
    const posts = await prisma.post.findMany({ ...args, include: postInclude(req.userId!) });
    res.json({ items: await toViews(posts) });
  }),
);

// JSON: { date, caption?, eventId?, 장소 필드, media: [{ key, type }] }  (파일은 /api/uploads/presign 으로 먼저 업로드)
router.post(
  "/",
  wrap(async (req, res) => {
    const body = z
      .object({
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "날짜를 선택해주세요"),
        caption: z.string().max(2200).optional(),
        tags: z.array(z.string().max(40)).max(20).optional(),
        eventId: z.string().optional(),
        ...placeFields,
        media: z
          .array(z.object({
            key: z.string().max(300), type: z.enum(["image", "video"]), hasThumbnail: z.boolean().optional(),
          }))
          .min(1, "사진이나 동영상을 1개 이상 올려주세요")
          .max(10),
      })
      .parse(req.body);
    const prefix = `couples/${req.coupleId}/`;
    if (body.media.some((m) => !m.key.startsWith(prefix) || m.key.includes("..")))
      throw new HttpError(400, "잘못된 파일입니다");

    if (body.eventId) {
      const ev = await prisma.dateEvent.findFirst({ where: { id: body.eventId, coupleId: req.coupleId! } });
      if (!ev) throw new HttpError(404, "연결할 일정을 찾을 수 없습니다");
    }

    const post = await prisma.post.create({
      data: {
        coupleId: req.coupleId!,
        authorId: req.userId!,
        date: body.date,
        caption: body.caption || null,
        tags: normalizeTags(body.tags, captionTags(body.caption)),
        location: body.location || null,
        address: body.address ?? null,
        lat: body.lat ?? null,
        lng: body.lng ?? null,
        placeId: body.placeId ?? null,
        eventId: body.eventId || null,
        media: { create: body.media.map((m, i) => ({ ...m, order: i })) },
      },
      include: postInclude(req.userId!),
    });
    publish(req.coupleId!, "activity", { type: "post", actorId: req.userId });
    notifyLater(req.coupleId!, req.userId!, (name) => ({
      title: "hilog",
      body: `${name}님이 새 추억을 올렸어요${post.caption ? `: ${post.caption.slice(0, 60)}` : ""}`,
      url: `/posts/${post.id}`,
    }));
    res.status(201).json(await toView(post));
  }),
);

async function findOwned(id: string, coupleId: string) {
  const post = await prisma.post.findFirst({ where: { id, coupleId } });
  if (!post) throw new HttpError(404, "게시물을 찾을 수 없습니다");
  return post;
}

router.get(
  "/:id",
  wrap(async (req, res) => {
    await findOwned(String(req.params.id), req.coupleId!);
    const post = await prisma.post.findUniqueOrThrow({
      where: { id: String(req.params.id) },
      include: postInclude(req.userId!),
    });
    res.json(await toView(post));
  }),
);

router.patch(
  "/:id",
  wrap(async (req, res) => {
    const post = await findOwned(String(req.params.id), req.coupleId!);
    const body = z
      .object({
        caption: z.string().max(2200).nullable().optional(),
        tags: z.array(z.string().max(40)).max(20).optional(),
        ...placeFields,
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
        eventId: z.string().nullable().optional(),
      })
      .parse(req.body);
    // 장소는 두 사람 모두 고칠 수 있고, 글·태그·날짜·일정은 작성자만
    const placeOnly = Object.keys(body).every((k) => ["location", "address", "lat", "lng", "placeId"].includes(k));
    if (post.authorId !== req.userId && !placeOnly) throw new HttpError(403, "작성자만 수정할 수 있습니다");
    const { tags, ...rest } = body;
    const updated = await prisma.post.update({
      where: { id: post.id },
      data: {
        ...rest,
        ...(tags !== undefined || body.caption !== undefined
          ? { tags: normalizeTags(tags ?? post.tags, captionTags(body.caption !== undefined ? body.caption : post.caption)) }
          : {}),
      },
      include: postInclude(req.userId!),
    });
    res.json(await toView(updated));
  }),
);

router.delete(
  "/:id",
  wrap(async (req, res) => {
    const post = await findOwned(String(req.params.id), req.coupleId!);
    if (post.authorId !== req.userId) throw new HttpError(403, "작성자만 삭제할 수 있습니다");
    const media = await prisma.media.findMany({ where: { postId: post.id } });
    await prisma.post.delete({ where: { id: post.id } });
    // 저장소 정리 실패는 게시물 삭제를 막지 않음
    await Promise.allSettled(media.flatMap((m) => [storage.remove(m.key), storage.remove(thumbnailKey(m.key))]));
    res.status(204).end();
  }),
);

// 좋아요 토글
router.post(
  "/:id/like",
  wrap(async (req, res) => {
    await findOwned(String(req.params.id), req.coupleId!);
    const key = { postId_userId: { postId: String(req.params.id), userId: req.userId! } };
    const existing = await prisma.like.findUnique({ where: key });
    if (existing) await prisma.like.delete({ where: key });
    else await prisma.like.create({ data: { postId: String(req.params.id), userId: req.userId! } });
    if (!existing) {
      publish(req.coupleId!, "activity", { type: "like", actorId: req.userId });
      notifyLater(req.coupleId!, req.userId!, (name) => ({
        title: "hilog", body: `${name}님이 회원님의 추억을 좋아합니다 ❤️`, url: `/posts/${String(req.params.id)}`,
      }));
    }
    const likeCount = await prisma.like.count({ where: { postId: String(req.params.id) } });
    res.json({ likedByMe: !existing, likeCount });
  }),
);

router.get(
  "/:id/comments",
  wrap(async (req, res) => {
    await findOwned(String(req.params.id), req.coupleId!);
    res.json(
      await prisma.comment.findMany({
        where: { postId: String(req.params.id) },
        orderBy: { createdAt: "asc" },
        include: { author },
      }),
    );
  }),
);

router.post(
  "/:id/comments",
  wrap(async (req, res) => {
    await findOwned(String(req.params.id), req.coupleId!);
    const { content } = z.object({ content: z.string().min(1).max(1000) }).parse(req.body);
    const comment = await prisma.comment.create({
      data: { postId: String(req.params.id), authorId: req.userId!, content },
      include: { author },
    });
    publish(req.coupleId!, "activity", { type: "comment", actorId: req.userId });
    notifyLater(req.coupleId!, req.userId!, (name) => ({
      title: "hilog", body: `${name}님의 댓글: ${content.slice(0, 80)}`, url: `/posts/${String(req.params.id)}`,
    }));
    res.status(201).json(comment);
  }),
);

router.delete(
  "/:id/comments/:commentId",
  wrap(async (req, res) => {
    await findOwned(String(req.params.id), req.coupleId!);
    const c = await prisma.comment.findFirst({ where: { id: String(req.params.commentId), postId: String(req.params.id) } });
    if (!c) throw new HttpError(404, "댓글을 찾을 수 없습니다");
    if (c.authorId !== req.userId) throw new HttpError(403, "작성자만 삭제할 수 있습니다");
    await prisma.comment.delete({ where: { id: c.id } });
    res.status(204).end();
  }),
);

export default router;
